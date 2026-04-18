import type {
  LifeIdentity,
  LifePersona,
  LifePersonaRegressionTrendReport,
  LifeRecord,
  LifeSelfModel,
  ProactiveInteractionTaskRecord,
  TemporarySessionMessage,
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
import type { M1ArkAssistantStreamResult } from './m1-ark-client'
import type { M1MemoryRagReport } from './m1-memory-rag'
import type { M1MemoryRecallAuditRecord } from './m1-recall-audit'

import {
  appendMessagesToTemporarySession,
  buildLifePersonaRegressionTrend,
  buildTemporarySessionDigest,
  createLifePersonaReplyRegressionRecord,
  createLifeWorkspaceBundle,
  createTemporaryAssistantReplyGroup,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  createTimestamp,
  evaluateLifePersonaReplyRegression,
  parseProactiveInteractionTaskRecord,
  replaceTemporarySessionMessage,
  replaceTemporarySessionMessageWithMessages,
  resolveNextLifePersonaState,
  splitTemporaryAssistantReplyContent,
  updateLifeRecord,
  updateTemporarySessionDigest,
  updateTemporarySessionPersonaRegression,
} from '@digital-life-capsule/life-core'
import { parseAiriBaseProfileText } from '@digital-life-capsule/life-importers'
import {
  buildLifeMemoryProfile,
  buildLifeMemoryTimeline,
  createPrivateMemoryEntry,
  recordPrivateMemoryRecall,
  refineSessionMemories,
} from '@digital-life-capsule/life-memory'
import {
  applyRelationshipEvent,
  createDefaultRelationshipState,
  inferRelationshipEventFromProactiveMessage,
  inferRelationshipEventFromTurn,
  sortRelationshipEventsByCreatedAt,
} from '@digital-life-capsule/life-relationship'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'

import {
  streamM1ArkAssistantReply,
  streamM1ArkProactiveReply,
} from './m1-ark-client'
import { createM1LocalRepos } from './m1-localforage-repos'
import { createM1MemoryRagRuntime } from './m1-memory-rag'
import {
  cancelProactiveTask,
  evaluateDueProactiveTask,
  maybeCreateMemoryFollowUpTask,
  maybeCreateScheduledCheckInTask,
  maybeCreateSessionReopenTask,
  resolveLatestLifeInteractionAt,
  resolveProactiveTaskFailure,
  sortProactiveTasksByNextRunAt,
} from './m1-proactive-scheduler'
import { createM1MemoryRecallAuditRecord } from './m1-recall-audit'

const repos = createM1LocalRepos()
const memoryRagRuntime = createM1MemoryRagRuntime()

interface CreateManualLifeInput {
  displayName: string
  identity?: Partial<LifeIdentity>
  persona?: Partial<LifePersona>
  selfModel?: Partial<LifeSelfModel>
  summary: string
}

type CreateMemoryInput = Omit<CreatePrivateMemoryEntryInput, 'lifeId'>
type IdentifierKey<T extends Record<string, unknown>> = keyof T & string

function sortByCreatedAt<T extends { createdAt: string }>(records: T[]): T[] {
  return [...records].sort((left, right) => left.createdAt.localeCompare(right.createdAt))
}

function sortSessionsByUpdatedAt(records: TemporarySessionRecord[]): TemporarySessionRecord[] {
  return [...records].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

function sortRecallAuditRecordsByCreatedAt(records: M1MemoryRecallAuditRecord[]): M1MemoryRecallAuditRecord[] {
  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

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

function upsertMemoryEntries(
  records: PrivateMemoryEntry[],
  nextRecords: PrivateMemoryEntry[],
): PrivateMemoryEntry[] {
  return nextRecords.reduce(
    (currentRecords, nextRecord) => upsertRecord(currentRecords, 'entryId', nextRecord),
    records,
  )
}

function dedupeMemoryEntriesById(records: PrivateMemoryEntry[]): PrivateMemoryEntry[] {
  return records.reduce<PrivateMemoryEntry[]>(
    (currentRecords, nextRecord) => upsertRecord(currentRecords, 'entryId', nextRecord),
    [],
  )
}

function resolveErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return String(error)
}

function buildRecallQuery(currentInput: string, session: TemporarySessionRecord): string {
  const recentContext = session.messages
    .filter(message => message.role !== 'system')
    .slice(-4)
    .map(message => message.content.trim())
    .filter(Boolean)

  return [...recentContext, currentInput.trim()].join('\n')
}

function buildTemporarySessionTitle(displayName: string, sessionCount: number): string {
  return `${displayName} 的会话 ${sessionCount + 1}`
}

function resolveAssistantReplyText(messages: TemporarySessionMessage[]): string {
  return messages
    .map(message => message.content.trim())
    .filter(Boolean)
    .join('\n\n')
}

function buildProactiveMemoryWritebackEntry(
  task: ProactiveInteractionTaskRecord,
  assistantReply: string,
): PrivateMemoryEntry {
  const importanceScore = task.urgency === 'high' ? 4 : task.urgency === 'medium' ? 3 : 2
  const retention = task.trigger === 'memory-follow-up' || task.urgency === 'high'
    ? 'long-term'
    : 'short-term'

  return createPrivateMemoryEntry({
    content: `主动触达原因：${task.reason}；主动消息：${assistantReply}`.trim(),
    importanceScore,
    kind: 'relationship',
    lifeId: task.lifeId,
    retention,
    sourceSessionId: task.sessionId ?? undefined,
    summary: `主动跟进：${task.reason}`,
  })
}

function buildFinalAssistantReplyMessages(
  placeholderMessage: TemporarySessionMessage,
  assistantReplyContent: string,
  streamStatus: TemporarySessionMessage['streamStatus'] = 'completed',
): TemporarySessionMessage[] {
  const slicePlan = splitTemporaryAssistantReplyContent(assistantReplyContent)
  const normalizedSlicePlan = slicePlan.length > 0
    ? slicePlan
    : [{ content: assistantReplyContent.trim(), sliceType: 'text' as const }]

  return createTemporaryAssistantReplyGroup({
    deliverySource: placeholderMessage.deliverySource,
    groupId: placeholderMessage.groupId,
    slices: normalizedSlicePlan,
    sourceTaskId: placeholderMessage.sourceTaskId,
    streamStatus,
  })
}

function sortProactiveRecordsByUpdatedAt(
  records: ProactiveInteractionTaskRecord[],
): ProactiveInteractionTaskRecord[] {
  return [...records].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

export const useM1LifeWorkspaceStore = defineStore('m1-life-workspace', () => {
  const lifeRecords = shallowRef<LifeRecord[]>([])
  const workspaceRecords = shallowRef<WorkspaceRecord[]>([])
  const sessionRecords = shallowRef<TemporarySessionRecord[]>([])
  const memoryEntries = shallowRef<PrivateMemoryEntry[]>([])
  const proactiveTaskRecords = shallowRef<ProactiveInteractionTaskRecord[]>([])
  const relationshipStateRecords = shallowRef<RelationshipStateRecord[]>([])
  const relationshipEventRecords = shallowRef<RelationshipEventRecord[]>([])
  const recallAuditRecords = shallowRef<M1MemoryRecallAuditRecord[]>([])

  const latestRecallCandidates = shallowRef<MemoryRecallCandidate[]>([])
  const latestRecallQuery = shallowRef('')

  const selectedLifeId = shallowRef<string | null>(null)
  const activeSessionId = shallowRef<string | null>(null)

  const isHydrating = shallowRef(false)
  const isRequestingReply = shallowRef(false)
  const statusMessage = shallowRef('尚未加载单生命工作台。')
  const errorMessage = shallowRef<string | null>(null)
  const lastAssistantStreamResult = shallowRef<M1ArkAssistantStreamResult | null>(null)
  const proactiveSchedulerLastTickAt = shallowRef<string | null>(null)

  let proactiveSchedulerTimer: number | null = null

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

  const selectedLifeRecallAuditRecords = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortRecallAuditRecordsByCreatedAt(
      recallAuditRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  const latestRecallReport = computed<M1MemoryRagReport | null>(() =>
    selectedLifeRecallAuditRecords.value[0]?.report ?? null,
  )

  const recentRecallReports = computed<M1MemoryRagReport[]>(() =>
    selectedLifeRecallAuditRecords.value.slice(0, 6).map(record => record.report),
  )

  const activeSession = computed(() =>
    selectedLifeSessions.value.find(record => record.sessionId === activeSessionId.value) ?? null,
  )

  const selectedLifeLatestPersonaRegression = computed(() =>
    activeSession.value?.latestPersonaRegression
    ?? selectedLifeSessions.value.find(session => session.latestPersonaRegression)?.latestPersonaRegression
    ?? null,
  )

  const selectedLifePersonaRegressionTrend = computed<LifePersonaRegressionTrendReport | null>(() =>
    buildLifePersonaRegressionTrend(selectedLifeSessions.value),
  )

  const selectedLifeProactiveTasks = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortProactiveRecordsByUpdatedAt(
      proactiveTaskRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  function clearMessages() {
    errorMessage.value = null
  }

  function setActionError(failureStatus: string, error: unknown) {
    errorMessage.value = resolveErrorMessage(error)
    statusMessage.value = failureStatus
  }

  async function appendRecallAudit(input: {
    lifeId: string
    report: M1MemoryRagReport
    sessionId?: null | string
    trigger: 'proactive' | 'reply'
  }) {
    const nextRecord = createM1MemoryRecallAuditRecord(input)

    await repos.recallAuditRepo.append(nextRecord)
    recallAuditRecords.value = sortRecallAuditRecordsByCreatedAt([
      nextRecord,
      ...recallAuditRecords.value,
    ]).slice(0, 120)
  }

  function clearRecallState() {
    latestRecallCandidates.value = []
    latestRecallQuery.value = ''
  }

  function setLifeRecord(record: LifeRecord) {
    lifeRecords.value = sortByCreatedAt(upsertRecord(lifeRecords.value, 'lifeId', record))
  }

  function setWorkspaceRecord(record: WorkspaceRecord) {
    workspaceRecords.value = sortByCreatedAt(upsertRecord(workspaceRecords.value, 'workspaceId', record))
  }

  function setSessionRecord(record: TemporarySessionRecord) {
    sessionRecords.value = sortSessionsByUpdatedAt(upsertRecord(sessionRecords.value, 'sessionId', record))
  }

  function setRelationshipStateRecord(record: RelationshipStateRecord) {
    relationshipStateRecords.value = sortByCreatedAt(
      upsertRecord(relationshipStateRecords.value, 'relationshipStateId', record),
    )
  }

  function setProactiveTaskRecord(record: ProactiveInteractionTaskRecord) {
    proactiveTaskRecords.value = sortProactiveRecordsByUpdatedAt(
      upsertRecord(proactiveTaskRecords.value, 'taskId', record),
    )
  }

  function resolveLifeSessions(lifeId: string): TemporarySessionRecord[] {
    return sortSessionsByUpdatedAt(sessionRecords.value.filter(record => record.lifeId === lifeId))
  }

  function resolveLifeWorkspace(lifeId: string): WorkspaceRecord | null {
    return workspaceRecords.value.find(record => record.lifeId === lifeId) ?? null
  }

  async function upsertProactiveTaskRecord(record: ProactiveInteractionTaskRecord) {
    await repos.proactiveTaskRepo.upsert(record)
    setProactiveTaskRecord(record)
  }

  async function removeProactiveTasks(taskIds: string[]) {
    if (taskIds.length === 0) {
      return
    }

    await Promise.all(taskIds.map(taskId => repos.proactiveTaskRepo.remove(taskId)))
    proactiveTaskRecords.value = proactiveTaskRecords.value.filter(
      record => !taskIds.includes(record.taskId),
    )
  }

  async function cancelPendingProactiveTasksForLife(lifeId: string, reason: string) {
    const cancellableTasks = proactiveTaskRecords.value
      .filter(record =>
        record.lifeId === lifeId
        && (record.status === 'queued' || record.status === 'ready' || record.status === 'running'),
      )
      .map(record => cancelProactiveTask(record, {
        now: new Date(),
        reason,
      }))

    await Promise.all(cancellableTasks.map(record => upsertProactiveTaskRecord(record)))
  }

  async function createTemporarySessionForLife(life: LifeRecord): Promise<TemporarySessionRecord> {
    const workspace = resolveLifeWorkspace(life.lifeId)

    if (!workspace) {
      throw new Error(`未找到 ${life.displayName} 对应的工作空间。`)
    }

    const nextSession = appendMessagesToTemporarySession(
      createTemporarySessionRecord({
        workspaceId: workspace.workspaceId,
        lifeId: life.lifeId,
        title: buildTemporarySessionTitle(life.displayName, resolveLifeSessions(life.lifeId).length),
      }),
      [
        createTemporarySessionMessage({
          role: 'system',
          content: [
            `你正在查看“${life.displayName}”的单生命会话。`,
            '当前阶段通过真实模型验证独立工作空间、人格档案、私有记忆和单生命对话链路。',
          ].join('\n'),
        }),
      ],
    )

    await repos.sessionRepo.upsert(nextSession)
    setSessionRecord(nextSession)
    return nextSession
  }

  async function ensureTemporarySessionForLife(
    life: LifeRecord,
    preferredSessionId?: string | null,
  ): Promise<TemporarySessionRecord> {
    if (preferredSessionId) {
      const preferredSession = sessionRecords.value.find(record => record.sessionId === preferredSessionId)

      if (preferredSession) {
        return preferredSession
      }
    }

    return resolveLifeSessions(life.lifeId)[0] ?? createTemporarySessionForLife(life)
  }

  async function syncDerivedProactiveTasksForLife(
    life: LifeRecord,
    now: Date = new Date(),
  ) {
    const pendingTasks: ProactiveInteractionTaskRecord[] = []
    const currentTasks = () => [...proactiveTaskRecords.value, ...pendingTasks]
    const lifeSessions = resolveLifeSessions(life.lifeId)
    const sessionId = lifeSessions[0]?.sessionId ?? null
    const lifeMemoryEntries = memoryEntries.value.filter(entry => entry.lifeId === life.lifeId)

    const sessionReopenTask = maybeCreateSessionReopenTask({
      existingTasks: currentTasks(),
      life,
      now,
      sessionId,
      sessions: lifeSessions,
    })

    if (sessionReopenTask) {
      pendingTasks.push(sessionReopenTask)
      await upsertProactiveTaskRecord(sessionReopenTask)
    }

    const memoryFollowUpTask = maybeCreateMemoryFollowUpTask({
      existingTasks: currentTasks(),
      life,
      memoryEntries: lifeMemoryEntries,
      now,
      sessionId,
    })

    if (memoryFollowUpTask) {
      pendingTasks.push(memoryFollowUpTask)
      await upsertProactiveTaskRecord(memoryFollowUpTask)
    }

    const scheduledCheckInTask = maybeCreateScheduledCheckInTask({
      existingTasks: currentTasks(),
      life,
      now,
      sessionId,
      sessions: lifeSessions,
    })

    if (scheduledCheckInTask) {
      await upsertProactiveTaskRecord(scheduledCheckInTask)
    }
  }

  async function syncDerivedProactiveTasksForAllLives(now: Date = new Date()) {
    for (const life of lifeRecords.value) {
      await syncDerivedProactiveTasksForLife(life, now)
    }
  }

  async function deliverReadyProactiveTask(task: ProactiveInteractionTaskRecord) {
    const targetLife = lifeRecords.value.find(record => record.lifeId === task.lifeId)

    if (!targetLife) {
      await removeProactiveTasks([task.taskId])
      return
    }

    const baseSession = await ensureTemporarySessionForLife(targetLife, task.sessionId ?? null)
    const currentRelationshipState = relationshipStateRecords.value.find(
      record => record.lifeId === targetLife.lifeId,
    ) ?? createDefaultRelationshipState({
      lifeId: targetLife.lifeId,
    })
    const currentRelationshipEvents = relationshipEventRecords.value.filter(
      record => record.lifeId === targetLife.lifeId,
    )
    const proactiveLifeMemoryEntries = memoryEntries.value.filter(
      entry => entry.lifeId === targetLife.lifeId,
    )
    const proactiveRecallReferenceAt = createTimestamp()
    const proactiveRecallQuery = buildRecallQuery(task.reason, baseSession)
    const proactiveRagResult = await memoryRagRuntime.query({
      entries: proactiveLifeMemoryEntries,
      lifeId: targetLife.lifeId,
      limit: 6,
      query: proactiveRecallQuery,
      referenceAt: proactiveRecallReferenceAt,
    })
    const proactiveRecalledMemoryEntries = proactiveRagResult.candidates.map(
      candidate => candidate.entry,
    )

    if (selectedLifeId.value === targetLife.lifeId) {
      latestRecallCandidates.value = proactiveRagResult.candidates
      latestRecallQuery.value = proactiveRecallQuery
    }
    await appendRecallAudit({
      lifeId: targetLife.lifeId,
      report: proactiveRagResult.report,
      sessionId: baseSession.sessionId,
      trigger: 'proactive',
    })
    const runningTask = parseProactiveInteractionTaskRecord({
      ...task,
      attempts: task.attempts + 1,
      lastError: undefined,
      sessionId: baseSession.sessionId,
      status: 'running',
      updatedAt: createTimestamp(),
    })

    await upsertProactiveTaskRecord(runningTask)

    const streamingAssistantMessage = createTemporarySessionMessage({
      role: 'assistant',
      content: '...',
      deliverySource: runningTask.source,
      sourceTaskId: runningTask.taskId,
      streamStatus: 'streaming',
    })
    let streamingSession = appendMessagesToTemporarySession(baseSession, [streamingAssistantMessage])

    await repos.sessionRepo.upsert(streamingSession)
    setSessionRecord(streamingSession)

    if (selectedLifeId.value === targetLife.lifeId) {
      activeSessionId.value = streamingSession.sessionId
    }

    isRequestingReply.value = true
    lastAssistantStreamResult.value = null
    statusMessage.value = `正在为 ${targetLife.displayName} 投递一条主动消息。`

    try {
      const streamResult = await streamM1ArkProactiveReply({
        life: targetLife,
        memoryEntries: proactiveLifeMemoryEntries,
        recalledMemoryEntries: proactiveRecalledMemoryEntries,
        relationshipEvents: currentRelationshipEvents,
        relationshipState: currentRelationshipState,
        session: baseSession,
        task: runningTask,
        onDelta(partialContent) {
          streamingSession = replaceTemporarySessionMessage(streamingSession, {
            ...streamingAssistantMessage,
            content: partialContent || '...',
            streamStatus: 'streaming',
          })
          setSessionRecord(streamingSession)
        },
      })

      lastAssistantStreamResult.value = streamResult
      const finalizedAssistantMessages = buildFinalAssistantReplyMessages(
        streamingAssistantMessage,
        streamResult.content,
        streamResult.status,
      )
      const finalizedSession = replaceTemporarySessionMessageWithMessages(
        streamingSession,
        streamingAssistantMessage.messageId,
        finalizedAssistantMessages,
      )
      const nextSession = updateTemporarySessionDigest(
        finalizedSession,
        buildTemporarySessionDigest(finalizedSession, {
          recentWindowSize: 8,
        }),
      )

      if (streamResult.status === 'interrupted') {
        await repos.sessionRepo.upsert(nextSession)
        setSessionRecord(nextSession)

        if (selectedLifeId.value === targetLife.lifeId) {
          activeSessionId.value = nextSession.sessionId
        }

        const failedTask = resolveProactiveTaskFailure(runningTask, {
          errorMessage: streamResult.interruptionReason ?? '主动消息流式投递中断。',
          now: new Date(),
        })

        await upsertProactiveTaskRecord(failedTask)
        statusMessage.value = failedTask.status === 'queued'
          ? `为 ${targetLife.displayName} 的主动消息投递中断，已保留部分内容并安排重试。`
          : `为 ${targetLife.displayName} 的主动消息投递中断，已保留部分内容。`
        return
      }

      const assistantReplyText = resolveAssistantReplyText(finalizedAssistantMessages)
      const personaRegression = createLifePersonaReplyRegressionRecord(
        evaluateLifePersonaReplyRegression(targetLife, assistantReplyText),
        assistantReplyText,
      )
      const proactiveRelationshipEvent = inferRelationshipEventFromProactiveMessage({
        assistantReply: assistantReplyText,
        currentState: currentRelationshipState,
        lifeId: targetLife.lifeId,
        sourceSessionId: nextSession.sessionId,
        taskReason: runningTask.reason,
        trigger: runningTask.trigger,
        urgency: runningTask.urgency,
      })
      const nextRelationshipState = proactiveRelationshipEvent
        ? applyRelationshipEvent(currentRelationshipState, proactiveRelationshipEvent)
        : currentRelationshipState
      const proactiveMemoryEntry = buildProactiveMemoryWritebackEntry(runningTask, assistantReplyText)
      const proactiveRecalledEntriesWithTracking = recordPrivateMemoryRecall(
        proactiveRecalledMemoryEntries,
        proactiveRecallReferenceAt,
      )
      const nextSessionWithPersonaRegression = updateTemporarySessionPersonaRegression(
        nextSession,
        personaRegression,
      )
      const completedTask = parseProactiveInteractionTaskRecord({
        ...runningTask,
        completedAt: createTimestamp(),
        status: 'completed',
        updatedAt: createTimestamp(),
      })

      await Promise.all([
        upsertProactiveTaskRecord(completedTask),
        repos.sessionRepo.upsert(nextSessionWithPersonaRegression),
        repos.relationshipStateRepo.upsert(nextRelationshipState),
        ...(proactiveRelationshipEvent
          ? [repos.relationshipEventRepo.append(proactiveRelationshipEvent)]
          : []),
        ...proactiveRecalledEntriesWithTracking.map(entry => repos.privateMemoryRepo.upsert(entry)),
        repos.privateMemoryRepo.upsert(proactiveMemoryEntry),
      ])
      setSessionRecord(nextSessionWithPersonaRegression)
      setRelationshipStateRecord(nextRelationshipState)
      memoryEntries.value = sortByCreatedAt(
        upsertMemoryEntries(memoryEntries.value, [
          ...proactiveRecalledEntriesWithTracking,
          proactiveMemoryEntry,
        ]),
      )

      if (proactiveRelationshipEvent) {
        relationshipEventRecords.value = sortRelationshipEventsByCreatedAt([
          proactiveRelationshipEvent,
          ...relationshipEventRecords.value,
        ])
      }

      if (selectedLifeId.value === targetLife.lifeId) {
        activeSessionId.value = nextSessionWithPersonaRegression.sessionId
      }

      statusMessage.value = [
        `已为 ${targetLife.displayName} 投递一条主动消息。`,
        `人格回归 ${personaRegression.score} 分。`,
        `本轮候选召回来自 ${proactiveRagResult.retrievedSource === 'duckdb' ? 'DuckDB' : '内存'} 检索 + rerank，并已回写记忆与关系。`,
      ].join('')
    }
    catch (error) {
      const partialAssistantMessage = streamingSession.messages.find(
        message => message.messageId === streamingAssistantMessage.messageId,
      )

      if (partialAssistantMessage?.content.trim() && partialAssistantMessage.content !== '...') {
        const interruptedSession = replaceTemporarySessionMessage(streamingSession, {
          ...partialAssistantMessage,
          streamStatus: 'interrupted',
        })

        await repos.sessionRepo.upsert(interruptedSession)
        setSessionRecord(interruptedSession)
      }
      else {
        const revertedSession = replaceTemporarySessionMessageWithMessages(
          streamingSession,
          streamingAssistantMessage.messageId,
          [],
        )
        await repos.sessionRepo.upsert(revertedSession)
        setSessionRecord(revertedSession)
      }

      const failedTask = resolveProactiveTaskFailure(runningTask, {
        errorMessage: resolveErrorMessage(error),
        now: new Date(),
      })

      await upsertProactiveTaskRecord(failedTask)
      setActionError(
        failedTask.status === 'queued'
          ? `主动消息投递失败，${targetLife.displayName} 的会话已保留，并将稍后重试。`
          : `主动消息投递失败，${targetLife.displayName} 的会话已保留。`,
        error,
      )
    }
    finally {
      isRequestingReply.value = false
    }
  }

  async function runProactiveSchedulerTick() {
    proactiveSchedulerLastTickAt.value = createTimestamp()
    const now = new Date(proactiveSchedulerLastTickAt.value)

    const readyTask = sortProactiveTasksByNextRunAt(
      proactiveTaskRecords.value.filter(record => record.status === 'ready'),
    )[0] ?? null

    if (readyTask) {
      if (!isRequestingReply.value) {
        await deliverReadyProactiveTask(readyTask)
      }
      return
    }

    await syncDerivedProactiveTasksForAllLives(now)

    const dueTask = sortProactiveTasksByNextRunAt(
      proactiveTaskRecords.value.filter(record => record.status === 'queued'),
    ).find(record => record.nextRunAt.localeCompare(proactiveSchedulerLastTickAt.value!) <= 0)

    if (!dueTask) {
      return
    }

    const targetLife = lifeRecords.value.find(record => record.lifeId === dueTask.lifeId)

    if (!targetLife) {
      await removeProactiveTasks([dueTask.taskId])
      return
    }

    const decision = evaluateDueProactiveTask(dueTask, {
      allLifeTasks: proactiveTaskRecords.value.filter(record => record.lifeId === dueTask.lifeId),
      life: targetLife,
      latestInteractionAt: resolveLatestLifeInteractionAt(resolveLifeSessions(dueTask.lifeId)),
      now,
      relationshipState: relationshipStateRecords.value.find(
        record => record.lifeId === dueTask.lifeId,
      ) ?? null,
    })

    if (decision.decision === 'skip') {
      return
    }

    await upsertProactiveTaskRecord(decision.task)

    if (decision.decision === 'cancelled') {
      statusMessage.value = `已取消 ${targetLife.displayName} 一条过期的主动消息任务。`
      return
    }

    if (decision.decision === 'ready') {
      if (isRequestingReply.value) {
        statusMessage.value = `已为 ${targetLife.displayName} 准备一条主动消息，等待当前请求结束后投递。`
        return
      }

      await deliverReadyProactiveTask(decision.task)
    }
  }

  function startProactiveScheduler() {
    if (proactiveSchedulerTimer) {
      return
    }

    proactiveSchedulerTimer = window.setInterval(() => {
      void runProactiveSchedulerTick()
    }, 30 * 1000)
  }

  async function hydrate() {
    clearMessages()
    isHydrating.value = true
    statusMessage.value = '正在恢复本地单生命工作台。'

    try {
      const [
        nextLifeRecords,
        nextProactiveTaskRecords,
        nextRecallAuditRecords,
        nextWorkspaceRecords,
        nextSessionRecords,
        nextMemoryEntries,
        nextRelationshipStateRecords,
        nextRelationshipEventRecords,
      ] = await Promise.all([
        repos.lifeRepo.getAll(),
        repos.proactiveTaskRepo.getAll(),
        repos.recallAuditRepo.getAll(),
        repos.workspaceRepo.getAll(),
        repos.sessionRepo.getAll(),
        repos.privateMemoryRepo.getAll(),
        repos.relationshipStateRepo.getAll(),
        repos.relationshipEventRepo.getAll(),
      ])

      lifeRecords.value = sortByCreatedAt(nextLifeRecords)
      proactiveTaskRecords.value = sortProactiveRecordsByUpdatedAt(nextProactiveTaskRecords)
      recallAuditRecords.value = sortRecallAuditRecordsByCreatedAt(nextRecallAuditRecords)
      workspaceRecords.value = sortByCreatedAt(nextWorkspaceRecords)
      sessionRecords.value = sortSessionsByUpdatedAt(nextSessionRecords)
      memoryEntries.value = sortByCreatedAt(nextMemoryEntries)
      relationshipStateRecords.value = sortByCreatedAt(nextRelationshipStateRecords)
      relationshipEventRecords.value = sortRelationshipEventsByCreatedAt(nextRelationshipEventRecords)
      void memoryRagRuntime.primeEntries(nextMemoryEntries)

      if (!selectedLifeId.value || !lifeRecords.value.some(record => record.lifeId === selectedLifeId.value)) {
        selectedLifeId.value = lifeRecords.value[0]?.lifeId ?? null
      }

      activeSessionId.value = selectedLifeId.value
        ? resolveLifeSessions(selectedLifeId.value)[0]?.sessionId ?? null
        : null

      statusMessage.value = lifeRecords.value.length > 0
        ? '本地生命与会话记录已恢复。'
        : '当前还没有生命记录，可以先创建生命或导入 AIRI 基础档案。'

      await syncDerivedProactiveTasksForAllLives(new Date())
      startProactiveScheduler()
      await runProactiveSchedulerTick()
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
    activeSessionId.value = resolveLifeSessions(lifeId)[0]?.sessionId ?? null
    clearRecallState()
    statusMessage.value = '已切换当前生命。'
    errorMessage.value = null

    const nextLife = lifeRecords.value.find(record => record.lifeId === lifeId)
    if (nextLife) {
      void syncDerivedProactiveTasksForLife(nextLife)
      void runProactiveSchedulerTick()
    }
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
      activeSessionId.value = resolveLifeSessions(targetSession.lifeId)[0]?.sessionId ?? null
    }

    clearRecallState()
    statusMessage.value = '已删除临时会话。'

    const targetLife = lifeRecords.value.find(record => record.lifeId === targetSession.lifeId)
    if (targetLife) {
      await syncDerivedProactiveTasksForLife(targetLife)
    }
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

    setLifeRecord(bundle.life)
    setWorkspaceRecord(bundle.workspace)
    setRelationshipStateRecord(nextRelationshipState)
    selectedLifeId.value = bundle.life.lifeId
    clearRecallState()

    await startTemporarySession()
    await syncDerivedProactiveTasksForLife(bundle.life)
    statusMessage.value = `已创建生命“${bundle.life.displayName}”并进入默认会话。`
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

    setLifeRecord(bundle.life)
    setWorkspaceRecord(bundle.workspace)
    setRelationshipStateRecord(nextRelationshipState)
    selectedLifeId.value = bundle.life.lifeId
    clearRecallState()

    await startTemporarySession()
    await syncDerivedProactiveTasksForLife(bundle.life)
    statusMessage.value = `已导入 AIRI 基础档案，并进入“${bundle.life.displayName}”的默认会话。`
  }

  async function updateSelectedLifeProfile(input: UpdateLifeRecordInput) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再编辑人格档案。')
    }

    const nextLifeRecord = updateLifeRecord(selectedLife.value, input)

    await repos.lifeRepo.upsert(nextLifeRecord)
    setLifeRecord(nextLifeRecord)
    statusMessage.value = `已更新“${nextLifeRecord.displayName}”的人格档案。`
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
    await syncDerivedProactiveTasksForLife(selectedLife.value)
    statusMessage.value = `已向“${selectedLife.value.displayName}”写入一条 ${nextEntry.kind} 记忆。`
  }

  async function startTemporarySession() {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先准备好生命，再开启会话。')
    }

    const nextSession = await createTemporarySessionForLife(selectedLife.value)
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

    await cancelPendingProactiveTasksForLife(
      selectedLife.value.lifeId,
      '用户已主动发起新的对话，待发送的主动消息撤回。',
    )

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
    const recallReferenceAt = createTimestamp()
    const recallQuery = buildRecallQuery(content, sessionForRequest)
    const ragResult = await memoryRagRuntime.query({
      entries: selectedLifeMemoryEntries.value,
      lifeId: selectedLife.value.lifeId,
      limit: 8,
      query: recallQuery,
      referenceAt: recallReferenceAt,
    })
    const recallCandidates = ragResult.candidates

    const recalledMemoryEntries = recallCandidates.map(candidate => candidate.entry)
    const currentRelationshipState = selectedLifeRelationshipState.value
      ?? createDefaultRelationshipState({ lifeId: selectedLife.value.lifeId })
    const currentRelationshipEvents = selectedLifeRelationshipEvents.value
    latestRecallCandidates.value = recallCandidates
    latestRecallQuery.value = recallQuery
    await appendRecallAudit({
      lifeId: selectedLife.value.lifeId,
      report: ragResult.report,
      sessionId: sessionForRequest.sessionId,
      trigger: 'reply',
    })

    await repos.sessionRepo.upsert(sessionForRequest)
    setSessionRecord(sessionForRequest)
    activeSessionId.value = sessionForRequest.sessionId

    isRequestingReply.value = true
    lastAssistantStreamResult.value = null
    let streamingAssistantMessage: TemporarySessionMessage | null = null
    let streamingSession = sessionForRequest
    statusMessage.value = `正在请求 ${selectedLife.value.displayName} 的模型回复。`

    try {
      const nextPersonaState = resolveNextLifePersonaState(selectedLife.value, userMessage.content)
      const lifeRecordForReply = updateLifeRecord(selectedLife.value, {
        personaState: nextPersonaState,
      })

      streamingAssistantMessage = createTemporarySessionMessage({
        role: 'assistant',
        content: '...',
        streamStatus: 'streaming',
      })
      streamingSession = appendMessagesToTemporarySession(sessionForRequest, [
        streamingAssistantMessage,
      ])
      setSessionRecord(streamingSession)
      activeSessionId.value = streamingSession.sessionId

      const streamResult = await streamM1ArkAssistantReply({
        life: lifeRecordForReply,
        memoryEntries: selectedLifeMemoryEntries.value,
        recalledMemoryEntries,
        relationshipEvents: currentRelationshipEvents,
        relationshipState: currentRelationshipState,
        session: sessionForRequest,
        onDelta(partialContent) {
          if (!streamingAssistantMessage) {
            return
          }

          streamingSession = replaceTemporarySessionMessage(streamingSession, {
            ...streamingAssistantMessage,
            content: partialContent || '...',
            streamStatus: 'streaming',
          })
          setSessionRecord(streamingSession)
          activeSessionId.value = streamingSession.sessionId
        },
      })

      lastAssistantStreamResult.value = streamResult
      const finalizedAssistantMessages = buildFinalAssistantReplyMessages(
        streamingAssistantMessage!,
        streamResult.content,
        streamResult.status,
      )
      const finalizedSession = replaceTemporarySessionMessageWithMessages(
        streamingSession,
        streamingAssistantMessage!.messageId,
        finalizedAssistantMessages,
      )
      const nextSession = updateTemporarySessionDigest(
        finalizedSession,
        buildTemporarySessionDigest(finalizedSession, {
          recentWindowSize: 8,
        }),
      )

      if (streamResult.status === 'interrupted') {
        await repos.sessionRepo.upsert(nextSession)
        setSessionRecord(nextSession)
        activeSessionId.value = nextSession.sessionId
        statusMessage.value = '模型流式输出中断，已保留已生成内容，并记录尾部状态等待后续诊断。'
        return
      }

      const assistantReplyText = resolveAssistantReplyText(finalizedAssistantMessages)
      const personaRegression = createLifePersonaReplyRegressionRecord(
        evaluateLifePersonaReplyRegression(lifeRecordForReply, assistantReplyText),
        assistantReplyText,
      )
      const recalledEntriesWithTracking = recordPrivateMemoryRecall(
        recalledMemoryEntries,
        recallReferenceAt,
      )
      const inferredRelationshipEvent = inferRelationshipEventFromTurn({
        assistantReply: assistantReplyText,
        currentState: currentRelationshipState,
        lifeId: lifeRecordForReply.lifeId,
        recentEvents: currentRelationshipEvents,
        sourceSessionId: sessionAfterUserMessage.sessionId,
        userMessage: userMessage.content,
      })
      const nextRelationshipState = inferredRelationshipEvent
        ? applyRelationshipEvent(currentRelationshipState, inferredRelationshipEvent)
        : currentRelationshipState

      const refinedMemoryResult = refineSessionMemories({
        assistantReply: assistantReplyText,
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
      const nextSessionWithPersonaRegression = updateTemporarySessionPersonaRegression(
        nextSession,
        personaRegression,
      )

      await Promise.all([
        repos.lifeRepo.upsert(lifeRecordForReply),
        repos.sessionRepo.upsert(nextSessionWithPersonaRegression),
        repos.relationshipStateRepo.upsert(nextRelationshipState),
        ...(inferredRelationshipEvent
          ? [repos.relationshipEventRepo.append(inferredRelationshipEvent)]
          : []),
        ...memoryWritebacks.map(entry => repos.privateMemoryRepo.upsert(entry)),
      ])

      setLifeRecord(lifeRecordForReply)
      setSessionRecord(nextSessionWithPersonaRegression)
      memoryEntries.value = sortByCreatedAt(
        upsertMemoryEntries(memoryEntries.value, memoryWritebacks),
      )
      setRelationshipStateRecord(nextRelationshipState)
      if (inferredRelationshipEvent) {
        relationshipEventRecords.value = sortRelationshipEventsByCreatedAt([
          inferredRelationshipEvent,
          ...relationshipEventRecords.value,
        ])
      }

      activeSessionId.value = nextSession.sessionId
      await syncDerivedProactiveTasksForLife(lifeRecordForReply)
      statusMessage.value = [
        `已完成与“${lifeRecordForReply.displayName}”的一轮对话。`,
        `人格回归 ${personaRegression.score} 分。`,
        `回写 ${recalledEntriesWithTracking.length} 条召回记忆，`,
        `新增 ${refinedMemoryResult.createdEntries.length} 条提炼记忆，`,
        `合并 ${refinedMemoryResult.mergedEntries.length} 条已有记忆。`,
        `跳过 ${refinedMemoryResult.skippedDraftCount} 条低增量草稿。`,
        `本轮候选召回来自 ${ragResult.retrievedSource === 'duckdb' ? 'DuckDB' : '内存'} 检索 + rerank。`,
      ].join('')
    }
    catch (error) {
      if (streamingAssistantMessage) {
        const partialAssistantMessage = streamingSession.messages.find(
          message => message.messageId === streamingAssistantMessage!.messageId,
        )

        if (partialAssistantMessage?.content.trim() && partialAssistantMessage.content !== '...') {
          const interruptedSession = replaceTemporarySessionMessage(streamingSession, {
            ...partialAssistantMessage,
            streamStatus: 'interrupted',
          })

          await repos.sessionRepo.upsert(interruptedSession)
          setSessionRecord(interruptedSession)
          activeSessionId.value = interruptedSession.sessionId
        }
        else {
          setSessionRecord(sessionAfterUserMessage)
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
    deleteTemporarySession,
    errorMessage,
    hydrate,
    importAiriBaseProfile,
    isHydrating,
    isRequestingReply,
    lastAssistantStreamResult,
    lifeRecords,
    latestRecallCandidates,
    latestRecallQuery,
    latestRecallReport,
    memoryEntries,
    proactiveSchedulerLastTickAt,
    proactiveTaskRecords,
    recentRecallReports,
    selectedLife,
    selectedLifeId,
    selectedLifeMemoryEntries,
    selectedLifeMemoryProfile,
    selectedLifeMemoryTimeline,
    selectedLifeLatestPersonaRegression,
    selectedLifePersonaRegressionTrend,
    selectedLifeProactiveTasks,
    selectedLifeRelationshipEvents,
    selectedLifeRelationshipState,
    selectedLifeSessions,
    selectedWorkspace,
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
