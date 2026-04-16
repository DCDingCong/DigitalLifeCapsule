import type {
  LifeIdentity,
  LifePersona,
  LifeRecord,
  LifeSelfModel,
  TemporarySessionRecord,
  UpdateLifeRecordInput,
  WorkspaceRecord,
} from '@digital-life-capsule/life-core'
import type {
  CreatePrivateMemoryEntryInput,
  LifeMemoryProfile,
  LifeMemoryTimelineItem,
  MemoryRecallCandidate,
  PrivateMemoryEntry,
} from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRecord,
  RelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'

import {
  appendMessagesToTemporarySession,
  buildTemporarySessionDigest,
  createLifeWorkspaceBundle,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  replaceTemporarySessionMessage,
  resolveNextLifePersonaState,
  updateLifeRecord,
  updateTemporarySessionDigest,
} from '@digital-life-capsule/life-core'
import { parseAiriBaseProfileText } from '@digital-life-capsule/life-importers'
import {
  buildLifeMemoryProfile,
  buildLifeMemoryTimeline,
  createPrivateMemoryEntry,
  recordPrivateMemoryRecall,
  refineSessionMemories,
  selectPrivateMemoryRecallCandidates,
} from '@digital-life-capsule/life-memory'
import {
  applyRelationshipEvent,
  createDefaultRelationshipState,
  inferRelationshipEventFromTurn,
  sortRelationshipEventsByCreatedAt,
} from '@digital-life-capsule/life-relationship'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'

import { streamM1ArkAssistantReply } from './m1-ark-client'
import { createM1LocalRepos } from './m1-localforage-repos'

const repos = createM1LocalRepos()

interface CreateManualLifeInput {
  displayName: string
  identity?: Partial<LifeIdentity>
  persona?: Partial<LifePersona>
  selfModel?: Partial<LifeSelfModel>
  summary: string
}

type CreateMemoryInput = Omit<CreatePrivateMemoryEntryInput, 'lifeId'>
type IdentifierKey<T extends Record<string, unknown>> = keyof T & string

/**
 * 对带创建时间的记录做稳定升序排序。
 *
 * Use when:
 * - 需要让本地持久化记录在页面里稳定展示
 *
 * Expects:
 * - `createdAt` 为可比较的 ISO 时间字符串
 *
 * Returns:
 * - 新的升序数组，不会修改原数组
 */
function sortByCreatedAt<T extends { createdAt: string }>(records: T[]): T[] {
  return [...records].sort((left, right) => left.createdAt.localeCompare(right.createdAt))
}

/**
 * 将会话按最后更新时间倒序排列。
 *
 * Use when:
 * - 侧边栏需要优先展示最近活跃会话
 *
 * Expects:
 * - `updatedAt` 为可比较的 ISO 时间字符串
 *
 * Returns:
 * - 新的倒序数组
 */
function sortSessionsByUpdatedAt(records: TemporarySessionRecord[]): TemporarySessionRecord[] {
  return [...records].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

/**
 * 以标识字段为准插入或覆盖记录。
 *
 * Use when:
 * - 仓储写入成功后同步更新本地 Pinia 状态
 *
 * Expects:
 * - `identifierKey` 指向记录中的唯一键
 *
 * Returns:
 * - 包含最新记录的新数组
 */
function upsertRecord<T extends Record<K, string>, K extends IdentifierKey<T>>(
  records: T[],
  identifierKey: K,
  nextRecord: T,
): T[] {
  const targetIndex = records.findIndex(record => record[identifierKey] === nextRecord[identifierKey])

  if (targetIndex < 0) {
    return [...records, nextRecord]
  }

  const nextRecords = [...records]
  nextRecords[targetIndex] = nextRecord
  return nextRecords
}

/**
 * 批量合并记忆条目。
 *
 * Use when:
 * - 需要把召回回写和会话提炼结果同步回 store
 *
 * Expects:
 * - `entryId` 为稳定唯一标识
 *
 * Returns:
 * - 去重后的最新记忆数组
 */
function upsertMemoryEntries(
  records: PrivateMemoryEntry[],
  nextRecords: PrivateMemoryEntry[],
): PrivateMemoryEntry[] {
  return nextRecords.reduce(
    (currentRecords, nextRecord) => upsertRecord(currentRecords, 'entryId', nextRecord),
    records,
  )
}

/**
 * 依据 `entryId` 去重记忆条目。
 *
 * Use when:
 * - 多路写回结果需要合并成单次批量 upsert
 *
 * Expects:
 * - `entryId` 为稳定唯一标识
 *
 * Returns:
 * - 去重后的记忆数组
 */
function dedupeMemoryEntriesById(records: PrivateMemoryEntry[]): PrivateMemoryEntry[] {
  return records.reduce<PrivateMemoryEntry[]>(
    (currentRecords, nextRecord) => upsertRecord(currentRecords, 'entryId', nextRecord),
    [],
  )
}

/**
 * 统一提取异常文案。
 *
 * Use when:
 * - 页面层需要展示失败原因
 *
 * Expects:
 * - 任意异常对象
 *
 * Returns:
 * - 可直接展示给用户的错误文本
 */
function resolveErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return String(error)
}

/**
 * 为本轮记忆召回构造查询文本。
 *
 * Use when:
 * - 让召回同时参考当前输入与最近几条会话上下文
 *
 * Expects:
 * - `session` 已经包含了当前用户输入之前的消息上下文
 *
 * Returns:
 * - 用于粗排召回的查询文本
 */
function buildRecallQuery(
  currentInput: string,
  session: TemporarySessionRecord,
): string {
  const recentContext = session.messages
    .filter(message => message.role !== 'system')
    .slice(-4)
    .map(message => message.content.trim())
    .filter(Boolean)

  return [...recentContext, currentInput.trim()].join('\n')
}

/**
 * 构造默认会话标题。
 *
 * Use when:
 * - 创建新会话时需要给侧边栏一个稳定、易理解的标题
 *
 * Expects:
 * - `sessionCount` 为当前生命已有会话数量
 *
 * Returns:
 * - 形如“某生命 的会话 1”的标题
 */
function buildTemporarySessionTitle(displayName: string, sessionCount: number): string {
  return `${displayName} 的会话 ${sessionCount + 1}`
}

/**
 * M1 / P2.5 单生命工作台状态仓。
 *
 * Use when:
 * - 驱动单生命创建、AIRI 导入、临时会话、人格配置和结构化记忆闭环
 * - 为 P2.5 的 ChatGPT 式会话工作台提供单一数据源
 *
 * Expects:
 * - 本地仓储接口已可读写 life / workspace / session / memory
 *
 * Returns:
 * - 可供页面层和特性组件直接消费的响应式状态与动作
 */
export const useM1LifeWorkspaceStore = defineStore('m1-life-workspace', () => {
  const lifeRecords = shallowRef<LifeRecord[]>([])
  const workspaceRecords = shallowRef<WorkspaceRecord[]>([])
  const sessionRecords = shallowRef<TemporarySessionRecord[]>([])
  const memoryEntries = shallowRef<PrivateMemoryEntry[]>([])
  const relationshipStateRecords = shallowRef<RelationshipStateRecord[]>([])
  const relationshipEventRecords = shallowRef<RelationshipEventRecord[]>([])

  const latestRecallCandidates = shallowRef<MemoryRecallCandidate[]>([])
  const latestRecallQuery = shallowRef('')

  const selectedLifeId = shallowRef<string | null>(null)
  const activeSessionId = shallowRef<string | null>(null)

  const isHydrating = shallowRef(false)
  const isRequestingReply = shallowRef(false)
  const statusMessage = shallowRef('尚未加载单生命工作台。')
  const errorMessage = shallowRef<string | null>(null)

  const selectedLife = computed(() =>
    lifeRecords.value.find(record => record.lifeId === selectedLifeId.value) ?? null,
  )

  const selectedWorkspace = computed(() =>
    workspaceRecords.value.find(record => record.lifeId === selectedLifeId.value) ?? null,
  )

  const selectedLifeMemoryEntries = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortByCreatedAt(
      memoryEntries.value.filter(entry => entry.lifeId === selectedLifeId.value),
    )
  })

  const selectedLifeMemoryProfile = computed<LifeMemoryProfile | null>(() => {
    if (!selectedLifeId.value) {
      return null
    }

    return buildLifeMemoryProfile(selectedLifeMemoryEntries.value)
  })

  const selectedLifeMemoryTimeline = computed<LifeMemoryTimelineItem[]>(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return buildLifeMemoryTimeline(selectedLifeMemoryEntries.value)
  })

  const selectedLifeRelationshipState = computed<RelationshipStateRecord | null>(() => {
    if (!selectedLifeId.value) {
      return null
    }

    return relationshipStateRecords.value.find(record => record.lifeId === selectedLifeId.value) ?? null
  })

  const selectedLifeRelationshipEvents = computed<RelationshipEventRecord[]>(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortRelationshipEventsByCreatedAt(
      relationshipEventRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  const selectedLifeSessions = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortSessionsByUpdatedAt(
      sessionRecords.value.filter(entry => entry.lifeId === selectedLifeId.value),
    )
  })

  const activeSession = computed(() =>
    selectedLifeSessions.value.find(record => record.sessionId === activeSessionId.value) ?? null,
  )

  function clearMessages() {
    errorMessage.value = null
  }

  function setActionError(failureStatus: string, error: unknown) {
    errorMessage.value = resolveErrorMessage(error)
    statusMessage.value = failureStatus
  }

  async function hydrate() {
    clearMessages()
    isHydrating.value = true
    statusMessage.value = '正在恢复本地单生命工作台。'

    try {
      const [
        nextLifeRecords,
        nextWorkspaceRecords,
        nextSessionRecords,
        nextMemoryEntries,
        nextRelationshipStateRecords,
        nextRelationshipEventRecords,
      ] = await Promise.all([
        repos.lifeRepo.getAll(),
        repos.workspaceRepo.getAll(),
        repos.sessionRepo.getAll(),
        repos.privateMemoryRepo.getAll(),
        repos.relationshipStateRepo.getAll(),
        repos.relationshipEventRepo.getAll(),
      ])

      lifeRecords.value = sortByCreatedAt(nextLifeRecords)
      workspaceRecords.value = sortByCreatedAt(nextWorkspaceRecords)
      sessionRecords.value = sortSessionsByUpdatedAt(nextSessionRecords)
      memoryEntries.value = sortByCreatedAt(nextMemoryEntries)
      relationshipStateRecords.value = sortByCreatedAt(nextRelationshipStateRecords)
      relationshipEventRecords.value = sortRelationshipEventsByCreatedAt(nextRelationshipEventRecords)

      if (!selectedLifeId.value && lifeRecords.value[0]) {
        selectedLifeId.value = lifeRecords.value[0].lifeId
      }

      const latestSession = selectedLifeId.value
        ? sessionRecords.value.find(record => record.lifeId === selectedLifeId.value) ?? null
        : null

      activeSessionId.value = latestSession?.sessionId ?? null
      statusMessage.value = lifeRecords.value.length > 0
        ? '本地生命与会话记录已恢复。'
        : '当前还没有生命记录，可以先创建生命或导入 AIRI 基础档案。'
    }
    catch (error) {
      errorMessage.value = resolveErrorMessage(error)
      statusMessage.value = '加载失败，请检查本地数据结构。'
    }
    finally {
      isHydrating.value = false
    }
  }

  function selectLife(lifeId: string) {
    selectedLifeId.value = lifeId
    activeSessionId.value = selectedLifeSessions.value[0]?.sessionId ?? null
    latestRecallCandidates.value = []
    latestRecallQuery.value = ''
    statusMessage.value = '已切换当前生命。'
    errorMessage.value = null
  }

  function selectSession(sessionId: string) {
    activeSessionId.value = sessionId
    errorMessage.value = null
    statusMessage.value = '已切换当前会话。'
  }

  async function deleteTemporarySession(sessionId: string) {
    clearMessages()

    const targetSession = sessionRecords.value.find(record => record.sessionId === sessionId)

    if (!targetSession) {
      throw new Error('未找到要删除的临时会话。')
    }

    await repos.sessionRepo.remove(sessionId)

    sessionRecords.value = sessionRecords.value.filter(record => record.sessionId !== sessionId)

    if (activeSessionId.value === sessionId) {
      const nextSession = sortSessionsByUpdatedAt(
        sessionRecords.value.filter(record => record.lifeId === targetSession.lifeId),
      )[0] ?? null

      activeSessionId.value = nextSession?.sessionId ?? null
    }

    latestRecallCandidates.value = []
    latestRecallQuery.value = ''
    statusMessage.value = '已删除临时会话。'
  }

  async function createManualLife(input: CreateManualLifeInput) {
    clearMessages()

    const bundle = createLifeWorkspaceBundle({
      displayName: input.displayName.trim(),
      identity: input.identity,
      persona: input.persona,
      selfModel: input.selfModel,
      summary: input.summary.trim(),
      source: 'manual',
    })
    const nextRelationshipState = createDefaultRelationshipState({
      lifeId: bundle.life.lifeId,
    })

    await Promise.all([
      repos.lifeRepo.upsert(bundle.life),
      repos.workspaceRepo.upsert(bundle.workspace),
      repos.relationshipStateRepo.upsert(nextRelationshipState),
    ])

    lifeRecords.value = sortByCreatedAt(
      upsertRecord(lifeRecords.value, 'lifeId', bundle.life),
    )
    workspaceRecords.value = sortByCreatedAt(
      upsertRecord(workspaceRecords.value, 'workspaceId', bundle.workspace),
    )
    relationshipStateRecords.value = sortByCreatedAt(
      upsertRecord(relationshipStateRecords.value, 'relationshipStateId', nextRelationshipState),
    )
    selectedLifeId.value = bundle.life.lifeId
    latestRecallCandidates.value = []
    latestRecallQuery.value = ''

    await startTemporarySession()
    statusMessage.value = `已创建生命「${bundle.life.displayName}」并进入默认会话。`
  }

  async function importAiriBaseProfile(raw: string) {
    clearMessages()

    const seed = parseAiriBaseProfileText(raw)
    const bundle = createLifeWorkspaceBundle({
      displayName: seed.displayName,
      summary: seed.summary,
      source: 'airi-import',
    })
    const nextRelationshipState = createDefaultRelationshipState({
      lifeId: bundle.life.lifeId,
    })

    await Promise.all([
      repos.lifeRepo.upsert(bundle.life),
      repos.workspaceRepo.upsert(bundle.workspace),
      repos.relationshipStateRepo.upsert(nextRelationshipState),
    ])

    lifeRecords.value = sortByCreatedAt(
      upsertRecord(lifeRecords.value, 'lifeId', bundle.life),
    )
    workspaceRecords.value = sortByCreatedAt(
      upsertRecord(workspaceRecords.value, 'workspaceId', bundle.workspace),
    )
    relationshipStateRecords.value = sortByCreatedAt(
      upsertRecord(relationshipStateRecords.value, 'relationshipStateId', nextRelationshipState),
    )
    selectedLifeId.value = bundle.life.lifeId
    latestRecallCandidates.value = []
    latestRecallQuery.value = ''

    await startTemporarySession()
    statusMessage.value = `已导入 AIRI 档案并进入「${bundle.life.displayName}」的默认会话。`
  }

  async function updateSelectedLifeProfile(input: UpdateLifeRecordInput) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再编辑人格档案。')
    }

    const nextLifeRecord = updateLifeRecord(selectedLife.value, input)

    await repos.lifeRepo.upsert(nextLifeRecord)

    lifeRecords.value = sortByCreatedAt(
      upsertRecord(lifeRecords.value, 'lifeId', nextLifeRecord),
    )
    statusMessage.value = `已更新「${nextLifeRecord.displayName}」的人格档案。`
  }

  async function addPrivateMemory(input: CreateMemoryInput) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再写入私有记忆。')
    }

    const nextEntry = createPrivateMemoryEntry({
      lifeId: selectedLife.value.lifeId,
      content: input.content.trim(),
      eventAt: input.eventAt,
      importanceScore: input.importanceScore,
      kind: input.kind,
      keywords: input.keywords,
      retention: input.retention,
      summary: input.summary.trim(),
    })

    await repos.privateMemoryRepo.append(nextEntry)
    memoryEntries.value = sortByCreatedAt([...memoryEntries.value, nextEntry])
    statusMessage.value = `已向「${selectedLife.value.displayName}」写入一条${nextEntry.kind}记忆。`
  }

  async function startTemporarySession() {
    clearMessages()

    if (!selectedLife.value || !selectedWorkspace.value) {
      throw new Error('请先准备好生命与工作空间，再开启会话。')
    }

    const nextSession = appendMessagesToTemporarySession(
      createTemporarySessionRecord({
        workspaceId: selectedWorkspace.value.workspaceId,
        lifeId: selectedLife.value.lifeId,
        title: buildTemporarySessionTitle(
          selectedLife.value.displayName,
          selectedLifeSessions.value.length,
        ),
      }),
      [
        createTemporarySessionMessage({
          role: 'system',
          content: [
            `你正在查看「${selectedLife.value.displayName}」的单生命会话。`,
            '当前阶段通过真实模型验证独立工作空间、人格档案、私有记忆和单生命对话链路。',
          ].join('\n'),
        }),
      ],
    )

    await repos.sessionRepo.upsert(nextSession)
    sessionRecords.value = sortSessionsByUpdatedAt(
      upsertRecord(sessionRecords.value, 'sessionId', nextSession),
    )
    activeSessionId.value = nextSession.sessionId
    statusMessage.value = '已打开新的会话。'
  }

  async function sendTemporaryMessage(content: string) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命后再发送消息。')
    }

    if (!activeSession.value) {
      await startTemporarySession()
    }

    const session = activeSession.value

    if (!session) {
      throw new Error('当前会话尚未准备完成，请稍后重试。')
    }

    const userMessage = createTemporarySessionMessage({
      role: 'user',
      content: content.trim(),
    })

    const sessionAfterUserMessage = appendMessagesToTemporarySession(session, [userMessage])
    const sessionForRequest = updateTemporarySessionDigest(
      sessionAfterUserMessage,
      buildTemporarySessionDigest(sessionAfterUserMessage, {
        recentWindowSize: 8,
      }),
    )
    const recallReferenceAt = new Date().toISOString()
    const recallQuery = buildRecallQuery(content, sessionForRequest)
    const recallCandidates = selectPrivateMemoryRecallCandidates(
      selectedLifeMemoryEntries.value,
      {
        limit: 8,
        query: recallQuery,
        referenceAt: recallReferenceAt,
      },
    )

    const recalledMemoryEntries = recallCandidates.map(candidate => candidate.entry)
    const currentRelationshipState = selectedLifeRelationshipState.value
      ?? createDefaultRelationshipState({ lifeId: selectedLife.value.lifeId })
    const currentRelationshipEvents = selectedLifeRelationshipEvents.value
    latestRecallCandidates.value = recallCandidates
    latestRecallQuery.value = recallQuery

    await repos.sessionRepo.upsert(sessionForRequest)
    sessionRecords.value = sortSessionsByUpdatedAt(
      upsertRecord(sessionRecords.value, 'sessionId', sessionForRequest),
    )
    activeSessionId.value = sessionForRequest.sessionId

    isRequestingReply.value = true
    statusMessage.value = `正在请求「${selectedLife.value.displayName}」的模型回复。`

    try {
      const nextPersonaState = resolveNextLifePersonaState(selectedLife.value, userMessage.content)
      const lifeRecordForReply = updateLifeRecord(selectedLife.value, {
        personaState: nextPersonaState,
      })

      const streamingAssistantMessage = createTemporarySessionMessage({
        role: 'assistant',
        content: '...',
      })
      let streamingSession = appendMessagesToTemporarySession(sessionForRequest, [
        streamingAssistantMessage,
      ])
      sessionRecords.value = sortSessionsByUpdatedAt(
        upsertRecord(sessionRecords.value, 'sessionId', streamingSession),
      )
      activeSessionId.value = streamingSession.sessionId

      const assistantReplyContent = await streamM1ArkAssistantReply({
        life: lifeRecordForReply,
        memoryEntries: selectedLifeMemoryEntries.value,
        recalledMemoryEntries,
        relationshipEvents: currentRelationshipEvents,
        relationshipState: currentRelationshipState,
        session: sessionForRequest,
        onDelta(partialContent) {
          streamingSession = replaceTemporarySessionMessage(streamingSession, {
            ...streamingAssistantMessage,
            content: partialContent || '...',
          })
          sessionRecords.value = sortSessionsByUpdatedAt(
            upsertRecord(sessionRecords.value, 'sessionId', streamingSession),
          )
          activeSessionId.value = streamingSession.sessionId
        },
      })
      const assistantMessage = {
        ...streamingAssistantMessage,
        content: assistantReplyContent,
      }

      const recalledEntriesWithTracking = recordPrivateMemoryRecall(
        recalledMemoryEntries,
        recallReferenceAt,
      )
      const inferredRelationshipEvent = inferRelationshipEventFromTurn({
        assistantReply: assistantMessage.content,
        lifeId: lifeRecordForReply.lifeId,
        sourceSessionId: sessionAfterUserMessage.sessionId,
        userMessage: userMessage.content,
      })
      const nextRelationshipState = inferredRelationshipEvent
        ? applyRelationshipEvent(currentRelationshipState, inferredRelationshipEvent)
        : currentRelationshipState

      const refinedMemoryResult = refineSessionMemories({
        assistantReply: assistantMessage.content,
        existingEntries: upsertMemoryEntries(
          selectedLifeMemoryEntries.value,
          recalledEntriesWithTracking,
        ),
        lifeId: lifeRecordForReply.lifeId,
        recalledMemoryEntries: recalledEntriesWithTracking,
        sessionId: sessionAfterUserMessage.sessionId,
        userMessage: userMessage.content,
      })

      const memoryWritebacks = dedupeMemoryEntriesById([
        ...recalledEntriesWithTracking,
        ...refinedMemoryResult.createdEntries,
        ...refinedMemoryResult.mergedEntries,
      ])

      const finalizedSession = replaceTemporarySessionMessage(streamingSession, assistantMessage)
      const nextSession = updateTemporarySessionDigest(
        finalizedSession,
        buildTemporarySessionDigest(finalizedSession, {
          recentWindowSize: 8,
        }),
      )

      await Promise.all([
        repos.lifeRepo.upsert(lifeRecordForReply),
        repos.sessionRepo.upsert(nextSession),
        repos.relationshipStateRepo.upsert(nextRelationshipState),
        ...(inferredRelationshipEvent
          ? [repos.relationshipEventRepo.append(inferredRelationshipEvent)]
          : []),
        ...memoryWritebacks.map(entry => repos.privateMemoryRepo.upsert(entry)),
      ])

      lifeRecords.value = sortByCreatedAt(
        upsertRecord(lifeRecords.value, 'lifeId', lifeRecordForReply),
      )
      sessionRecords.value = sortSessionsByUpdatedAt(
        upsertRecord(sessionRecords.value, 'sessionId', nextSession),
      )
      memoryEntries.value = sortByCreatedAt(
        upsertMemoryEntries(memoryEntries.value, memoryWritebacks),
      )
      relationshipStateRecords.value = sortByCreatedAt(
        upsertRecord(
          relationshipStateRecords.value,
          'relationshipStateId',
          nextRelationshipState,
        ),
      )
      if (inferredRelationshipEvent) {
        relationshipEventRecords.value = sortRelationshipEventsByCreatedAt([
          inferredRelationshipEvent,
          ...relationshipEventRecords.value,
        ])
      }
      activeSessionId.value = nextSession.sessionId
      statusMessage.value = [
        `已完成与「${selectedLife.value.displayName}」的一轮对话。`,
        `回写 ${recalledEntriesWithTracking.length} 条召回记忆，`,
        `新增 ${refinedMemoryResult.createdEntries.length} 条提炼记忆，`,
        `合并 ${refinedMemoryResult.mergedEntries.length} 条已有记忆。`,
      ].join('')
    }
    catch (error) {
      const latestSession = sessionRecords.value.find(
        currentSession => currentSession.sessionId === sessionAfterUserMessage.sessionId,
      )

      if (latestSession?.messages.at(-1)?.role === 'assistant') {
        const latestAssistantMessage = latestSession.messages.at(-1)

        if (latestAssistantMessage?.content.trim() && latestAssistantMessage.content !== '...') {
          await repos.sessionRepo.upsert(latestSession)
        }
        else {
          sessionRecords.value = sortSessionsByUpdatedAt(
            upsertRecord(sessionRecords.value, 'sessionId', sessionAfterUserMessage),
          )
          activeSessionId.value = sessionAfterUserMessage.sessionId
        }
      }

      setActionError('模型调用失败，当前消息已保存在会话中。', error)
    }
    finally {
      isRequestingReply.value = false
    }
  }

  return {
    activeSession,
    activeSessionId,
    addPrivateMemory,
    createManualLife,
    errorMessage,
    hydrate,
    importAiriBaseProfile,
    isHydrating,
    isRequestingReply,
    lifeRecords,
    latestRecallCandidates,
    latestRecallQuery,
    memoryEntries,
    selectedLife,
    selectedLifeId,
    selectedLifeMemoryEntries,
    selectedLifeMemoryProfile,
    selectedLifeMemoryTimeline,
    selectedLifeRelationshipEvents,
    selectedLifeRelationshipState,
    selectedLifeSessions,
    selectedWorkspace,
    deleteTemporarySession,
    selectLife,
    selectSession,
    sendTemporaryMessage,
    sessionRecords,
    setActionError,
    startTemporarySession,
    statusMessage,
    updateSelectedLifeProfile,
    workspaceRecords,
  }
})
