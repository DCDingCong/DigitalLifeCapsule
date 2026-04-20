import type {
  LifeIdentity,
  LifePersona,
  LifePersonaAutoCorrectionPlan,
  LifePersonaLongTermReport,
  LifePersonaRegressionTrendReport,
  LifeRecord,
  LifeSelfModel,
  LifeSpeechSettings,
  ProactiveInteractionTaskRecord,
  TemporarySessionMessage,
  TemporarySessionRecord,
  UpdateLifeRecordInput,
  WorkspaceRecord,
} from '@digital-life-capsule/life-core'
import type {
  InteractionGovernanceAuditRecord,
  InteractionGovernanceEventRecord,
  InteractionGovernanceInput,
  InteractionGovernanceLongTermReport,
  InteractionGovernanceProfile,
  InteractionGovernanceSource,
} from '@digital-life-capsule/life-interaction-governance'
import type {
  InterpretationAuditRecord,
  InterpretationResult,
  UserInteractionBaseline,
} from '@digital-life-capsule/life-interpretation'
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
import type {
  CreateLifeVoicePackInput,
  LifeVoiceAssetPackage,
  LifeVoicePack,
  LifeVoicePackSample,
  SpeechProviderCapabilitySummary,
  SpeechVoiceOption,
} from '@digital-life-capsule/life-speech'
import type { M1ArkAssistantStreamResult } from './m1-ark-client'
import type { M1VoiceSampleRecord } from './m1-localforage-repos'
import type { M1MemoryRagReport } from './m1-memory-rag'
import type { M1MemoryRecallAuditRecord } from './m1-recall-audit'
import type { M1SpeechPlaybackStatus } from './m1-speech-runtime'
import {
  appendMessagesToTemporarySession,
  buildLifePersonaCorrectionUpdate,
  buildLifePersonaLongTermReport,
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
  resolveLifePersonaAutoCorrectionPlan,
  resolveLifeProactiveSettings,
  resolveLifeSpeechSettings,
  resolveNextLifePersonaState,
  splitTemporaryAssistantReplyContent,
  updateLifeRecord,
  updateTemporarySessionDigest,
  updateTemporarySessionPersonaRegression,
} from '@digital-life-capsule/life-core'
import { parseAiriBaseProfileText } from '@digital-life-capsule/life-importers'
import { buildInteractionGovernanceEvents, buildInteractionGovernanceLongTermReport, buildInteractionGovernanceProfile, createInteractionGovernanceAuditRecord, parseInteractionGovernanceProfile } from '@digital-life-capsule/life-interaction-governance'
import {
  applyInterpretationCounterEvidence,
  applyInterpretationDecay,
  buildInterpretationResult,
  createDefaultUserInteractionBaseline,
  createInterpretationAuditRecord,
  updateUserInteractionBaseline,
} from '@digital-life-capsule/life-interpretation'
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
import {
  buildImportedLifeVoicePackManifest,
  createDefaultVoicePacksForLife,
  createLifeVoiceAssetPackage,
  createLifeVoicePack,
  listDefaultSpeechVoiceOptions,
  parseImportedLifeVoicePackManifest,
  resolveSpeechSettingsFromVoicePack,
} from '@digital-life-capsule/life-speech'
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
  maybeCreateColdStartTask,
  maybeCreateDigestFollowUpTask,
  maybeCreateMemoryFollowUpTask,
  maybeCreateScheduledCheckInTask,
  maybeCreateSessionReopenTask,
  maybeCreateTimelineCheckInTask,
  resolveLatestLifeInteractionAt,
  resolveProactiveTaskFailure,
  sortProactiveTasksByNextRunAt,
} from './m1-proactive-scheduler'
import { createM1MemoryRecallAuditRecord } from './m1-recall-audit'
import { discoverM1SpeechVoices } from './m1-speech-config'
import {
  createLifeSpeechPresenceMemoryEntry,
  resolveLifeSpeechPlaybackPlan,
} from './m1-speech-presence'
import { createM1SpeechRuntime } from './m1-speech-runtime'
import {
  resolveLifePresentationPolicy,
  resolveLifeSpeechAutoPlayDecision,
  splitAssistantReplyWithPresentationPolicy,
} from './presentation-policy'
import {
  buildVoiceAssetPackageDetails,
  removeVoiceSampleFromPackageState,
  sortVoiceSamplesForAssetPackage,
  syncVoicePackWithSamples,
} from './voice-asset-management'

const repos = createM1LocalRepos()
const memoryRagRuntime = createM1MemoryRagRuntime()

function resolveMemoryRagSourceLabel(source: M1MemoryRagReport['retrievedSource']): string {
  if (source === 'duckdb') {
    return 'DuckDB'
  }

  if (source === 'hybrid') {
    return 'DuckDB + 向量'
  }

  if (source === 'vector') {
    return '向量'
  }

  return '内存'
}
const speechRuntime = createM1SpeechRuntime({
  cacheRepo: repos.speechCacheRepo,
})

function waitMs(delayMs: number): Promise<void> {
  if (delayMs <= 0) {
    return Promise.resolve()
  }

  return new Promise(resolve => setTimeout(resolve, delayMs))
}

export interface SelectedLifeVoiceAssetPackageDetail {
  assetPackage: LifeVoiceAssetPackage
  linkedVoicePacks: LifeVoicePack[]
  samples: M1VoiceSampleRecord[]
}

interface CreateManualLifeInput {
  displayName: string
  identity?: Partial<LifeIdentity>
  persona?: Partial<LifePersona>
  selfModel?: Partial<LifeSelfModel>
  summary: string
}

type CreateMemoryInput = Omit<CreatePrivateMemoryEntryInput, 'lifeId'>
type IdentifierKey<T extends Record<string, unknown>> = keyof T & string

function createDefaultSpeechVoiceDiscoveryCapability(): SpeechProviderCapabilitySummary {
  return {
    discoveryMode: 'builtin-fallback',
    provider: 'openai-compatible',
    statusLabel: '当前未配置独立语音模型',
    statusReason: '当前未配置独立语音模型，正在使用默认声音列表。',
    supportsVoiceDiscovery: false,
  }
}

function sortByCreatedAt<T extends { createdAt: string }>(records: T[]): T[] {
  return [...records].sort((left, right) => left.createdAt.localeCompare(right.createdAt))
}

function sortVoiceSamplesByImportedAt(records: M1VoiceSampleRecord[]): M1VoiceSampleRecord[] {
  return [...records].sort((left, right) => left.importedAt.localeCompare(right.importedAt))
}

function sortSessionsByUpdatedAt(records: TemporarySessionRecord[]): TemporarySessionRecord[] {
  return [...records].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

function sortRecallAuditRecordsByCreatedAt(records: M1MemoryRecallAuditRecord[]): M1MemoryRecallAuditRecord[] {
  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

function sortInteractionGovernanceEventRecordsByCreatedAt(
  records: InteractionGovernanceEventRecord[],
): InteractionGovernanceEventRecord[] {
  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

function sortInteractionGovernanceAuditRecordsByCreatedAt(
  records: InteractionGovernanceAuditRecord[],
): InteractionGovernanceAuditRecord[] {
  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

function sortInterpretationAuditRecordsByCreatedAt(
  records: InterpretationAuditRecord[],
): InterpretationAuditRecord[] {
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

function decodeBase64ToArrayBuffer(base64Data: string): ArrayBuffer {
  if (typeof atob !== 'function') {
    throw new TypeError('当前运行环境不支持解码成品语音包。')
  }

  const binary = atob(base64Data)
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}

function sanitizeVoicePackExportFileName(name: string): string {
  const normalized = name.trim().replace(/[\\/:*?"<>|]+/g, '-')
  return normalized.length ? normalized : 'voice-pack'
}

function toVoicePackSample(sample: M1VoiceSampleRecord): LifeVoicePackSample {
  return {
    assetId: sample.assetId,
    fileName: sample.fileName,
    importedAt: sample.importedAt,
    mimeType: sample.mimeType,
    sampleId: sample.sampleId,
    sizeBytes: sample.sizeBytes,
  }
}

function resolveAssistantReplyText(messages: TemporarySessionMessage[]): string {
  return messages
    .map(message => message.content.trim())
    .filter(Boolean)
    .join('\n\n')
}

function resolveAssistantMessageGroup(
  messages: TemporarySessionMessage[],
  groupId: string,
): TemporarySessionMessage[] {
  return messages.filter(message =>
    message.role === 'assistant'
    && (message.groupId ?? message.messageId) === groupId,
  )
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

function toLifeInteractionGovernanceSummary(profile: InteractionGovernanceProfile) {
  return {
    allowedProactiveTriggers: profile.allowedProactiveTriggers,
    bufferMode: profile.bufferMode,
    eventTypes: profile.eventTypes,
    inertiaHours: profile.inertiaHours,
    intimacyCap: profile.intimacyCap,
    irreversibleTraceWeight: profile.irreversibleTraceWeight,
    refusalMode: profile.refusalMode,
    riskLevel: profile.riskLevel,
    summary: profile.summary,
    suppressedProactiveTriggers: profile.suppressedProactiveTriggers,
    updatedAt: profile.updatedAt,
  }
}

function toLifeInterpretationSummary(result: InterpretationResult) {
  return {
    actionBiases: result.actionBiases,
    emotionalImplications: result.emotionalImplications,
    summary: result.summary,
    topHypothesisKinds: result.topHypotheses.map(hypothesis => hypothesis.kind),
    uncertaintyLevel: result.uncertaintyLevel,
    updatedAt: result.updatedAt,
  }
}

function resolveLastAssistantMessage(
  session: TemporarySessionRecord,
): null | TemporarySessionMessage {
  const assistantMessages = session.messages.filter(message => message.role === 'assistant')
  return assistantMessages[assistantMessages.length - 1] ?? null
}

function resolveReplyDelayHours(
  previousAssistantMessage: null | TemporarySessionMessage,
  currentUserMessage: TemporarySessionMessage,
): null | number {
  if (!previousAssistantMessage) {
    return null
  }

  const previousAssistantTime = new Date(previousAssistantMessage.createdAt).getTime()
  const currentUserTime = new Date(currentUserMessage.createdAt).getTime()

  if (Number.isNaN(previousAssistantTime) || Number.isNaN(currentUserTime) || currentUserTime < previousAssistantTime) {
    return null
  }

  return (currentUserTime - previousAssistantTime) / (60 * 60 * 1000)
}

function resolveInterpretationCounterSignals(
  content: string,
  result: InterpretationResult,
): string[] {
  const nextSignals: string[] = []
  const normalizedContent = content.trim().toLowerCase()
  const topKinds = result.topHypotheses.map(hypothesis => hypothesis.kind)

  if (normalizedContent.includes('谢谢') || normalizedContent.includes('好呀') || normalizedContent.includes('可以')) {
    nextSignals.push('user-replied-warmly-after-delay')
  }

  if (normalizedContent.includes('抱歉') || normalizedContent.includes('对不起') || topKinds.includes('repair-seeking')) {
    nextSignals.push('explicit-repair')
  }

  if (normalizedContent.includes('不要再') || normalizedContent.includes('别再') || topKinds.includes('boundary-probing')) {
    nextSignals.push('explicit-boundary')
  }

  return [...new Set(nextSignals)]
}

function buildFinalAssistantReplyMessages(
  placeholderMessage: TemporarySessionMessage,
  assistantReplyContent: string,
  options?: {
    life?: LifeRecord
    relationshipState?: RelationshipStateRecord | null
    task?: ProactiveInteractionTaskRecord | null
  },
  streamStatus: TemporarySessionMessage['streamStatus'] = 'completed',
): TemporarySessionMessage[] {
  const presentationPolicy = options?.life
    ? resolveLifePresentationPolicy({
        interactionGovernance: options.life.interactionGovernance,
        interpretationSummary: options.life.interpretationSummary,
        life: options.life,
        relationshipState: options.relationshipState ?? null,
        task: options.task ?? null,
      })
    : null
  const slicePlan = presentationPolicy
    ? splitAssistantReplyWithPresentationPolicy(assistantReplyContent, presentationPolicy)
    : splitTemporaryAssistantReplyContent(assistantReplyContent)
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

function resolveAssistantPlaybackGroupId(messages: TemporarySessionMessage[]): null | string {
  const targetMessage = messages.at(-1)

  if (!targetMessage) {
    return null
  }

  return targetMessage.groupId ?? targetMessage.messageId
}

function sortProactiveRecordsByUpdatedAt(
  records: ProactiveInteractionTaskRecord[],
): ProactiveInteractionTaskRecord[] {
  return [...records].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

function sortVoicePacksByUpdatedAt(records: LifeVoicePack[]): LifeVoicePack[] {
  return [...records].sort((left, right) => {
    if (left.sortOrder !== right.sortOrder) {
      return left.sortOrder - right.sortOrder
    }

    return right.updatedAt.localeCompare(left.updatedAt)
  })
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
  const interactionGovernanceEventRecords = shallowRef<InteractionGovernanceEventRecord[]>([])
  const interactionGovernanceAuditRecords = shallowRef<InteractionGovernanceAuditRecord[]>([])
  const interpretationAuditRecords = shallowRef<InterpretationAuditRecord[]>([])
  const userInteractionBaselines = shallowRef<UserInteractionBaseline[]>([])
  const voiceAssetPackageRecords = shallowRef<LifeVoiceAssetPackage[]>([])
  const voicePackRecords = shallowRef<LifeVoicePack[]>([])
  const voiceSampleRecords = shallowRef<M1VoiceSampleRecord[]>([])
  const availableSpeechVoiceOptions = shallowRef<SpeechVoiceOption[]>(listDefaultSpeechVoiceOptions())
  const speechVoiceDiscoveryCapability = shallowRef<SpeechProviderCapabilitySummary>(createDefaultSpeechVoiceDiscoveryCapability())
  const isRefreshingSpeechVoiceOptions = shallowRef(false)
  const speechVoiceOptionError = shallowRef<string | null>(null)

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
  const speechPlaybackTargetId = shallowRef<string | null>(null)
  const speechPlaybackStatus = shallowRef<M1SpeechPlaybackStatus>('idle')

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

  const selectedLifeInteractionGovernanceEvents = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortInteractionGovernanceEventRecordsByCreatedAt(
      interactionGovernanceEventRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  const selectedLifeInteractionGovernanceAudits = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortInteractionGovernanceAuditRecordsByCreatedAt(
      interactionGovernanceAuditRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  const selectedLifeInterpretationAudits = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortInterpretationAuditRecordsByCreatedAt(
      interpretationAuditRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  const selectedLifeUserInteractionBaseline = computed<UserInteractionBaseline | null>(() => {
    if (!selectedLifeId.value) {
      return null
    }

    return userInteractionBaselines.value.find(record => record.lifeId === selectedLifeId.value) ?? null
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
  const selectedLifePersonaLongTermReport = computed<LifePersonaLongTermReport | null>(() =>
    selectedLife.value
      ? buildLifePersonaLongTermReport(selectedLife.value, selectedLifeSessions.value)
      : null,
  )
  const selectedLifeInteractionGovernanceLongTermReport = computed<InteractionGovernanceLongTermReport | null>(() => {
    if (!selectedLife.value) {
      return null
    }

    return buildInteractionGovernanceLongTermReport({
      audits: selectedLifeInteractionGovernanceAudits.value,
      profile: selectedLife.value.interactionGovernance
        ? parseInteractionGovernanceProfile(selectedLife.value.interactionGovernance)
        : null,
    })
  })

  const selectedLifeProactiveTasks = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortProactiveRecordsByUpdatedAt(
      proactiveTaskRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  const selectedLifeVoicePacks = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return sortVoicePacksByUpdatedAt(
      voicePackRecords.value.filter(record => record.lifeId === selectedLifeId.value),
    )
  })

  const selectedLifeActiveVoicePack = computed<LifeVoicePack | null>(() => {
    const activeVoicePackId = selectedLife.value?.activeVoicePackId

    if (!activeVoicePackId) {
      return selectedLifeVoicePacks.value[0] ?? null
    }

    return selectedLifeVoicePacks.value.find(record => record.voicePackId === activeVoicePackId) ?? null
  })

  const selectedLifeVoiceAssetPackages = computed(() => {
    if (!selectedLifeId.value) {
      return []
    }

    return [...voiceAssetPackageRecords.value]
      .filter(record => record.lifeId === selectedLifeId.value)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  })
  const selectedLifeVoiceAssetPackageDetails = computed<SelectedLifeVoiceAssetPackageDetail[]>(() =>
    buildVoiceAssetPackageDetails({
      assetPackages: selectedLifeVoiceAssetPackages.value,
      samples: voiceSampleRecords.value.filter(sample =>
        selectedLifeVoicePacks.value.some(voicePack => voicePack.voicePackId === sample.voicePackId),
      ),
      voicePacks: selectedLifeVoicePacks.value,
    }),
  )

  const isSpeechPlaybackAvailable = computed(() => speechRuntime.isConfigured())

  function clearMessages() {
    speechRuntime.stop()
    speechPlaybackStatus.value = 'idle'
    speechPlaybackTargetId.value = null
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

  async function appendInteractionGovernanceEvents(records: InteractionGovernanceEventRecord[]) {
    if (records.length === 0) {
      return
    }

    await Promise.all(records.map(record => repos.interactionGovernanceEventRepo.append(record)))
    interactionGovernanceEventRecords.value = sortInteractionGovernanceEventRecordsByCreatedAt([
      ...records,
      ...interactionGovernanceEventRecords.value,
    ])
  }

  async function appendInteractionGovernanceAudit(record: InteractionGovernanceAuditRecord) {
    await repos.interactionGovernanceAuditRepo.append(record)
    interactionGovernanceAuditRecords.value = sortInteractionGovernanceAuditRecordsByCreatedAt([
      record,
      ...interactionGovernanceAuditRecords.value,
    ]).slice(0, 180)
  }

  async function appendInterpretationAudit(record: InterpretationAuditRecord) {
    await repos.interpretationAuditRepo.append(record)
    interpretationAuditRecords.value = sortInterpretationAuditRecordsByCreatedAt([
      record,
      ...interpretationAuditRecords.value,
    ]).slice(0, 180)
  }

  async function upsertUserInteractionBaseline(record: UserInteractionBaseline) {
    await repos.userInteractionBaselineRepo.upsert(record)
    userInteractionBaselines.value = upsertRecord(userInteractionBaselines.value, 'lifeId', record)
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

  function setVoicePackRecord(record: LifeVoicePack) {
    voicePackRecords.value = sortVoicePacksByUpdatedAt(
      upsertRecord(voicePackRecords.value, 'voicePackId', record),
    )
  }

  function setVoiceAssetPackageRecord(record: LifeVoiceAssetPackage) {
    voiceAssetPackageRecords.value = sortByCreatedAt(
      upsertRecord(voiceAssetPackageRecords.value, 'assetPackageId', record),
    )
  }

  function setVoiceSampleRecord(record: M1VoiceSampleRecord) {
    voiceSampleRecords.value = sortVoiceSamplesByImportedAt(
      upsertRecord(voiceSampleRecords.value, 'sampleId', record),
    )
  }

  async function refreshSpeechVoiceOptions() {
    isRefreshingSpeechVoiceOptions.value = true
    speechVoiceOptionError.value = null

    try {
      const discoveryResult = await discoverM1SpeechVoices({
        extraVoiceIds: voicePackRecords.value.map(record => record.voiceId),
        fetcher: fetch,
      })
      availableSpeechVoiceOptions.value = discoveryResult.options
      speechVoiceDiscoveryCapability.value = discoveryResult.capability
    }
    catch (error) {
      speechVoiceOptionError.value = 'Provider voice 列表刷新失败，已回退到默认声音列表。'
      availableSpeechVoiceOptions.value = listDefaultSpeechVoiceOptions()
      speechVoiceDiscoveryCapability.value = {
        discoveryMode: 'builtin-fallback',
        provider: 'openai-compatible',
        statusLabel: '已回退到默认声音列表',
        statusReason: 'Provider voice 列表刷新失败，当前已回退到默认声音列表。',
        supportsVoiceDiscovery: true,
      }
      console.warn('[m1-speech] refresh speech voice options failed', error)
    }
    finally {
      isRefreshingSpeechVoiceOptions.value = false
    }
  }

  function resolveLifeSessions(lifeId: string): TemporarySessionRecord[] {
    return sortSessionsByUpdatedAt(sessionRecords.value.filter(record => record.lifeId === lifeId))
  }

  function resolveLifeWorkspace(lifeId: string): WorkspaceRecord | null {
    return workspaceRecords.value.find(record => record.lifeId === lifeId) ?? null
  }

  async function ensureBuiltinVoicePacksForLife(life: LifeRecord): Promise<LifeRecord> {
    const existingVoicePacks = voicePackRecords.value.filter(record => record.lifeId === life.lifeId)
    let nextVoicePacks = existingVoicePacks

    if (existingVoicePacks.length === 0) {
      nextVoicePacks = createDefaultVoicePacksForLife(life.lifeId)
      await Promise.all(nextVoicePacks.map(record => repos.voicePackRepo.upsert(record)))
      voicePackRecords.value = sortVoicePacksByUpdatedAt([
        ...voicePackRecords.value,
        ...nextVoicePacks,
      ])
    }

    const activeVoicePack = nextVoicePacks.find(record => record.voicePackId === life.activeVoicePackId)
      ?? nextVoicePacks[0]

    if (!activeVoicePack) {
      return life
    }

    const resolvedSpeechSettings = resolveLifeSpeechSettings(life)
    const nextSpeechSettings = resolveSpeechSettingsFromVoicePack(resolvedSpeechSettings, activeVoicePack)
    const nextLife = (!life.activeVoicePackId || life.activeVoicePackId !== activeVoicePack.voicePackId
      || resolvedSpeechSettings.voice !== nextSpeechSettings.voice
      || resolvedSpeechSettings.model !== nextSpeechSettings.model
      || resolvedSpeechSettings.rate !== nextSpeechSettings.rate)
      ? updateLifeRecord(life, {
          activeVoicePackId: activeVoicePack.voicePackId,
          speechSettings: nextSpeechSettings,
        })
      : life

    if (nextLife !== life) {
      await repos.lifeRepo.upsert(nextLife)
      setLifeRecord(nextLife)
    }

    return nextLife
  }

  function resolveLifePersonaGovernanceSignals(life: LifeRecord) {
    const sessions = resolveLifeSessions(life.lifeId)
    const regressionTrend = buildLifePersonaRegressionTrend(sessions)
    const longTermReport = buildLifePersonaLongTermReport(life, sessions)

    return {
      longTermReport,
      regressionTrend,
      sessions,
      relationshipGovernanceContext: {
        correctionPressure: longTermReport?.correctionPressure,
        driftKinds: regressionTrend?.driftKinds,
        driftSeverity: regressionTrend?.driftSeverity,
        interactionBufferMode: life.interactionGovernance?.bufferMode,
        interactionIntimacyCap: life.interactionGovernance?.intimacyCap,
        interactionRiskLevel: life.interactionGovernance?.riskLevel,
        pendingCorrection: Boolean(life.personaGovernance?.pendingCorrectionFingerprint),
        stabilityConfidence: longTermReport?.stabilityConfidence,
        suppressedProactiveTriggers: life.interactionGovernance?.suppressedProactiveTriggers,
      },
    }
  }

  function resolveLifeInterpretationResult(lifeId: string): InterpretationResult | null {
    return sortInterpretationAuditRecordsByCreatedAt(
      interpretationAuditRecords.value.filter(record => record.lifeId === lifeId),
    )[0]?.result ?? null
  }

  async function buildRuntimeInterpretationForReply(input: {
    content: string
    life: LifeRecord
    relationshipState: RelationshipStateRecord | null
    session: TemporarySessionRecord
    userMessage: TemporarySessionMessage
  }): Promise<{
    audit: InterpretationAuditRecord
    baseline: UserInteractionBaseline
    result: InterpretationResult
  }> {
    const previousBaseline = userInteractionBaselines.value.find(
      record => record.lifeId === input.life.lifeId,
    )
    ?? createDefaultUserInteractionBaseline(input.life.lifeId)
    const previousInterpretation = resolveLifeInterpretationResult(input.life.lifeId)
    const recentRelationshipEvents = relationshipEventRecords.value
      .filter(record => record.lifeId === input.life.lifeId)
      .slice(0, 4)
    const replyDelayHours = resolveReplyDelayHours(resolveLastAssistantMessage(input.session), input.userMessage)
    const nextBaseline = updateUserInteractionBaseline(previousBaseline, {
      activeHour: new Date(input.userMessage.createdAt).getHours(),
      boundaryProbe: input.content.includes('不要再') || input.content.includes('别再'),
      now: new Date(input.userMessage.createdAt),
      repairBid: input.content.includes('抱歉') || input.content.includes('对不起'),
      replyDelayHours,
      unreadThenReply: replyDelayHours != null ? replyDelayHours >= 6 : undefined,
    })
    let result = buildInterpretationResult({
      baseline: nextBaseline,
      latestText: input.content,
      lifeId: input.life.lifeId,
      recentRelationshipEventTypes: recentRelationshipEvents.map(event => event.type),
      relationshipStage: input.relationshipState?.stage ?? null,
    })

    if (previousInterpretation) {
      const hoursElapsed = replyDelayHours ?? 0
      result = applyInterpretationDecay(result, hoursElapsed)
      const contradictorySignals = resolveInterpretationCounterSignals(input.content, result)
      if (contradictorySignals.length > 0) {
        result = applyInterpretationCounterEvidence({
          contradictorySignals,
          result,
        })
      }
    }

    const audit = createInterpretationAuditRecord({
      lifeId: input.life.lifeId,
      result,
      source: 'reply',
      sourceSessionId: input.session.sessionId,
    })

    await Promise.all([
      appendInterpretationAudit(audit),
      upsertUserInteractionBaseline(nextBaseline),
    ])

    return {
      audit,
      baseline: nextBaseline,
      result,
    }
  }

  async function buildRuntimeInteractionGovernance(input: {
    interpretationResult?: InterpretationResult | null
    life: LifeRecord
    latestText: string
    relationshipState: RelationshipStateRecord | null
    source: InteractionGovernanceSource
    sourceSessionId?: null | string
  }): Promise<{
    audit: InteractionGovernanceAuditRecord
    events: InteractionGovernanceEventRecord[]
    profile: InteractionGovernanceProfile
  }> {
    const existingEvents = interactionGovernanceEventRecords.value.filter(
      record => record.lifeId === input.life.lifeId,
    )
    const previousInteractionAt = resolveLatestLifeInteractionAt(resolveLifeSessions(input.life.lifeId))
    const hoursSinceLastInteraction = previousInteractionAt
      ? Math.max(0, (Date.now() - new Date(previousInteractionAt).getTime()) / (60 * 60 * 1000))
      : null
    const { longTermReport } = resolveLifePersonaGovernanceSignals(input.life)
    const recentRelationshipEvents = relationshipEventRecords.value
      .filter(record => record.lifeId === input.life.lifeId)
      .slice(0, 6)
    const eventInput: InteractionGovernanceInput = {
      hoursSinceLastInteraction,
      interpretationHypothesisKinds: input.interpretationResult?.topHypotheses.map(hypothesis => hypothesis.kind),
      latestUserMessage: input.latestText,
      lifeId: input.life.lifeId,
      personaCorrectionPressure: longTermReport?.correctionPressure,
      relationshipRecentEventTypes: recentRelationshipEvents.map(event => event.type),
      relationshipStage: input.relationshipState?.stage ?? null,
      source: input.source,
      sourceSessionId: input.sourceSessionId ?? null,
    }
    const nextEvents = buildInteractionGovernanceEvents(eventInput)
    const profile = buildInteractionGovernanceProfile({
      events: [...existingEvents, ...nextEvents],
      lifeId: input.life.lifeId,
    })
    const audit = createInteractionGovernanceAuditRecord({
      events: nextEvents,
      lifeId: input.life.lifeId,
      profile,
      source: input.source,
      sourceSessionId: input.sourceSessionId ?? null,
    })

    await Promise.all([
      appendInteractionGovernanceEvents(nextEvents),
      appendInteractionGovernanceAudit(audit),
    ])

    return {
      audit,
      events: nextEvents,
      profile,
    }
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
    const proactiveSettings = resolveLifeProactiveSettings(life)
    const currentRelationshipState = relationshipStateRecords.value.find(
      record => record.lifeId === life.lifeId,
    ) ?? null
    const { longTermReport, regressionTrend, sessions: lifeSessions } = resolveLifePersonaGovernanceSignals(life)
    const sessionId = lifeSessions[0]?.sessionId ?? null
    const lifeMemoryEntries = memoryEntries.value.filter(entry => entry.lifeId === life.lifeId)
    const cancellableTasks = proactiveTaskRecords.value.filter(task =>
      task.lifeId === life.lifeId
      && (task.status === 'queued' || task.status === 'ready')
      && (!proactiveSettings.enabled || !proactiveSettings.allowedTriggers.includes(task.trigger)),
    )

    for (const task of cancellableTasks) {
      await upsertProactiveTaskRecord(cancelProactiveTask(task, {
        now,
        reason: proactiveSettings.enabled
          ? '主动触达设置已关闭该触发源，取消现有任务。'
          : '主动触达已关闭，取消现有待执行任务。',
      }))
    }

    const coldStartTask = maybeCreateColdStartTask({
      existingTasks: currentTasks(),
      life,
      now,
      personaLongTermReport: longTermReport,
      personaRegressionTrend: regressionTrend,
      relationshipState: currentRelationshipState,
      sessionId,
      sessions: lifeSessions,
    })

    if (coldStartTask) {
      pendingTasks.push(coldStartTask)
      await upsertProactiveTaskRecord(coldStartTask)
    }

    const digestFollowUpTask = maybeCreateDigestFollowUpTask({
      existingTasks: currentTasks(),
      life,
      now,
      personaLongTermReport: longTermReport,
      personaRegressionTrend: regressionTrend,
      relationshipState: currentRelationshipState,
      sessions: lifeSessions,
    })

    if (digestFollowUpTask) {
      pendingTasks.push(digestFollowUpTask)
      await upsertProactiveTaskRecord(digestFollowUpTask)
    }

    const memoryFollowUpTask = maybeCreateMemoryFollowUpTask({
      existingTasks: currentTasks(),
      life,
      memoryEntries: lifeMemoryEntries,
      now,
      personaLongTermReport: longTermReport,
      personaRegressionTrend: regressionTrend,
      relationshipState: currentRelationshipState,
      sessionId,
    })

    if (memoryFollowUpTask) {
      pendingTasks.push(memoryFollowUpTask)
      await upsertProactiveTaskRecord(memoryFollowUpTask)
    }

    const timelineCheckInTask = maybeCreateTimelineCheckInTask({
      existingTasks: currentTasks(),
      life,
      memoryEntries: lifeMemoryEntries,
      now,
      personaLongTermReport: longTermReport,
      personaRegressionTrend: regressionTrend,
      relationshipState: currentRelationshipState,
      sessionId,
    })

    if (timelineCheckInTask) {
      pendingTasks.push(timelineCheckInTask)
      await upsertProactiveTaskRecord(timelineCheckInTask)
    }

    const sessionReopenTask = maybeCreateSessionReopenTask({
      existingTasks: currentTasks(),
      life,
      now,
      personaLongTermReport: longTermReport,
      personaRegressionTrend: regressionTrend,
      relationshipState: currentRelationshipState,
      sessionId,
      sessions: lifeSessions,
    })

    if (sessionReopenTask) {
      pendingTasks.push(sessionReopenTask)
      await upsertProactiveTaskRecord(sessionReopenTask)
    }

    const scheduledCheckInTask = maybeCreateScheduledCheckInTask({
      existingTasks: currentTasks(),
      life,
      now,
      personaLongTermReport: longTermReport,
      personaRegressionTrend: regressionTrend,
      relationshipState: currentRelationshipState,
      sessionId,
      sessions: lifeSessions,
    })

    if (scheduledCheckInTask) {
      pendingTasks.push(scheduledCheckInTask)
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
    const {
      regressionTrend: proactiveRegressionTrend,
      relationshipGovernanceContext,
    } = resolveLifePersonaGovernanceSignals(targetLife)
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
      const proactivePersonaState = resolveNextLifePersonaState(targetLife, runningTask.reason, {
        proactiveContext: {
          source: runningTask.source,
          trigger: runningTask.trigger,
          urgency: runningTask.urgency,
        },
        regressionTrend: proactiveRegressionTrend,
        relationshipState: currentRelationshipState,
      })
      const lifeRecordForProactive = updateLifeRecord(targetLife, {
        personaState: proactivePersonaState,
      })
      const streamResult = await streamM1ArkProactiveReply({
        life: lifeRecordForProactive,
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
        {
          life: lifeRecordForProactive,
          relationshipState: currentRelationshipState,
          task: runningTask,
        },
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
        evaluateLifePersonaReplyRegression(lifeRecordForProactive, assistantReplyText),
        assistantReplyText,
      )
      const governanceResult = await buildRuntimeInteractionGovernance({
        interpretationResult: resolveLifeInterpretationResult(targetLife.lifeId),
        latestText: assistantReplyText,
        life: lifeRecordForProactive,
        relationshipState: currentRelationshipState,
        source: 'proactive',
        sourceSessionId: nextSession.sessionId,
      })
      const lifeRecordWithGovernance = updateLifeRecord(lifeRecordForProactive, {
        interactionGovernance: toLifeInteractionGovernanceSummary(governanceResult.profile),
      })
      const proactiveRelationshipEvent = inferRelationshipEventFromProactiveMessage({
        assistantReply: assistantReplyText,
        currentState: currentRelationshipState,
        governanceContext: {
          ...relationshipGovernanceContext,
          interactionBufferMode: governanceResult.profile.bufferMode,
          interactionIntimacyCap: governanceResult.profile.intimacyCap,
          interactionRiskLevel: governanceResult.profile.riskLevel,
          suppressedProactiveTriggers: governanceResult.profile.suppressedProactiveTriggers,
        },
        lifeId: lifeRecordWithGovernance.lifeId,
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
        repos.lifeRepo.upsert(lifeRecordWithGovernance),
        repos.sessionRepo.upsert(nextSessionWithPersonaRegression),
        repos.relationshipStateRepo.upsert(nextRelationshipState),
        ...(proactiveRelationshipEvent
          ? [repos.relationshipEventRepo.append(proactiveRelationshipEvent)]
          : []),
        ...proactiveRecalledEntriesWithTracking.map(entry => repos.privateMemoryRepo.upsert(entry)),
        repos.privateMemoryRepo.upsert(proactiveMemoryEntry),
      ])
      setLifeRecord(lifeRecordWithGovernance)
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

      await maybeAutoPlayAssistantMessages({
        life: lifeRecordWithGovernance,
        messages: finalizedAssistantMessages,
        relationshipState: nextRelationshipState,
        source: 'proactive',
        task: runningTask,
      })
      const proactiveAutoCorrectionResult = await maybeAutoApplyLifePersonaCorrection({
        lifeRecord: lifeRecordWithGovernance,
        sessions: resolveLifeSessions(targetLife.lifeId),
      })
      await syncDerivedProactiveTasksForLife(proactiveAutoCorrectionResult.lifeRecord)

      statusMessage.value = [
        `已为 ${targetLife.displayName} 投递一条主动消息。`,
        `人格回归 ${personaRegression.score} 分。`,
        `本轮候选召回来自 ${resolveMemoryRagSourceLabel(proactiveRagResult.retrievedSource)} 检索 + rerank，并已回写记忆与关系。`,
        proactiveAutoCorrectionResult.applied ? '已自动应用最小人格纠偏。' : '',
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

    const {
      longTermReport: dueTaskLongTermReport,
      regressionTrend: dueTaskRegressionTrend,
    } = resolveLifePersonaGovernanceSignals(targetLife)
    const decision = evaluateDueProactiveTask(dueTask, {
      allLifeTasks: proactiveTaskRecords.value.filter(record => record.lifeId === dueTask.lifeId),
      life: targetLife,
      latestInteractionAt: resolveLatestLifeInteractionAt(resolveLifeSessions(dueTask.lifeId)),
      now,
      personaLongTermReport: dueTaskLongTermReport,
      personaRegressionTrend: dueTaskRegressionTrend,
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
        nextInteractionGovernanceAuditRecords,
        nextInteractionGovernanceEventRecords,
        nextInterpretationAuditRecords,
        nextLifeRecords,
        nextProactiveTaskRecords,
        nextRecallAuditRecords,
        nextUserInteractionBaselines,
        nextWorkspaceRecords,
        nextSessionRecords,
        nextMemoryEntries,
        nextRelationshipStateRecords,
        nextRelationshipEventRecords,
        nextVoiceAssetPackageRecords,
        nextVoicePackRecords,
        nextVoiceSampleRecords,
      ] = await Promise.all([
        repos.interactionGovernanceAuditRepo.getAll(),
        repos.interactionGovernanceEventRepo.getAll(),
        repos.interpretationAuditRepo.getAll(),
        repos.lifeRepo.getAll(),
        repos.proactiveTaskRepo.getAll(),
        repos.recallAuditRepo.getAll(),
        repos.userInteractionBaselineRepo.getAll(),
        repos.workspaceRepo.getAll(),
        repos.sessionRepo.getAll(),
        repos.privateMemoryRepo.getAll(),
        repos.relationshipStateRepo.getAll(),
        repos.relationshipEventRepo.getAll(),
        repos.voiceAssetPackageRepo.getAll(),
        repos.voicePackRepo.getAll(),
        repos.voiceSampleRepo.getAll(),
      ])

      interactionGovernanceAuditRecords.value = sortInteractionGovernanceAuditRecordsByCreatedAt(
        nextInteractionGovernanceAuditRecords,
      )
      interactionGovernanceEventRecords.value = sortInteractionGovernanceEventRecordsByCreatedAt(
        nextInteractionGovernanceEventRecords,
      )
      interpretationAuditRecords.value = sortInterpretationAuditRecordsByCreatedAt(
        nextInterpretationAuditRecords,
      )
      lifeRecords.value = sortByCreatedAt(nextLifeRecords)
      proactiveTaskRecords.value = sortProactiveRecordsByUpdatedAt(nextProactiveTaskRecords)
      recallAuditRecords.value = sortRecallAuditRecordsByCreatedAt(nextRecallAuditRecords)
      userInteractionBaselines.value = nextUserInteractionBaselines
      workspaceRecords.value = sortByCreatedAt(nextWorkspaceRecords)
      sessionRecords.value = sortSessionsByUpdatedAt(nextSessionRecords)
      memoryEntries.value = sortByCreatedAt(nextMemoryEntries)
      relationshipStateRecords.value = sortByCreatedAt(nextRelationshipStateRecords)
      relationshipEventRecords.value = sortRelationshipEventsByCreatedAt(nextRelationshipEventRecords)
      voiceAssetPackageRecords.value = sortByCreatedAt(nextVoiceAssetPackageRecords)
      voicePackRecords.value = sortVoicePacksByUpdatedAt(nextVoicePackRecords)
      voiceSampleRecords.value = sortVoiceSamplesByImportedAt(nextVoiceSampleRecords)
      void memoryRagRuntime.primeEntries(nextMemoryEntries)

      for (const record of lifeRecords.value) {
        const hydratedLife = await ensureBuiltinVoicePacksForLife(record)

        if (hydratedLife !== record) {
          setLifeRecord(hydratedLife)
        }
      }
      await refreshSpeechVoiceOptions()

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
    stopAssistantSpeechPlayback()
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
    stopAssistantSpeechPlayback()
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
    const nextLife = await ensureBuiltinVoicePacksForLife(bundle.life)
    selectedLifeId.value = nextLife.lifeId
    clearRecallState()

    await startTemporarySession()
    await syncDerivedProactiveTasksForLife(nextLife)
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
    const nextLife = await ensureBuiltinVoicePacksForLife(bundle.life)
    selectedLifeId.value = nextLife.lifeId
    clearRecallState()

    await startTemporarySession()
    await syncDerivedProactiveTasksForLife(nextLife)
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
    await syncDerivedProactiveTasksForLife(nextLifeRecord)
    await runProactiveSchedulerTick()
    statusMessage.value = `已更新“${nextLifeRecord.displayName}”的人格档案。`
  }

  async function activateSelectedLifeVoicePack(voicePackId: string) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再切换语音包。')
    }

    const nextVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === voicePackId)

    if (!nextVoicePack) {
      throw new Error('未找到对应的语音包，请重新选择。')
    }

    const nextLifeRecord = updateLifeRecord(selectedLife.value, {
      activeVoicePackId: nextVoicePack.voicePackId,
      speechSettings: resolveSpeechSettingsFromVoicePack(
        resolveLifeSpeechSettings(selectedLife.value),
        nextVoicePack,
      ),
    })

    await repos.lifeRepo.upsert(nextLifeRecord)
    setLifeRecord(nextLifeRecord)
    statusMessage.value = `已将“${nextVoicePack.name}”设为“${nextLifeRecord.displayName}”的当前语音包。`
  }

  async function createSelectedLifeVoicePack(input: {
    description?: string
    language?: string
    model: string
    name: string
    previewText?: string
    rate: number
    sourceType: CreateLifeVoicePackInput['sourceType']
    voiceId: string
  }) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再添加语音包。')
    }

    const nextVoicePack = createLifeVoicePack({
      description: input.description,
      language: input.language,
      lifeId: selectedLife.value.lifeId,
      model: input.model,
      name: input.name,
      previewText: input.previewText,
      rate: input.rate,
      sortOrder: selectedLifeVoicePacks.value.length,
      sourceType: input.sourceType,
      voiceId: input.voiceId,
    })

    await repos.voicePackRepo.upsert(nextVoicePack)
    setVoicePackRecord(nextVoicePack)
    await refreshSpeechVoiceOptions()
    await activateSelectedLifeVoicePack(nextVoicePack.voicePackId)
  }

  async function createSelectedLifeSampleVoicePack(input: {
    audioData: ArrayBuffer
    description?: string
    fileName: string
    language?: string
    mimeType: string
    model: string
    name: string
    previewText?: string
    rate: number
    sizeBytes: number
    voiceId: string
  }) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再导入语音样本。')
    }

    const nextAssetPackage = createLifeVoiceAssetPackage({
      assetIds: [],
      description: input.description,
      lifeId: selectedLife.value.lifeId,
      name: `${input.name} 资产包`,
      sourceType: 'sample-import',
    })

    const nextVoicePack = createLifeVoicePack({
      assetPackageId: nextAssetPackage.assetPackageId,
      description: input.description,
      language: input.language,
      lifeId: selectedLife.value.lifeId,
      model: input.model,
      name: input.name,
      previewText: input.previewText,
      rate: input.rate,
      sample: {
        assetId: crypto.randomUUID(),
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
      },
      sortOrder: selectedLifeVoicePacks.value.length,
      sourceType: 'user-imported',
      voiceId: input.voiceId,
    })

    const nextAssetPackageRecord = {
      ...nextAssetPackage,
      assetIds: nextVoicePack.sample ? [nextVoicePack.sample.assetId] : [],
      updatedAt: nextVoicePack.updatedAt,
    }

    await Promise.all([
      repos.voiceAssetPackageRepo.upsert(nextAssetPackageRecord),
      repos.voicePackRepo.upsert(nextVoicePack),
      repos.voiceSampleRepo.upsert({
        ...(nextVoicePack.sample!),
        audioData: input.audioData,
        voicePackId: nextVoicePack.voicePackId,
      }),
    ])
    setVoiceAssetPackageRecord(nextAssetPackageRecord)
    setVoicePackRecord(nextVoicePack)
    setVoiceSampleRecord({
      ...(nextVoicePack.sample!),
      audioData: input.audioData,
      voicePackId: nextVoicePack.voicePackId,
    })
    await refreshSpeechVoiceOptions()
    await activateSelectedLifeVoicePack(nextVoicePack.voicePackId)
  }

  async function createSelectedLifeLocalAssetVoicePack(input: {
    assets: Array<{
      audioData: ArrayBuffer
      fileName: string
      mimeType: string
      sizeBytes: number
    }>
    description?: string
    language?: string
    model: string
    name: string
    previewText?: string
    rate: number
    voiceId: string
  }) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再导入本地资产包。')
    }

    if (input.assets.length === 0) {
      throw new Error('本地资产包至少需要一个音频文件。')
    }

    const importedAt = createTimestamp()
    const hostedAssets = input.assets.map(asset => ({
      assetId: crypto.randomUUID(),
      audioData: asset.audioData,
      fileName: asset.fileName,
      importedAt,
      mimeType: asset.mimeType,
      sampleId: crypto.randomUUID(),
      sizeBytes: asset.sizeBytes,
    }))

    const primaryAsset = hostedAssets[0]

    if (!primaryAsset) {
      throw new Error('本地资产包至少需要一个音频文件。')
    }

    const nextAssetPackage = createLifeVoiceAssetPackage({
      assetIds: hostedAssets.map(asset => asset.assetId),
      description: input.description,
      lifeId: selectedLife.value.lifeId,
      name: `${input.name} 资产包`,
      sourceType: 'local-package',
      updatedAt: importedAt,
    })

    const nextVoicePack = createLifeVoicePack({
      assetPackageId: nextAssetPackage.assetPackageId,
      description: input.description,
      language: input.language,
      lifeId: selectedLife.value.lifeId,
      model: input.model,
      name: input.name,
      previewText: input.previewText,
      rate: input.rate,
      sample: {
        assetId: primaryAsset.assetId,
        fileName: primaryAsset.fileName,
        importedAt: primaryAsset.importedAt,
        mimeType: primaryAsset.mimeType,
        sampleId: primaryAsset.sampleId,
        sizeBytes: primaryAsset.sizeBytes,
      },
      sortOrder: selectedLifeVoicePacks.value.length,
      sourceType: 'user-imported',
      voiceId: input.voiceId,
    })

    await Promise.all([
      repos.voiceAssetPackageRepo.upsert(nextAssetPackage),
      repos.voicePackRepo.upsert(nextVoicePack),
      ...hostedAssets.map(asset => repos.voiceSampleRepo.upsert({
        assetId: asset.assetId,
        audioData: asset.audioData,
        fileName: asset.fileName,
        importedAt: asset.importedAt,
        mimeType: asset.mimeType,
        sampleId: asset.sampleId,
        sizeBytes: asset.sizeBytes,
        voicePackId: nextVoicePack.voicePackId,
      })),
    ])

    setVoiceAssetPackageRecord(nextAssetPackage)
    setVoicePackRecord(nextVoicePack)
    for (const asset of hostedAssets) {
      setVoiceSampleRecord({
        assetId: asset.assetId,
        audioData: asset.audioData,
        fileName: asset.fileName,
        importedAt: asset.importedAt,
        mimeType: asset.mimeType,
        sampleId: asset.sampleId,
        sizeBytes: asset.sizeBytes,
        voicePackId: nextVoicePack.voicePackId,
      })
    }
    await refreshSpeechVoiceOptions()
    await activateSelectedLifeVoicePack(nextVoicePack.voicePackId)
    statusMessage.value = `已导入本地资产包“${input.name}”，共托管 ${hostedAssets.length} 个音频文件。`
  }

  async function importSelectedLifeFinishedVoicePack(input: {
    fileName: string
    rawText: string
  }) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再导入成品语音包。')
    }

    let manifestInput: unknown
    try {
      manifestInput = JSON.parse(input.rawText)
    }
    catch {
      throw new Error('成品语音包文件不是合法的 JSON。')
    }

    const manifest = parseImportedLifeVoicePackManifest(manifestInput)
    const importedAt = createTimestamp()
    const hostedAssets = manifest.assets.map(asset => ({
      assetId: asset.assetId,
      audioData: decodeBase64ToArrayBuffer(asset.base64Data),
      fileName: asset.fileName,
      importedAt,
      mimeType: asset.mimeType,
      sampleId: crypto.randomUUID(),
      sizeBytes: Math.max(0, Math.floor(asset.base64Data.length * 0.75)),
    }))
    const primaryAsset = hostedAssets[0]
    const nextAssetPackage = hostedAssets.length > 0
      ? createLifeVoiceAssetPackage({
          assetIds: hostedAssets.map(asset => asset.assetId),
          description: manifest.description,
          lifeId: selectedLife.value.lifeId,
          name: `${manifest.name} 资产包`,
          sourceType: 'imported-package',
          updatedAt: importedAt,
        })
      : null

    const nextVoicePack = createLifeVoicePack({
      assetPackageId: nextAssetPackage?.assetPackageId,
      description: manifest.description,
      language: manifest.language,
      lifeId: selectedLife.value.lifeId,
      model: manifest.model,
      name: manifest.name,
      previewText: manifest.previewText,
      primarySampleId: primaryAsset?.sampleId,
      provider: manifest.provider,
      rate: manifest.rate,
      sample: primaryAsset
        ? {
            assetId: primaryAsset.assetId,
            fileName: primaryAsset.fileName,
            importedAt: primaryAsset.importedAt,
            mimeType: primaryAsset.mimeType,
            sampleId: primaryAsset.sampleId,
            sizeBytes: primaryAsset.sizeBytes,
          }
        : undefined,
      sortOrder: selectedLifeVoicePacks.value.length,
      sourceType: 'user-imported',
      voiceId: manifest.voiceId,
    })

    await Promise.all([
      ...(nextAssetPackage ? [repos.voiceAssetPackageRepo.upsert(nextAssetPackage)] : []),
      repos.voicePackRepo.upsert(nextVoicePack),
      ...hostedAssets.map(asset => repos.voiceSampleRepo.upsert({
        assetId: asset.assetId,
        audioData: asset.audioData,
        fileName: asset.fileName,
        importedAt: asset.importedAt,
        mimeType: asset.mimeType,
        sampleId: asset.sampleId,
        sizeBytes: asset.sizeBytes,
        voicePackId: nextVoicePack.voicePackId,
      })),
    ])

    if (nextAssetPackage) {
      setVoiceAssetPackageRecord(nextAssetPackage)
    }
    setVoicePackRecord(nextVoicePack)
    for (const asset of hostedAssets) {
      setVoiceSampleRecord({
        assetId: asset.assetId,
        audioData: asset.audioData,
        fileName: asset.fileName,
        importedAt: asset.importedAt,
        mimeType: asset.mimeType,
        sampleId: asset.sampleId,
        sizeBytes: asset.sizeBytes,
        voicePackId: nextVoicePack.voicePackId,
      })
    }
    await refreshSpeechVoiceOptions()
    await activateSelectedLifeVoicePack(nextVoicePack.voicePackId)
    statusMessage.value = hostedAssets.length > 0
      ? `已导入成品语音包“${manifest.name}”，来源文件：${input.fileName}。`
      : `已导入元数据语音包“${manifest.name}”，来源文件：${input.fileName}。`
  }

  async function removeSelectedLifeVoicePack(voicePackId: string) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再管理语音包。')
    }

    const targetVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === voicePackId)

    if (!targetVoicePack) {
      throw new Error('未找到要删除的语音包。')
    }

    await repos.voicePackRepo.remove(targetVoicePack.voicePackId)

    const targetVoiceSamples = voiceSampleRecords.value.filter(sample => sample.voicePackId === targetVoicePack.voicePackId)

    if (targetVoicePack.assetPackageId) {
      await repos.voiceAssetPackageRepo.remove(targetVoicePack.assetPackageId)
      voiceAssetPackageRecords.value = voiceAssetPackageRecords.value.filter(
        record => record.assetPackageId !== targetVoicePack.assetPackageId,
      )
    }

    await Promise.all(targetVoiceSamples.map(sample => repos.voiceSampleRepo.remove(sample.sampleId)))
    voiceSampleRecords.value = voiceSampleRecords.value.filter(
      record => record.voicePackId !== targetVoicePack.voicePackId,
    )
    voicePackRecords.value = voicePackRecords.value.filter(record => record.voicePackId !== targetVoicePack.voicePackId)
    await refreshSpeechVoiceOptions()

    const nextRemainingPacks = voicePackRecords.value.filter(record => record.lifeId === selectedLife.value?.lifeId)

    if (selectedLife.value.activeVoicePackId === targetVoicePack.voicePackId) {
      const nextActiveVoicePack = nextRemainingPacks[0]

      if (nextActiveVoicePack) {
        await activateSelectedLifeVoicePack(nextActiveVoicePack.voicePackId)
      }
      else {
        const nextLife = await ensureBuiltinVoicePacksForLife(selectedLife.value)
        statusMessage.value = `已删除“${targetVoicePack.name}”，并为“${nextLife.displayName}”恢复默认语音包。`
      }
    }
    else {
      statusMessage.value = `已删除“${targetVoicePack.name}”。`
    }
  }

  async function updateSelectedLifeVoicePack(input: {
    description?: string
    name?: string
    previewText?: string
    voicePackId: string
  }) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再编辑语音包。')
    }

    const targetVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === input.voicePackId)

    if (!targetVoicePack) {
      throw new Error('未找到要编辑的语音包。')
    }

    const nextVoicePack = createLifeVoicePack({
      ...targetVoicePack,
      description: input.description ?? targetVoicePack.description,
      name: input.name ?? targetVoicePack.name,
      previewText: input.previewText ?? targetVoicePack.previewText,
      updatedAt: createTimestamp(),
    })

    await repos.voicePackRepo.upsert(nextVoicePack)

    if (targetVoicePack.assetPackageId) {
      const targetAssetPackage = selectedLifeVoiceAssetPackages.value.find(
        record => record.assetPackageId === targetVoicePack.assetPackageId,
      )

      if (targetAssetPackage) {
        const nextAssetPackage = createLifeVoiceAssetPackage({
          assetIds: targetAssetPackage.assetIds,
          assetPackageId: targetAssetPackage.assetPackageId,
          createdAt: targetAssetPackage.createdAt,
          description: input.description ?? targetAssetPackage.description,
          lifeId: targetAssetPackage.lifeId,
          name: input.name ?? targetAssetPackage.name,
          sourceType: targetAssetPackage.sourceType,
          updatedAt: nextVoicePack.updatedAt,
        })

        await repos.voiceAssetPackageRepo.upsert(nextAssetPackage)
        setVoiceAssetPackageRecord(nextAssetPackage)
      }
    }

    setVoicePackRecord(nextVoicePack)
    statusMessage.value = `已更新语音包“${nextVoicePack.name}”。`
  }

  async function moveSelectedLifeVoicePack(input: {
    direction: 'down' | 'up'
    voicePackId: string
  }) {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再调整语音包顺序。')
    }

    const packs = [...selectedLifeVoicePacks.value]
    const currentIndex = packs.findIndex(record => record.voicePackId === input.voicePackId)

    if (currentIndex < 0) {
      throw new Error('未找到要移动的语音包。')
    }

    const targetIndex = input.direction === 'up' ? currentIndex - 1 : currentIndex + 1

    if (targetIndex < 0 || targetIndex >= packs.length) {
      return
    }

    const nextPacks = [...packs]
    const [currentPack] = nextPacks.splice(currentIndex, 1)

    if (!currentPack) {
      throw new Error('未找到要移动的语音包。')
    }

    nextPacks.splice(targetIndex, 0, currentPack)

    const timestamp = createTimestamp()
    const reorderedPacks = nextPacks.map((record, index) => createLifeVoicePack({
      ...record,
      sortOrder: index,
      updatedAt: timestamp,
    }))

    await Promise.all(reorderedPacks.map(record => repos.voicePackRepo.upsert(record)))
    let nextRecords = [...voicePackRecords.value]
    for (const record of reorderedPacks) {
      nextRecords = upsertRecord(nextRecords, 'voicePackId', record)
    }
    voicePackRecords.value = sortVoicePacksByUpdatedAt(nextRecords)
    statusMessage.value = '已更新当前生命的语音包顺序。'
  }

  async function playSpeechPreview(input: {
    model: string
    previewText: string
    rate: number
    targetId: string
    voiceId: string
  }) {
    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再试听不同的声音。')
    }

    const baseSettings = resolveLifeSpeechSettings(selectedLife.value)

    await speechRuntime.play({
      lifeId: selectedLife.value.lifeId,
      messageId: input.targetId,
      settings: {
        ...baseSettings,
        enabled: true,
        model: input.model.trim() || baseSettings.model,
        rate: input.rate,
        voice: input.voiceId.trim(),
      } satisfies Partial<LifeSpeechSettings>,
      targetId: input.targetId,
      text: input.previewText.trim(),
    }, handleSpeechPlaybackStateChange)
  }

  function handleSpeechPlaybackStateChange(state: {
    errorMessage?: string
    status: M1SpeechPlaybackStatus
    targetId: null | string
  }) {
    speechPlaybackStatus.value = state.status
    speechPlaybackTargetId.value = state.targetId

    if (state.errorMessage) {
      errorMessage.value = state.errorMessage
    }
  }

  async function previewSelectedLifeVoicePack(voicePackId: string) {
    const currentVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === voicePackId)

    if (!currentVoicePack) {
      throw new Error('未找到对应的语音包，无法试听。')
    }

    await playSpeechPreview({
      model: currentVoicePack.model,
      previewText: currentVoicePack.previewText,
      rate: currentVoicePack.rate,
      targetId: `voice-pack:${currentVoicePack.voicePackId}`,
      voiceId: currentVoicePack.voiceId,
    })
  }

  async function previewSelectedLifeVoiceReference(input: {
    model: string
    previewText: string
    rate: number
    targetId: string
    voiceId: string
  }) {
    await playSpeechPreview({
      model: input.model,
      previewText: input.previewText,
      rate: input.rate,
      targetId: input.targetId,
      voiceId: input.voiceId,
    })
  }

  async function previewSelectedLifeVoiceSample(sampleId: string) {
    const targetSample = voiceSampleRecords.value.find(record => record.sampleId === sampleId)

    if (!targetSample) {
      throw new Error('未找到要试听的语音资产。')
    }

    errorMessage.value = null

    await speechRuntime.playLocalAudio({
      audioData: targetSample.audioData,
      contentType: targetSample.mimeType,
      targetId: `voice-sample:${targetSample.sampleId}`,
    }, handleSpeechPlaybackStateChange)
  }

  async function previewSelectedLifeVoiceAssetPackage(assetPackageId: string) {
    const targetDetail = selectedLifeVoiceAssetPackageDetails.value.find(
      detail => detail.assetPackage.assetPackageId === assetPackageId,
    )

    if (!targetDetail) {
      throw new Error('未找到要顺序试听的资产包。')
    }

    if (targetDetail.samples.length === 0) {
      throw new Error('当前资产包没有可试听的本地音频。')
    }

    errorMessage.value = null

    for (const sample of targetDetail.samples) {
      const result = await speechRuntime.playLocalAudio({
        audioData: sample.audioData,
        contentType: sample.mimeType,
        targetId: `voice-asset-package:${assetPackageId}:${sample.sampleId}`,
      }, handleSpeechPlaybackStateChange)

      if (result !== 'completed') {
        break
      }
    }
  }

  async function exportSelectedLifeVoicePack(voicePackId: string): Promise<{
    fileName: string
    rawText: string
  }> {
    const targetVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === voicePackId)

    if (!targetVoicePack) {
      throw new Error('未找到要导出的语音包。')
    }

    const targetSamples = sortVoiceSamplesForAssetPackage(
      selectedLifeVoiceAssetPackages.value.find(record => record.assetPackageId === targetVoicePack.assetPackageId) ?? createLifeVoiceAssetPackage({
        assetIds: [],
        description: targetVoicePack.description,
        lifeId: targetVoicePack.lifeId,
        name: targetVoicePack.name,
        sourceType: 'local-package',
      }),
      voiceSampleRecords.value.filter(record => record.voicePackId === targetVoicePack.voicePackId),
    )
    const manifest = buildImportedLifeVoicePackManifest({
      samples: targetSamples,
      voicePack: targetVoicePack,
    })
    const fileName = `${sanitizeVoicePackExportFileName(targetVoicePack.name)}.voice-pack.v${manifest.version}.json`

    statusMessage.value = manifest.assets.length > 0
      ? `已生成语音包导出文件“${fileName}”。`
      : `已生成 metadata-only 语音包导出文件“${fileName}”。`

    return {
      fileName,
      rawText: JSON.stringify(manifest, null, 2),
    }
  }

  async function updateSelectedLifeVoiceAssetPackage(input: {
    assetPackageId: string
    description?: string
    name?: string
  }) {
    const targetAssetPackage = selectedLifeVoiceAssetPackages.value.find(
      record => record.assetPackageId === input.assetPackageId,
    )

    if (!targetAssetPackage) {
      throw new Error('未找到要编辑的资产包。')
    }

    const nextAssetPackage = createLifeVoiceAssetPackage({
      assetIds: targetAssetPackage.assetIds,
      assetPackageId: targetAssetPackage.assetPackageId,
      createdAt: targetAssetPackage.createdAt,
      description: input.description ?? targetAssetPackage.description,
      lifeId: targetAssetPackage.lifeId,
      name: input.name ?? targetAssetPackage.name,
      sourceType: targetAssetPackage.sourceType,
      updatedAt: createTimestamp(),
    })

    await repos.voiceAssetPackageRepo.upsert(nextAssetPackage)
    setVoiceAssetPackageRecord(nextAssetPackage)
    statusMessage.value = `已更新资产包“${nextAssetPackage.name}”。`
  }

  async function updateSelectedLifeVoiceSample(input: {
    fileName?: string
    sampleId: string
  }) {
    const targetSample = voiceSampleRecords.value.find(record => record.sampleId === input.sampleId)

    if (!targetSample) {
      throw new Error('未找到要编辑的音频资产。')
    }

    const nextSample: M1VoiceSampleRecord = {
      ...targetSample,
      fileName: input.fileName?.trim() || targetSample.fileName,
    }
    const targetVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === targetSample.voicePackId)
    const nextUpdatedAt = createTimestamp()

    await repos.voiceSampleRepo.upsert(nextSample)
    setVoiceSampleRecord(nextSample)

    if (targetVoicePack) {
      const nextVoicePack = syncVoicePackWithSamples(
        targetVoicePack,
        voiceSampleRecords.value
          .filter(record => record.voicePackId === targetVoicePack.voicePackId)
          .map(record => record.sampleId === nextSample.sampleId ? nextSample : record),
        nextUpdatedAt,
      )
      await repos.voicePackRepo.upsert(nextVoicePack)
      setVoicePackRecord(nextVoicePack)
    }

    statusMessage.value = `已更新音频资产“${nextSample.fileName}”。`
  }

  async function setSelectedLifeVoicePackPrimarySample(input: {
    sampleId: string
    voicePackId: string
  }) {
    const targetVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === input.voicePackId)

    if (!targetVoicePack) {
      throw new Error('未找到要切换主预览资产的语音包。')
    }

    const targetSamples = voiceSampleRecords.value.filter(record => record.voicePackId === input.voicePackId)
    const targetSample = targetSamples.find(record => record.sampleId === input.sampleId)

    if (!targetSample) {
      throw new Error('未找到要设为主预览的音频资产。')
    }

    const nextVoicePack = createLifeVoicePack({
      ...targetVoicePack,
      primarySampleId: targetSample.sampleId,
      sample: toVoicePackSample(targetSample),
      updatedAt: createTimestamp(),
    })

    await repos.voicePackRepo.upsert(nextVoicePack)
    setVoicePackRecord(nextVoicePack)
    statusMessage.value = `已将“${targetSample.fileName}”设为当前语音包的主预览资产。`
  }

  async function removeSelectedLifeVoiceSample(sampleId: string) {
    const targetSample = voiceSampleRecords.value.find(record => record.sampleId === sampleId)

    if (!targetSample) {
      throw new Error('未找到要删除的音频资产。')
    }

    const targetVoicePack = selectedLifeVoicePacks.value.find(record => record.voicePackId === targetSample.voicePackId)

    if (!targetVoicePack) {
      throw new Error('未找到关联的语音包。')
    }

    const targetAssetPackage = selectedLifeVoiceAssetPackages.value.find(
      record => record.assetPackageId === targetVoicePack.assetPackageId,
    )
    const currentSamples = voiceSampleRecords.value.filter(record => record.voicePackId === targetVoicePack.voicePackId)

    if (targetAssetPackage) {
      const { nextAssetPackage, nextVoicePack } = removeVoiceSampleFromPackageState({
        assetPackage: targetAssetPackage,
        sampleId,
        samples: currentSamples,
        updatedAt: createTimestamp(),
        voicePack: targetVoicePack,
      })

      await Promise.all([
        repos.voiceSampleRepo.remove(sampleId),
        repos.voiceAssetPackageRepo.upsert(nextAssetPackage),
        repos.voicePackRepo.upsert(nextVoicePack),
      ])

      voiceSampleRecords.value = voiceSampleRecords.value.filter(record => record.sampleId !== sampleId)
      setVoiceAssetPackageRecord(nextAssetPackage)
      setVoicePackRecord(nextVoicePack)
      statusMessage.value = `已删除音频资产“${targetSample.fileName}”。`
      return
    }

    await repos.voiceSampleRepo.remove(sampleId)
    voiceSampleRecords.value = voiceSampleRecords.value.filter(record => record.sampleId !== sampleId)

    const nextVoicePack = syncVoicePackWithSamples(
      targetVoicePack,
      currentSamples.filter(record => record.sampleId !== sampleId),
      createTimestamp(),
    )
    await repos.voicePackRepo.upsert(nextVoicePack)
    setVoicePackRecord(nextVoicePack)
    statusMessage.value = `已删除音频资产“${targetSample.fileName}”。`
  }

  async function maybeAutoPlayAssistantMessages(input: {
    life: LifeRecord
    messages: TemporarySessionMessage[]
    relationshipState: RelationshipStateRecord | null
    source: 'proactive' | 'reply'
    task?: ProactiveInteractionTaskRecord | null
  }) {
    if (!speechRuntime.isConfigured()) {
      return
    }

    const speechSettings = resolveLifeSpeechSettings(input.life)
    const decision = resolveLifeSpeechAutoPlayDecision({
      autoPlayEnabled: speechSettings.enabled && speechSettings.autoPlayAssistant,
      interactionGovernance: input.life.interactionGovernance,
      interpretationSummary: input.life.interpretationSummary,
      life: input.life,
      relationshipState: input.relationshipState,
      selectedLifeActive: selectedLifeId.value === input.life.lifeId,
      source: input.source,
      task: input.task ?? null,
    })

    if (!decision.shouldAutoPlay) {
      return
    }

    const targetId = resolveAssistantPlaybackGroupId(input.messages)
    const assistantReplyText = resolveAssistantReplyText(input.messages)

    if (!targetId || !assistantReplyText) {
      return
    }

    try {
      const playbackPlan = resolveLifeSpeechPlaybackPlan({
        baseRate: speechSettings.rate,
        policy: decision.policy,
        source: input.source,
      })

      await waitMs(playbackPlan.delayMs)

      await speechRuntime.play({
        lifeId: input.life.lifeId,
        messageId: targetId,
        settings: {
          ...speechSettings,
          rate: playbackPlan.rate,
        },
        targetId,
        text: assistantReplyText,
      }, handleSpeechPlaybackStateChange)

      const speechPresenceEntry = createLifeSpeechPresenceMemoryEntry({
        lifeId: input.life.lifeId,
        plan: playbackPlan,
        policy: decision.policy,
        source: input.source,
        sourceSessionId: input.task?.sessionId ?? null,
        text: assistantReplyText,
      })

      if (speechPresenceEntry) {
        await repos.privateMemoryRepo.append(speechPresenceEntry)
        memoryEntries.value = sortByCreatedAt([...memoryEntries.value, speechPresenceEntry])
      }
    }
    catch {
      // 自动播报失败不影响文本主链，错误信息已经通过状态回写。
    }
  }

  async function playAssistantSpeech(groupId: string) {
    const currentLife = selectedLife.value
    const currentSession = activeSession.value

    if (!currentLife || !currentSession) {
      throw new TypeError('当前没有可播放语音的生命或会话。')
    }

    const assistantMessages = resolveAssistantMessageGroup(currentSession.messages, groupId)
    const assistantReplyText = resolveAssistantReplyText(assistantMessages)
    const messageId = assistantMessages.at(-1)?.messageId ?? groupId

    if (!assistantReplyText) {
      throw new TypeError('当前消息没有可播放的语音内容。')
    }

    errorMessage.value = null

    await speechRuntime.play({
      lifeId: currentLife.lifeId,
      messageId,
      settings: currentLife.speechSettings,
      targetId: groupId,
      text: assistantReplyText,
    }, handleSpeechPlaybackStateChange)
  }

  function stopAssistantSpeechPlayback() {
    speechRuntime.stop()
    speechPlaybackStatus.value = 'idle'
    speechPlaybackTargetId.value = null
  }

  async function maybeAutoApplyLifePersonaCorrection(input: {
    lifeRecord: LifeRecord
    sessions: TemporarySessionRecord[]
  }): Promise<{
    applied: boolean
    lifeRecord: LifeRecord
    plan: LifePersonaAutoCorrectionPlan
  }> {
    const trend = buildLifePersonaRegressionTrend(input.sessions)
    const plan = resolveLifePersonaAutoCorrectionPlan(input.lifeRecord, trend)

    if (!trend?.correctionHint || !plan.shouldApply) {
      if (trend?.correctionHint && plan.action === 'semi-auto') {
        const pendingLifeRecord = updateLifeRecord(input.lifeRecord, {
          personaGovernance: {
            pendingCorrectionFingerprint: plan.fingerprint ?? undefined,
            pendingCorrectionSuggestedAt: plan.appliedAt,
            pendingCorrectionSummary: plan.summary,
          },
        })

        await repos.lifeRepo.upsert(pendingLifeRecord)
        setLifeRecord(pendingLifeRecord)

        return {
          applied: false,
          lifeRecord: pendingLifeRecord,
          plan,
        }
      }

      return {
        applied: false,
        lifeRecord: input.lifeRecord,
        plan,
      }
    }

    const correctionUpdate = buildLifePersonaCorrectionUpdate(input.lifeRecord, trend.correctionHint)
    const nextLifeRecord = updateLifeRecord(input.lifeRecord, {
      ...correctionUpdate,
      personaGovernance: {
        autoCorrectionCount: plan.nextAutoCorrectionCount,
        lastAutoCorrectionAt: plan.appliedAt,
        lastAutoCorrectionFingerprint: plan.fingerprint ?? undefined,
        lastAutoCorrectionSummary: plan.summary,
        pendingCorrectionFingerprint: undefined,
        pendingCorrectionSuggestedAt: undefined,
        pendingCorrectionSummary: undefined,
      },
    })

    await repos.lifeRepo.upsert(nextLifeRecord)
    setLifeRecord(nextLifeRecord)

    return {
      applied: true,
      lifeRecord: nextLifeRecord,
      plan,
    }
  }

  async function applySelectedLifePersonaCorrection() {
    clearMessages()

    if (!selectedLife.value) {
      throw new Error('请先选择一个生命，再应用人格纠偏。')
    }

    const trend = buildLifePersonaRegressionTrend(resolveLifeSessions(selectedLife.value.lifeId))

    if (!trend?.correctionHint) {
      throw new Error('当前没有可应用的人格纠偏建议。')
    }

    const correctionUpdate = buildLifePersonaCorrectionUpdate(selectedLife.value, trend.correctionHint)
    const nextLifeRecord = updateLifeRecord(selectedLife.value, {
      ...correctionUpdate,
      personaGovernance: {
        pendingCorrectionFingerprint: undefined,
        pendingCorrectionSuggestedAt: undefined,
        pendingCorrectionSummary: undefined,
      },
    })

    await repos.lifeRepo.upsert(nextLifeRecord)
    setLifeRecord(nextLifeRecord)
    statusMessage.value = `已将“${nextLifeRecord.displayName}”的纠偏建议写入人格档案，并同步调整当前人格状态。`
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
    const interpretationResult = await buildRuntimeInterpretationForReply({
      content: userMessage.content,
      life: selectedLife.value,
      relationshipState: currentRelationshipState,
      session,
      userMessage,
    })
    const governanceResult = await buildRuntimeInteractionGovernance({
      interpretationResult: interpretationResult.result,
      latestText: userMessage.content,
      life: selectedLife.value,
      relationshipState: currentRelationshipState,
      source: 'reply',
      sourceSessionId: sessionForRequest.sessionId,
    })
    latestRecallCandidates.value = recallCandidates
    latestRecallQuery.value = recallQuery
    await appendRecallAudit({
      lifeId: selectedLife.value.lifeId,
      report: ragResult.report,
      sessionId: sessionForRequest.sessionId,
      trigger: 'reply',
    })

    const nextPersonaState = resolveNextLifePersonaState(selectedLife.value, userMessage.content, {
      regressionTrend: buildLifePersonaRegressionTrend(resolveLifeSessions(selectedLife.value.lifeId)),
      relationshipState: currentRelationshipState,
    })
    const lifeRecordForReply = updateLifeRecord(selectedLife.value, {
      interactionGovernance: toLifeInteractionGovernanceSummary(governanceResult.profile),
      interpretationSummary: toLifeInterpretationSummary(interpretationResult.result),
      personaState: nextPersonaState,
    })

    await Promise.all([
      repos.lifeRepo.upsert(lifeRecordForReply),
      repos.sessionRepo.upsert(sessionForRequest),
    ])
    setLifeRecord(lifeRecordForReply)
    setSessionRecord(sessionForRequest)
    activeSessionId.value = sessionForRequest.sessionId

    isRequestingReply.value = true
    lastAssistantStreamResult.value = null
    let streamingAssistantMessage: TemporarySessionMessage | null = null
    let streamingSession = sessionForRequest
    statusMessage.value = `正在请求 ${selectedLife.value.displayName} 的模型回复。`

    try {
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
        {
          life: lifeRecordForReply,
          relationshipState: currentRelationshipState,
        },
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
        governanceContext: resolveLifePersonaGovernanceSignals(lifeRecordForReply).relationshipGovernanceContext,
        interpretationContext: {
          topHypothesisKinds: interpretationResult.result.topHypotheses.map(hypothesis => hypothesis.kind),
          uncertaintyLevel: interpretationResult.result.uncertaintyLevel,
        },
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
      await maybeAutoPlayAssistantMessages({
        life: lifeRecordForReply,
        messages: finalizedAssistantMessages,
        relationshipState: nextRelationshipState,
        source: 'reply',
      })
      const autoCorrectionResult = await maybeAutoApplyLifePersonaCorrection({
        lifeRecord: lifeRecordForReply,
        sessions: resolveLifeSessions(lifeRecordForReply.lifeId),
      })
      await syncDerivedProactiveTasksForLife(autoCorrectionResult.lifeRecord)
      statusMessage.value = [
        `已完成与“${lifeRecordForReply.displayName}”的一轮对话。`,
        `人格回归 ${personaRegression.score} 分。`,
        `当前诠释：${interpretationResult.result.summary}`,
        `当前治理：${governanceResult.profile.summary}`,
        `回写 ${recalledEntriesWithTracking.length} 条召回记忆，`,
        `新增 ${refinedMemoryResult.createdEntries.length} 条提炼记忆，`,
        `合并 ${refinedMemoryResult.mergedEntries.length} 条已有记忆。`,
        `跳过 ${refinedMemoryResult.skippedDraftCount} 条低增量草稿。`,
        `本轮候选召回来自 ${resolveMemoryRagSourceLabel(ragResult.retrievedSource)} 检索 + rerank。`,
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
    activateSelectedLifeVoicePack,
    activeSession,
    activeSessionId,
    addPrivateMemory,
    applySelectedLifePersonaCorrection,
    availableSpeechVoiceOptions,
    importSelectedLifeFinishedVoicePack,
    createSelectedLifeSampleVoicePack,
    createSelectedLifeLocalAssetVoicePack,
    createSelectedLifeVoicePack,
    createManualLife,
    deleteTemporarySession,
    errorMessage,
    exportSelectedLifeVoicePack,
    hydrate,
    importAiriBaseProfile,
    isHydrating,
    isRequestingReply,
    isRefreshingSpeechVoiceOptions,
    isSpeechPlaybackAvailable,
    interactionGovernanceAuditRecords,
    interactionGovernanceEventRecords,
    interpretationAuditRecords,
    lastAssistantStreamResult,
    lifeRecords,
    latestRecallCandidates,
    latestRecallQuery,
    latestRecallReport,
    memoryEntries,
    proactiveSchedulerLastTickAt,
    playAssistantSpeech,
    previewSelectedLifeVoicePack,
    previewSelectedLifeVoiceReference,
    previewSelectedLifeVoiceAssetPackage,
    previewSelectedLifeVoiceSample,
    proactiveTaskRecords,
    refreshSpeechVoiceOptions,
    recentRecallReports,
    removeSelectedLifeVoicePack,
    selectedLife,
    selectedLifeActiveVoicePack,
    selectedLifeId,
    selectedLifeMemoryEntries,
    selectedLifeMemoryProfile,
    selectedLifeMemoryTimeline,
    selectedLifeInteractionGovernanceAudits,
    selectedLifeInteractionGovernanceEvents,
    selectedLifeInteractionGovernanceLongTermReport,
    selectedLifeInterpretationAudits,
    selectedLifeLatestPersonaRegression,
    selectedLifePersonaLongTermReport,
    selectedLifePersonaRegressionTrend,
    selectedLifeProactiveTasks,
    selectedLifeRelationshipEvents,
    selectedLifeRelationshipState,
    selectedLifeSessions,
    selectedLifeUserInteractionBaseline,
    selectedLifeVoiceAssetPackages,
    selectedLifeVoiceAssetPackageDetails,
    selectedLifeVoicePacks,
    selectedWorkspace,
    selectLife,
    selectSession,
    sendTemporaryMessage,
    sessionRecords,
    setActionError,
    speechVoiceOptionError,
    speechVoiceDiscoveryCapability,
    speechPlaybackStatus,
    speechPlaybackTargetId,
    startTemporarySession,
    statusMessage,
    setSelectedLifeVoicePackPrimarySample,
    stopAssistantSpeechPlayback,
    moveSelectedLifeVoicePack,
    removeSelectedLifeVoiceSample,
    updateSelectedLifeVoiceAssetPackage,
    updateSelectedLifeVoiceSample,
    updateSelectedLifeVoicePack,
    updateSelectedLifeProfile,
    userInteractionBaselines,
    workspaceRecords,
  }
})
