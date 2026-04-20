import type {
  LifeRepo,
  ProactiveInteractionTaskRepo,
  TemporarySessionRepo,
  WorkspaceRepo,
} from '@digital-life-capsule/life-core'
import type {
  InteractionGovernanceAuditRecord,
  InteractionGovernanceEventRecord,
} from '@digital-life-capsule/life-interaction-governance'
import type {
  InterpretationAuditRecord,
  UserInteractionBaseline,
} from '@digital-life-capsule/life-interpretation'
import type {
  PrivateMemoryRepo,
} from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRepo,
  RelationshipStateRepo,
} from '@digital-life-capsule/life-relationship'
import type {
  LifeVoiceAssetPackage,
  LifeVoicePack,
  LifeVoicePackSample,
  SpeechProviderKind,
  SpeechVoicePackSourceType,
  VoiceAssetPackageSourceType,
} from '@digital-life-capsule/life-speech'
import type { M1MemoryRecallAuditRecord } from './m1-recall-audit'
import type { M1SpeechCacheRecord, M1SpeechCacheRepo } from './m1-speech-runtime'

import {
  parseLifeRecord,
  parseProactiveInteractionTaskRecord,
  parseTemporarySessionRecord,
  parseWorkspaceRecord,
} from '@digital-life-capsule/life-core'
import {
  parseInteractionGovernanceAuditRecord,
  parseInteractionGovernanceEventRecord,
} from '@digital-life-capsule/life-interaction-governance'
import {
  parseInterpretationAuditRecord,
  parseUserInteractionBaseline,
} from '@digital-life-capsule/life-interpretation'
import {
  parsePrivateMemoryEntry,
} from '@digital-life-capsule/life-memory'
import {
  parseRelationshipEventRecord,
  parseRelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'
import {
  speechAudioFormatValues,
  speechProviderKindValues,
  speechVoicePackSourceTypeValues,
  voiceAssetPackageSourceTypeValues,
} from '@digital-life-capsule/life-speech'
import localforage from 'localforage'
import { parseM1MemoryRecallAuditRecord } from './m1-recall-audit'

type LocalForageInstance = ReturnType<typeof localforage.createInstance>

const appStorageName = 'digital-life-capsule'

const lifeRecordStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'life-records',
})

const workspaceRecordStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'workspace-records',
})

const temporarySessionStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'temporary-session-records',
})

const privateMemoryStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'private-memory-records',
})

const relationshipStateStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'relationship-state-records',
})

const relationshipEventStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'relationship-event-records',
})

const proactiveInteractionTaskStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'proactive-interaction-task-records',
})

const interactionGovernanceEventStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'interaction-governance-event-records',
})

const interactionGovernanceAuditStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'interaction-governance-audit-records',
})

const interpretationAuditStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'interpretation-audit-records',
})

const userInteractionBaselineStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'user-interaction-baseline-records',
})

const recallAuditStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'memory-recall-audit-records',
})

const speechCacheStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'speech-cache-records',
})

const voicePackStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'voice-pack-records',
})

const voiceSampleStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'voice-sample-records',
})

const voiceAssetPackageStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'voice-asset-package-records',
})

/**
 * 召回审计仓储接口。
 *
 * Use when:
 * - 需要把正式 RAG / rerank 的结果稳定写入本地审计层
 * - 需要在刷新后继续恢复最近召回日志
 *
 * Returns:
 * - 召回审计记录仓储接口
 */
export interface M1MemoryRecallAuditRepo {
  append: (record: M1MemoryRecallAuditRecord) => Promise<void>
  getAll: () => Promise<M1MemoryRecallAuditRecord[]>
  listByLifeId: (lifeId: string) => Promise<M1MemoryRecallAuditRecord[]>
}

export interface M1InteractionGovernanceEventRepo {
  append: (record: InteractionGovernanceEventRecord) => Promise<void>
  getAll: () => Promise<InteractionGovernanceEventRecord[]>
  listByLifeId: (lifeId: string) => Promise<InteractionGovernanceEventRecord[]>
}

export interface M1InteractionGovernanceAuditRepo {
  append: (record: InteractionGovernanceAuditRecord) => Promise<void>
  getAll: () => Promise<InteractionGovernanceAuditRecord[]>
  listByLifeId: (lifeId: string) => Promise<InteractionGovernanceAuditRecord[]>
}

export interface M1InterpretationAuditRepo {
  append: (record: InterpretationAuditRecord) => Promise<void>
  getAll: () => Promise<InterpretationAuditRecord[]>
  listByLifeId: (lifeId: string) => Promise<InterpretationAuditRecord[]>
}

export interface M1UserInteractionBaselineRepo {
  getAll: () => Promise<UserInteractionBaseline[]>
  getByLifeId: (lifeId: string) => Promise<UserInteractionBaseline | null>
  upsert: (record: UserInteractionBaseline) => Promise<void>
}

export interface M1VoicePackRepo {
  getAll: () => Promise<LifeVoicePack[]>
  getById: (voicePackId: string) => Promise<LifeVoicePack | null>
  listByLifeId: (lifeId: string) => Promise<LifeVoicePack[]>
  remove: (voicePackId: string) => Promise<void>
  upsert: (record: LifeVoicePack) => Promise<void>
}

export interface M1VoiceAssetPackageRepo {
  getAll: () => Promise<LifeVoiceAssetPackage[]>
  getById: (assetPackageId: string) => Promise<LifeVoiceAssetPackage | null>
  listByLifeId: (lifeId: string) => Promise<LifeVoiceAssetPackage[]>
  remove: (assetPackageId: string) => Promise<void>
  upsert: (record: LifeVoiceAssetPackage) => Promise<void>
}

export interface M1VoiceSampleRecord extends LifeVoicePackSample {
  audioData: ArrayBuffer
  voicePackId: string
}

export interface M1VoiceSampleRepo {
  getAll: () => Promise<M1VoiceSampleRecord[]>
  getById: (sampleId: string) => Promise<M1VoiceSampleRecord | null>
  listByVoicePackId: (voicePackId: string) => Promise<M1VoiceSampleRecord[]>
  remove: (sampleId: string) => Promise<void>
  upsert: (record: M1VoiceSampleRecord) => Promise<void>
}

function readRequiredStringField(
  input: Record<string, unknown>,
  fieldName: string,
): string {
  const value = input[fieldName]

  if (typeof value !== 'string') {
    throw new TypeError(`语音缓存字段 ${fieldName} 无效。`)
  }

  const trimmedValue = value.trim()

  if (!trimmedValue) {
    throw new TypeError(`语音缓存字段 ${fieldName} 无效。`)
  }

  return trimmedValue
}

function parseSpeechAudioFormat(input: unknown): M1SpeechCacheRecord['format'] {
  if (typeof input !== 'string' || !speechAudioFormatValues.includes(input as M1SpeechCacheRecord['format'])) {
    throw new TypeError('语音缓存字段 format 无效。')
  }

  return input as M1SpeechCacheRecord['format']
}

function parseSpeechProviderKind(input: unknown): SpeechProviderKind {
  if (typeof input !== 'string' || !speechProviderKindValues.includes(input as SpeechProviderKind)) {
    throw new TypeError('Voice pack field provider is invalid.')
  }

  return input as SpeechProviderKind
}

function parseSpeechVoicePackSourceType(input: unknown): SpeechVoicePackSourceType {
  if (typeof input !== 'string' || !speechVoicePackSourceTypeValues.includes(input as SpeechVoicePackSourceType)) {
    throw new TypeError('Voice pack field sourceType is invalid.')
  }

  return input as SpeechVoicePackSourceType
}

function parseVoiceAssetPackageSourceType(input: unknown): VoiceAssetPackageSourceType {
  if (typeof input !== 'string' || !voiceAssetPackageSourceTypeValues.includes(input as VoiceAssetPackageSourceType)) {
    throw new TypeError('Voice asset package field sourceType is invalid.')
  }

  return input as VoiceAssetPackageSourceType
}

function parseM1SpeechCacheRecord(input: unknown): M1SpeechCacheRecord {
  if (!input || typeof input !== 'object') {
    throw new TypeError('语音缓存记录无效。')
  }

  const record = input as Record<string, unknown>
  const audioData = record.audioData

  if (!(audioData instanceof ArrayBuffer)) {
    throw new TypeError('语音缓存字段 audioData 无效。')
  }

  return {
    audioData,
    cacheKey: readRequiredStringField(record, 'cacheKey'),
    contentType: readRequiredStringField(record, 'contentType'),
    createdAt: readRequiredStringField(record, 'createdAt'),
    format: parseSpeechAudioFormat(record.format),
    lifeId: readRequiredStringField(record, 'lifeId'),
    messageId: readRequiredStringField(record, 'messageId'),
    model: typeof record.model === 'string' ? record.model.trim() : '',
    provider: typeof record.provider === 'string' && speechProviderKindValues.includes(record.provider as SpeechProviderKind)
      ? parseSpeechProviderKind(record.provider)
      : 'openai-compatible',
    rate: typeof record.rate === 'number' && Number.isFinite(record.rate)
      ? record.rate
      : 1,
    textHash: readRequiredStringField(record, 'textHash'),
    voice: readRequiredStringField(record, 'voice'),
  }
}

function parseLifeVoicePack(input: unknown): LifeVoicePack {
  if (!input || typeof input !== 'object') {
    throw new TypeError('Voice pack record is invalid.')
  }

  const record = input as Record<string, unknown>
  const rate = record.rate

  if (typeof rate !== 'number' || !Number.isFinite(rate)) {
    throw new TypeError('Voice pack field rate is invalid.')
  }

  const sampleInput = record.sample
  const sample = sampleInput && typeof sampleInput === 'object'
    ? parseLifeVoicePackSample(sampleInput)
    : undefined

  return {
    assetPackageId: typeof record.assetPackageId === 'string' ? record.assetPackageId.trim() : '',
    createdAt: readRequiredStringField(record, 'createdAt'),
    description: readRequiredStringField(record, 'description'),
    language: readRequiredStringField(record, 'language'),
    lifeId: readRequiredStringField(record, 'lifeId'),
    model: typeof record.model === 'string' ? record.model.trim() : '',
    name: readRequiredStringField(record, 'name'),
    primarySampleId: typeof record.primarySampleId === 'string' ? record.primarySampleId.trim() : '',
    previewText: readRequiredStringField(record, 'previewText'),
    provider: parseSpeechProviderKind(record.provider),
    rate,
    sample,
    sortOrder: typeof record.sortOrder === 'number' && Number.isFinite(record.sortOrder)
      ? Math.max(0, Math.trunc(record.sortOrder))
      : 0,
    sourceType: parseSpeechVoicePackSourceType(record.sourceType),
    updatedAt: readRequiredStringField(record, 'updatedAt'),
    voiceId: readRequiredStringField(record, 'voiceId'),
    voicePackId: readRequiredStringField(record, 'voicePackId'),
  }
}

function parseLifeVoicePackSample(input: unknown): LifeVoicePackSample {
  if (!input || typeof input !== 'object') {
    throw new TypeError('Voice pack sample is invalid.')
  }

  const sample = input as Record<string, unknown>
  const sizeBytes = sample.sizeBytes

  if (typeof sizeBytes !== 'number' || !Number.isFinite(sizeBytes) || sizeBytes < 0) {
    throw new TypeError('Voice pack sample field sizeBytes is invalid.')
  }

  return {
    assetId: readRequiredStringField(sample, 'assetId'),
    fileName: readRequiredStringField(sample, 'fileName'),
    importedAt: readRequiredStringField(sample, 'importedAt'),
    mimeType: readRequiredStringField(sample, 'mimeType'),
    sampleId: readRequiredStringField(sample, 'sampleId'),
    sizeBytes,
  }
}

function parseLifeVoiceAssetPackage(input: unknown): LifeVoiceAssetPackage {
  if (!input || typeof input !== 'object') {
    throw new TypeError('Voice asset package record is invalid.')
  }

  const record = input as Record<string, unknown>
  const assetIds = Array.isArray(record.assetIds)
    ? record.assetIds.filter((assetId): assetId is string => typeof assetId === 'string' && assetId.trim().length > 0)
    : []

  return {
    assetIds,
    assetPackageId: readRequiredStringField(record, 'assetPackageId'),
    createdAt: readRequiredStringField(record, 'createdAt'),
    description: readRequiredStringField(record, 'description'),
    lifeId: readRequiredStringField(record, 'lifeId'),
    name: readRequiredStringField(record, 'name'),
    sourceType: parseVoiceAssetPackageSourceType(record.sourceType),
    updatedAt: readRequiredStringField(record, 'updatedAt'),
  }
}

function parseM1VoiceSampleRecord(input: unknown): M1VoiceSampleRecord {
  if (!input || typeof input !== 'object') {
    throw new TypeError('Voice sample record is invalid.')
  }

  const record = input as Record<string, unknown>
  const audioData = record.audioData

  if (!(audioData instanceof ArrayBuffer)) {
    throw new TypeError('Voice sample field audioData is invalid.')
  }

  return {
    ...parseLifeVoicePackSample(record),
    audioData,
    voicePackId: readRequiredStringField(record, 'voicePackId'),
  }
}

/**
 * 从 localforage 实例中读取并校验全部记录。
 *
 * 使用场景：
 * - 页面初始化时恢复本地持久化记录
 * - 在仓储边界统一完成运行时校验
 *
 * 约束：
 * - 所有存储值都需要通过对应 parser 校验
 *
 * 返回：
 * - 通过校验的记录数组
 */
async function collectValidatedRecords<T>(
  storage: LocalForageInstance,
  parser: (input: unknown) => T,
): Promise<T[]> {
  const records: T[] = []

  await storage.iterate<unknown, void>((value: unknown) => {
    records.push(parser(value))
  })

  return records
}

/**
 * M1 本地仓储集合。
 *
 * 使用场景：
 * - 为单生命工作台提供最小可运行的本地持久化能力
 *
 * 返回：
 * - 已按领域对象拆分的仓储接口
 */
export interface M1LocalRepos {
  interactionGovernanceAuditRepo: M1InteractionGovernanceAuditRepo
  interactionGovernanceEventRepo: M1InteractionGovernanceEventRepo
  interpretationAuditRepo: M1InterpretationAuditRepo
  lifeRepo: LifeRepo
  proactiveTaskRepo: ProactiveInteractionTaskRepo
  recallAuditRepo: M1MemoryRecallAuditRepo
  userInteractionBaselineRepo: M1UserInteractionBaselineRepo
  workspaceRepo: WorkspaceRepo
  sessionRepo: TemporarySessionRepo
  privateMemoryRepo: PrivateMemoryRepo
  relationshipStateRepo: RelationshipStateRepo
  relationshipEventRepo: RelationshipEventRepo
  speechCacheRepo: M1SpeechCacheRepo
  voiceAssetPackageRepo: M1VoiceAssetPackageRepo
  voicePackRepo: M1VoicePackRepo
  voiceSampleRepo: M1VoiceSampleRepo
}

/**
 * 创建 M1 阶段使用的 localforage 仓储实现。
 *
 * 使用场景：
 * - 在 `life-web` 中快速落地单生命闭环
 * - 保持页面层与具体存储实现解耦
 *
 * 返回：
 * - `M1LocalRepos`
 */
export function createM1LocalRepos(): M1LocalRepos {
  return {
    interactionGovernanceAuditRepo: {
      async append(record) {
        await interactionGovernanceAuditStorage.setItem(record.auditId, record)
      },
      async getAll() {
        return collectValidatedRecords(interactionGovernanceAuditStorage, parseInteractionGovernanceAuditRecord)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(
          interactionGovernanceAuditStorage,
          parseInteractionGovernanceAuditRecord,
        )
        return records.filter(record => record.lifeId === lifeId)
      },
    },
    interactionGovernanceEventRepo: {
      async append(record) {
        await interactionGovernanceEventStorage.setItem(record.eventId, record)
      },
      async getAll() {
        return collectValidatedRecords(interactionGovernanceEventStorage, parseInteractionGovernanceEventRecord)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(
          interactionGovernanceEventStorage,
          parseInteractionGovernanceEventRecord,
        )
        return records.filter(record => record.lifeId === lifeId)
      },
    },
    interpretationAuditRepo: {
      async append(record) {
        await interpretationAuditStorage.setItem(record.auditId, record)
      },
      async getAll() {
        return collectValidatedRecords(interpretationAuditStorage, parseInterpretationAuditRecord)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(interpretationAuditStorage, parseInterpretationAuditRecord)
        return records.filter(record => record.lifeId === lifeId)
      },
    },
    lifeRepo: {
      async getAll() {
        return collectValidatedRecords(lifeRecordStorage, parseLifeRecord)
      },
      async getById(lifeId) {
        const record = await lifeRecordStorage.getItem<unknown>(lifeId)
        return record ? parseLifeRecord(record) : null
      },
      async upsert(record) {
        await lifeRecordStorage.setItem(record.lifeId, record)
      },
    },
    proactiveTaskRepo: {
      async getAll() {
        return collectValidatedRecords(
          proactiveInteractionTaskStorage,
          parseProactiveInteractionTaskRecord,
        )
      },
      async getById(taskId) {
        const record = await proactiveInteractionTaskStorage.getItem<unknown>(taskId)
        return record ? parseProactiveInteractionTaskRecord(record) : null
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(
          proactiveInteractionTaskStorage,
          parseProactiveInteractionTaskRecord,
        )
        return records.filter(record => record.lifeId === lifeId)
      },
      async remove(taskId) {
        await proactiveInteractionTaskStorage.removeItem(taskId)
      },
      async upsert(record) {
        await proactiveInteractionTaskStorage.setItem(record.taskId, record)
      },
    },
    recallAuditRepo: {
      async append(record) {
        await recallAuditStorage.setItem(record.auditId, record)
      },
      async getAll() {
        return collectValidatedRecords(recallAuditStorage, parseM1MemoryRecallAuditRecord)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(recallAuditStorage, parseM1MemoryRecallAuditRecord)
        return records.filter(record => record.lifeId === lifeId)
      },
    },
    userInteractionBaselineRepo: {
      async getAll() {
        return collectValidatedRecords(userInteractionBaselineStorage, parseUserInteractionBaseline)
      },
      async getByLifeId(lifeId) {
        const records = await collectValidatedRecords(userInteractionBaselineStorage, parseUserInteractionBaseline)
        return records.find(record => record.lifeId === lifeId) ?? null
      },
      async upsert(record) {
        await userInteractionBaselineStorage.setItem(record.lifeId, record)
      },
    },
    workspaceRepo: {
      async getAll() {
        return collectValidatedRecords(workspaceRecordStorage, parseWorkspaceRecord)
      },
      async getById(workspaceId) {
        const record = await workspaceRecordStorage.getItem<unknown>(workspaceId)
        return record ? parseWorkspaceRecord(record) : null
      },
      async getByLifeId(lifeId) {
        const records = await collectValidatedRecords(workspaceRecordStorage, parseWorkspaceRecord)
        return records.find(record => record.lifeId === lifeId) ?? null
      },
      async upsert(record) {
        await workspaceRecordStorage.setItem(record.workspaceId, record)
      },
    },
    sessionRepo: {
      async getAll() {
        return collectValidatedRecords(temporarySessionStorage, parseTemporarySessionRecord)
      },
      async getById(sessionId) {
        const record = await temporarySessionStorage.getItem<unknown>(sessionId)
        return record ? parseTemporarySessionRecord(record) : null
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(temporarySessionStorage, parseTemporarySessionRecord)
        return records.filter(record => record.lifeId === lifeId)
      },
      async remove(sessionId) {
        await temporarySessionStorage.removeItem(sessionId)
      },
      async upsert(record) {
        await temporarySessionStorage.setItem(record.sessionId, record)
      },
    },
    speechCacheRepo: {
      async getByKey(cacheKey) {
        const record = await speechCacheStorage.getItem<unknown>(cacheKey)
        return record ? parseM1SpeechCacheRecord(record) : null
      },
      async upsert(record) {
        await speechCacheStorage.setItem(record.cacheKey, record)
      },
    },
    voiceAssetPackageRepo: {
      async getAll() {
        return collectValidatedRecords(voiceAssetPackageStorage, parseLifeVoiceAssetPackage)
      },
      async getById(assetPackageId) {
        const record = await voiceAssetPackageStorage.getItem<unknown>(assetPackageId)
        return record ? parseLifeVoiceAssetPackage(record) : null
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(voiceAssetPackageStorage, parseLifeVoiceAssetPackage)
        return records.filter(record => record.lifeId === lifeId)
      },
      async remove(assetPackageId) {
        await voiceAssetPackageStorage.removeItem(assetPackageId)
      },
      async upsert(record) {
        await voiceAssetPackageStorage.setItem(record.assetPackageId, record)
      },
    },
    voicePackRepo: {
      async getAll() {
        return collectValidatedRecords(voicePackStorage, parseLifeVoicePack)
      },
      async getById(voicePackId) {
        const record = await voicePackStorage.getItem<unknown>(voicePackId)
        return record ? parseLifeVoicePack(record) : null
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(voicePackStorage, parseLifeVoicePack)
        return records.filter(record => record.lifeId === lifeId)
      },
      async remove(voicePackId) {
        await voicePackStorage.removeItem(voicePackId)
      },
      async upsert(record) {
        await voicePackStorage.setItem(record.voicePackId, record)
      },
    },
    voiceSampleRepo: {
      async getAll() {
        return collectValidatedRecords(voiceSampleStorage, parseM1VoiceSampleRecord)
      },
      async getById(sampleId) {
        const record = await voiceSampleStorage.getItem<unknown>(sampleId)
        return record ? parseM1VoiceSampleRecord(record) : null
      },
      async listByVoicePackId(voicePackId) {
        const records = await collectValidatedRecords(voiceSampleStorage, parseM1VoiceSampleRecord)
        return records.filter(record => record.voicePackId === voicePackId)
      },
      async remove(sampleId) {
        await voiceSampleStorage.removeItem(sampleId)
      },
      async upsert(record) {
        await voiceSampleStorage.setItem(record.sampleId, record)
      },
    },
    privateMemoryRepo: {
      async getAll() {
        return collectValidatedRecords(privateMemoryStorage, parsePrivateMemoryEntry)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(privateMemoryStorage, parsePrivateMemoryEntry)
        return records.filter(record => record.lifeId === lifeId)
      },
      async append(entry) {
        await privateMemoryStorage.setItem(entry.entryId, entry)
      },
      async upsert(entry) {
        await privateMemoryStorage.setItem(entry.entryId, entry)
      },
    },
    relationshipStateRepo: {
      async getAll() {
        return collectValidatedRecords(relationshipStateStorage, parseRelationshipStateRecord)
      },
      async getByLifeId(lifeId) {
        const records = await collectValidatedRecords(relationshipStateStorage, parseRelationshipStateRecord)
        return records.find(record => record.lifeId === lifeId) ?? null
      },
      async upsert(record) {
        await relationshipStateStorage.setItem(record.relationshipStateId, record)
      },
    },
    relationshipEventRepo: {
      async append(record) {
        await relationshipEventStorage.setItem(record.eventId, record)
      },
      async getAll() {
        return collectValidatedRecords(relationshipEventStorage, parseRelationshipEventRecord)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(relationshipEventStorage, parseRelationshipEventRecord)
        return records.filter(record => record.lifeId === lifeId)
      },
    },
  }
}
