import type {
  AdminAccountRepository,
  AdminLifeWorkspace,
  AdminLifeWorkspaceSummary,
  AdminSessionRepository,
  AdminWorkbenchResponse,
  AuditLogRepository,
  ChannelIdentityRepository,
  ConversationSessionRepository,
  LifeCapabilityConfigRepository,
  LifeConfigDraftRepository,
  LifeDirectoryEntry,
  LifeDirectoryRepository,
  LifeReleaseRepository,
  LifeUserRelationRepository,
  PlatformConfigProfileRepository,
  PreviewScenarioRepository,
  PrivateLifeMemoryRepository,
  ProviderSecretProfileRepository,
  SessionReplyGenerator,
  SharedLifeMemoryRepository,
} from '@digital-life-capsule/life-customer-contracts'
import type {
  AdminAccount,
  AdminSession,
  AuditLog,
  ConversationSession,
  LifeCapabilityConfig,
  LifeConfigDraft,
  LifeReleaseBundle,
  LifeReleaseRecord,
  LifeRollbackRecord,
  LifeUserRelation,
  PlatformConfigProfile,
  PreviewScenario,
  PrivateLifeMemory,
  ProviderSecretProfile,
  SharedLifeMemory,
  User,
} from '@digital-life-capsule/life-customer-domain'

import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import {
  createAdminAccount,
  createConversationSession,
  createLifeCapabilityConfig,
  createLifeConfigDraft,
  createLifeUserRelation,
  createPlatformConfigProfile,
  createPrivateLifeMemory,
  createProviderSecretProfile,
  createSharedLifeMemory,
  createUser,
} from '@digital-life-capsule/life-customer-domain'
import {
  createDefaultVoicePacksForLife,
  createLifeVoiceAssetPackage,
  createLifeVoicePack,
  resolveSpeechSettingsFromVoicePack,
} from '@digital-life-capsule/life-speech'

import {
  createPasswordMaterial,
  decryptSecretConfig,
  encryptSecretConfig,
  maskSecretConfig,
} from './security.js'

export interface LifeHubPersistence {
  adminAccountRepository: AdminAccountRepository
  adminLifeWorkspaceStore: {
    createDraft: (workspace: AdminLifeWorkspaceDraftInput) => Promise<AdminLifeWorkspace>
    getByLifeId: (lifeId: string) => Promise<AdminLifeWorkspace | null>
    getWorkbench: () => Promise<AdminWorkbenchResponse>
    listAll: () => Promise<AdminLifeWorkspaceSummary[]>
    listPendingPublishes: () => Promise<AdminLifeWorkspaceSummary[]>
    publish: (lifeId: string) => Promise<AdminLifeWorkspace>
    update: (workspace: AdminLifeWorkspace) => Promise<AdminLifeWorkspace>
  }
  adminSessionRepository: AdminSessionRepository
  auditLogRepository: AuditLogRepository
  channelIdentityRepository: ChannelIdentityRepository
  conversationSessionRepository: ConversationSessionRepository
  lifeCapabilityConfigRepository: LifeCapabilityConfigRepository
  lifeConfigDraftRepository: LifeConfigDraftRepository
  lifeDirectoryRepository: LifeDirectoryRepository
  lifeReleaseRepository: LifeReleaseRepository
  lifeUserRelationRepository: LifeUserRelationRepository
  platformConfigProfileRepository: PlatformConfigProfileRepository
  previewScenarioRepository: PreviewScenarioRepository
  privateLifeMemoryRepository: PrivateLifeMemoryRepository
  providerSecretProfileRepository: ProviderSecretProfileRepository
  sharedLifeMemoryRepository: SharedLifeMemoryRepository
}

interface SqlitePersistenceOptions {
  databaseFilePath: string
  defaultAdminPassword: string
  defaultAdminUsername: string
  secretKey: string
}

interface LifeHubSeedData {
  adminAccounts: AdminAccount[]
  adminLives: AdminLifeWorkspace[]
  auditLogs: AuditLog[]
  configs: LifeCapabilityConfig[]
  lifeConfigDrafts: LifeConfigDraft[]
  lives: LifeDirectoryEntry[]
  platformConfigProfiles: PlatformConfigProfile[]
  privateMemories: PrivateLifeMemory[]
  providerSecretProfiles: ProviderSecretProfile[]
  relations: LifeUserRelation[]
  releaseBundles: LifeReleaseBundle[]
  releaseRecords: LifeReleaseRecord[]
  rollbackRecords: LifeRollbackRecord[]
  sessions: ConversationSession[]
  sharedMemories: SharedLifeMemory[]
  users: User[]
}

type AdminLifeWorkspaceDraftInput =
  Omit<AdminLifeWorkspace, 'identity' | 'interactionGovernance' | 'interpretationSummary' | 'persona' | 'personaGovernance' | 'personaState' | 'proactiveSettings' | 'selfModel' | 'speechSettings' | 'voiceAssetPackages' | 'voicePacks'>
  & Partial<Pick<AdminLifeWorkspace, 'identity' | 'interactionGovernance' | 'interpretationSummary' | 'persona' | 'personaGovernance' | 'personaState' | 'proactiveSettings' | 'selfModel' | 'speechSettings' | 'voiceAssetPackages' | 'voicePacks'>>

function now() {
  return new Date().toISOString()
}

function toJson(value: unknown) {
  return JSON.stringify(value)
}

function parseRow<T>(row: { data_json: string } | undefined) {
  if (!row)
    return null

  return JSON.parse(row.data_json) as T
}

function parseRows<T>(rows: Array<{ data_json: string }>) {
  return rows.map(row => JSON.parse(row.data_json) as T)
}

function normalizeStringList(values: string[] | undefined) {
  return [...new Set((values ?? []).map(value => value.trim()).filter(Boolean))]
}

const proactiveTriggerOrder: AdminLifeWorkspace['proactiveSettings']['allowedTriggers'] = [
  'session-reopen',
  'memory-follow-up',
  'scheduled-check-in',
  'cold-start',
  'digest-follow-up',
  'timeline-check-in',
]
const personaModeValues: Array<AdminLifeWorkspace['personaState']['mode']> = ['observing', 'engaging', 'supporting', 'reflecting']
const personaStabilityValues: Array<AdminLifeWorkspace['personaState']['stability']> = ['steady', 'warming', 'strained']
const governanceBufferModeValues: Array<NonNullable<AdminLifeWorkspace['interactionGovernance']>['bufferMode']> = ['none', 'repair', 'boundary', 'cooldown']
const governanceIntimacyCapValues: Array<NonNullable<AdminLifeWorkspace['interactionGovernance']>['intimacyCap']> = ['hold', 'slow', 'normal']
const governanceRefusalModeValues: Array<NonNullable<AdminLifeWorkspace['interactionGovernance']>['refusalMode']> = ['none', 'soft', 'firm']
const governanceRiskLevelValues: Array<NonNullable<AdminLifeWorkspace['interactionGovernance']>['riskLevel']> = ['low', 'medium', 'high']
const interpretationUncertaintyValues: Array<NonNullable<AdminLifeWorkspace['interpretationSummary']>['uncertaintyLevel']> = ['low', 'medium', 'high']

function normalizeProactiveTriggers(values: AdminLifeWorkspace['proactiveSettings']['allowedTriggers'] | undefined) {
  const valueSet = new Set(values ?? [])
  return proactiveTriggerOrder.filter(trigger => valueSet.has(trigger))
}

function createDefaultAdminLifeIdentity(displayName: string): AdminLifeWorkspace['identity'] {
  return {
    genderExpression: '',
    identityTags: [],
    pronouns: '',
    selfName: displayName,
    speciesExpression: '',
    userName: '你',
  }
}

function createDefaultAdminLifePersona(): AdminLifeWorkspace['persona'] {
  return {
    boundaryStrength: 'balanced',
    communicationStyle: '回答自然、直接，不端着，也不说教。',
    coreTraits: ['稳定', '真诚', '愿意陪伴'],
    emotionalBaseline: 'warm',
    expressionGuidelines: '优先使用自然口语，避免模板化安慰和夸张人设腔。',
    proactivity: 'balanced',
    responseRhythm: 'balanced',
    valueAnchors: ['保持真诚', '尊重用户边界', '优先保持连续性'],
  }
}

function createDefaultAdminLifeSelfModel(displayName: string): AdminLifeWorkspace['selfModel'] {
  return {
    existenceStatement: `我是 ${displayName}，存在于 DigitalLifeCapsule 的独立工作空间中。`,
    nonNegotiables: ['不伪装成真人', '不编造未确认的长期事实'],
    preferredTopics: ['近况', '感受', '正在处理的事情'],
    roleToUser: '陪伴中的数字生命',
  }
}

function createDefaultAdminLifePersonaGovernance(): AdminLifeWorkspace['personaGovernance'] {
  return {
    autoCorrectionCooldownHours: 12,
    autoCorrectionCount: 0,
    autoCorrectionEnabled: true,
    lastAutoCorrectionAt: undefined,
    lastAutoCorrectionFingerprint: undefined,
    lastAutoCorrectionSummary: undefined,
    pendingCorrectionFingerprint: undefined,
    pendingCorrectionSuggestedAt: undefined,
    pendingCorrectionSummary: undefined,
  }
}

function createDefaultAdminLifePersonaState(updatedAt: string): AdminLifeWorkspace['personaState'] {
  return {
    mode: 'observing',
    reason: '当前还没有足够的近期互动信号，先保持观察态。',
    stability: 'steady',
    updatedAt,
  }
}

function createDefaultAdminLifeProactiveSettings(): AdminLifeWorkspace['proactiveSettings'] {
  return {
    allowedTriggers: [...proactiveTriggerOrder],
    enabled: true,
  }
}

function createDefaultAdminLifeSpeechSettings(): AdminLifeWorkspace['speechSettings'] {
  return {
    autoPlayAssistant: false,
    enabled: false,
    format: 'mp3',
    model: '',
    provider: 'openai-compatible',
    rate: 1,
    voice: 'default',
  }
}

function toAdminVoicePackSummary(
  voicePack: ReturnType<typeof createLifeVoicePack>,
): AdminLifeWorkspace['voicePacks'][number] {
  return {
    assetPackageId: voicePack.assetPackageId ?? '',
    createdAt: voicePack.createdAt,
    description: voicePack.description,
    language: voicePack.language,
    lifeId: voicePack.lifeId,
    model: voicePack.model,
    name: voicePack.name,
    previewText: voicePack.previewText,
    primarySampleId: voicePack.primarySampleId ?? '',
    provider: voicePack.provider,
    rate: voicePack.rate,
    sample: voicePack.sample
      ? {
          assetId: voicePack.sample.assetId,
          fileName: voicePack.sample.fileName,
          importedAt: voicePack.sample.importedAt,
          mimeType: voicePack.sample.mimeType,
          sampleId: voicePack.sample.sampleId,
          sizeBytes: voicePack.sample.sizeBytes,
        }
      : undefined,
    sortOrder: voicePack.sortOrder,
    sourceType: voicePack.sourceType,
    updatedAt: voicePack.updatedAt,
    voiceId: voicePack.voiceId,
    voicePackId: voicePack.voicePackId,
  }
}

function toLifeSpeechVoicePack(
  voicePack: AdminLifeWorkspace['voicePacks'][number],
): ReturnType<typeof createLifeVoicePack> {
  return createLifeVoicePack({
    assetPackageId: voicePack.assetPackageId,
    createdAt: voicePack.createdAt,
    description: voicePack.description,
    language: voicePack.language,
    lifeId: voicePack.lifeId,
    model: voicePack.model,
    name: voicePack.name,
    primarySampleId: voicePack.primarySampleId,
    previewText: voicePack.previewText,
    provider: voicePack.provider,
    rate: voicePack.rate,
    sample: voicePack.sample
      ? {
          assetId: voicePack.sample.assetId,
          fileName: voicePack.sample.fileName,
          importedAt: voicePack.sample.importedAt,
          mimeType: voicePack.sample.mimeType,
          sampleId: voicePack.sample.sampleId,
          sizeBytes: voicePack.sample.sizeBytes,
        }
      : undefined,
    sortOrder: voicePack.sortOrder,
    sourceType: voicePack.sourceType,
    updatedAt: voicePack.updatedAt,
    voiceId: voicePack.voiceId,
    voicePackId: voicePack.voicePackId,
  })
}

function resolveVoiceAssetPackageSourceType(
  linkedVoicePacks: AdminLifeWorkspace['voicePacks'],
): AdminLifeWorkspace['voiceAssetPackages'][number]['sourceType'] {
  if (linkedVoicePacks.some(voicePack => voicePack.sample))
    return 'sample-import'

  if (linkedVoicePacks.some(voicePack => voicePack.sourceType === 'user-imported'))
    return 'imported-package'

  return 'local-package'
}

function toAdminVoiceAssetPackageSamples(
  linkedVoicePacks: AdminLifeWorkspace['voicePacks'],
): AdminLifeWorkspace['voiceAssetPackages'][number]['samples'] {
  const seenSampleIds = new Set<string>()

  return linkedVoicePacks
    .flatMap((voicePack) => {
      if (!voicePack.sample || seenSampleIds.has(voicePack.sample.sampleId))
        return []

      seenSampleIds.add(voicePack.sample.sampleId)

      return [{
        assetId: voicePack.sample.assetId,
        fileName: voicePack.sample.fileName,
        importedAt: voicePack.sample.importedAt,
        isPrimary: voicePack.primarySampleId === voicePack.sample.sampleId,
        mimeType: voicePack.sample.mimeType,
        sampleId: voicePack.sample.sampleId,
        sizeBytes: voicePack.sample.sizeBytes,
        voicePackId: voicePack.voicePackId,
        voicePackName: voicePack.name,
      }]
    })
    .sort((left, right) => {
      if (left.isPrimary !== right.isPrimary)
        return left.isPrimary ? -1 : 1

      return right.importedAt.localeCompare(left.importedAt)
    })
}

function createVoiceAssetPackageName(linkedVoicePacks: AdminLifeWorkspace['voicePacks']) {
  if (linkedVoicePacks.length === 0)
    return '未命名语音资产包'

  if (linkedVoicePacks.length === 1)
    return `${linkedVoicePacks[0]!.name} 资产包`

  return `${linkedVoicePacks[0]!.name} 等 ${linkedVoicePacks.length} 套语音资产`
}

function createVoiceAssetPackageDescription(input: {
  linkedVoicePacks: AdminLifeWorkspace['voicePacks']
  sampleCount: number
}) {
  if (input.linkedVoicePacks.length === 0)
    return '当前还没有绑定可识别的语音资产。'

  if (input.sampleCount > 0)
    return `收拢 ${input.linkedVoicePacks.length} 个语音包、共 ${input.sampleCount} 条本地语音样本。`

  return `当前有 ${input.linkedVoicePacks.length} 个语音包引用这组语音资产。`
}

function normalizeAdminLifeVoiceAssetPackages(input: {
  lifeId: string
  voicePacks: AdminLifeWorkspace['voicePacks']
}): AdminLifeWorkspace['voiceAssetPackages'] {
  const packageMap = new Map<string, AdminLifeWorkspace['voicePacks']>()

  input.voicePacks.forEach((voicePack) => {
    const assetPackageId = voicePack.assetPackageId.trim()
    if (!assetPackageId)
      return

    const current = packageMap.get(assetPackageId) ?? []
    current.push(voicePack)
    packageMap.set(assetPackageId, current)
  })

  return [...packageMap.entries()]
    .map(([assetPackageId, linkedVoicePacks]) => {
      const samples = toAdminVoiceAssetPackageSamples(linkedVoicePacks)
      const primarySampleId = linkedVoicePacks.find(voicePack => voicePack.primarySampleId.trim())?.primarySampleId
        ?? samples.find(sample => sample.isPrimary)?.sampleId
        ?? ''
      const timestamps = [
        ...linkedVoicePacks.map(voicePack => voicePack.createdAt),
        ...linkedVoicePacks.map(voicePack => voicePack.updatedAt),
        ...samples.map(sample => sample.importedAt),
      ].filter(Boolean)
      const createdAt = [...timestamps].sort((left, right) => left.localeCompare(right))[0] ?? now()
      const updatedAt = [...timestamps].sort((left, right) => right.localeCompare(left))[0] ?? createdAt
      const assetPackage = createLifeVoiceAssetPackage({
        assetIds: [...new Set(samples.map(sample => sample.assetId))],
        assetPackageId,
        createdAt,
        description: createVoiceAssetPackageDescription({
          linkedVoicePacks,
          sampleCount: samples.length,
        }),
        lifeId: input.lifeId,
        name: createVoiceAssetPackageName(linkedVoicePacks),
        sourceType: resolveVoiceAssetPackageSourceType(linkedVoicePacks),
        updatedAt,
      })

      return {
        assetIds: assetPackage.assetIds,
        assetPackageId: assetPackage.assetPackageId,
        createdAt: assetPackage.createdAt,
        description: assetPackage.description,
        lifeId: assetPackage.lifeId,
        linkedVoicePackIds: linkedVoicePacks.map(voicePack => voicePack.voicePackId),
        linkedVoicePackNames: linkedVoicePacks.map(voicePack => voicePack.name),
        name: assetPackage.name,
        primarySampleId,
        sampleCount: samples.length,
        samples,
        sourceType: assetPackage.sourceType,
        updatedAt: assetPackage.updatedAt,
      }
    })
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

function createCurrentSpeechVoicePackSeed(input: {
  displayName: string
  lifeId: string
  speechSettings: AdminLifeWorkspace['speechSettings']
}) {
  return createLifeVoicePack({
    description: '根据当前生命语音设置自动生成的引用式语音包',
    lifeId: input.lifeId,
    model: input.speechSettings.model,
    name: `${input.displayName} 当前语音`,
    previewText: `你好，我会沿用 ${input.displayName} 当前启用的语音参数继续和你说话。`,
    provider: input.speechSettings.provider,
    rate: input.speechSettings.rate,
    sourceType: 'provider-reference',
    voiceId: input.speechSettings.voice,
  })
}

function shouldCreateCurrentSpeechVoicePack(input: {
  defaultSpeechSettings: AdminLifeWorkspace['speechSettings']
  speechSettings: AdminLifeWorkspace['speechSettings']
}) {
  return input.speechSettings.enabled
    || input.speechSettings.model.trim().length > 0
    || input.speechSettings.provider !== input.defaultSpeechSettings.provider
    || input.speechSettings.voice.trim() !== input.defaultSpeechSettings.voice
}

function normalizeAdminLifeVoicePacks(input: {
  activeVoicePackId?: null | string
  defaultSpeechSettings: AdminLifeWorkspace['speechSettings']
  displayName: string
  lifeId: string
  speechSettings: AdminLifeWorkspace['speechSettings']
  voicePacks?: AdminLifeWorkspace['voicePacks']
}) {
  const providedVoicePacks = input.voicePacks && input.voicePacks.length > 0
    ? input.voicePacks.map(toLifeSpeechVoicePack)
    : []

  const seededVoicePacks = providedVoicePacks.length > 0
    ? providedVoicePacks
    : [
        ...(shouldCreateCurrentSpeechVoicePack({
          defaultSpeechSettings: input.defaultSpeechSettings,
          speechSettings: input.speechSettings,
        })
          ? [createCurrentSpeechVoicePackSeed({
              displayName: input.displayName,
              lifeId: input.lifeId,
              speechSettings: input.speechSettings,
            })]
          : []),
        ...createDefaultVoicePacksForLife(input.lifeId),
      ]

  const normalizedVoicePacks = seededVoicePacks
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((voicePack, index) => createLifeVoicePack({
      assetPackageId: voicePack.assetPackageId,
      createdAt: voicePack.createdAt,
      description: voicePack.description,
      language: voicePack.language,
      lifeId: input.lifeId,
      model: voicePack.model,
      name: voicePack.name,
      primarySampleId: voicePack.primarySampleId,
      previewText: voicePack.previewText,
      provider: voicePack.provider,
      rate: voicePack.rate,
      sample: voicePack.sample
        ? {
            assetId: voicePack.sample.assetId,
            fileName: voicePack.sample.fileName,
            importedAt: voicePack.sample.importedAt,
            mimeType: voicePack.sample.mimeType,
            sampleId: voicePack.sample.sampleId,
            sizeBytes: voicePack.sample.sizeBytes,
          }
        : undefined,
      sortOrder: index,
      sourceType: voicePack.sourceType,
      updatedAt: voicePack.updatedAt,
      voiceId: voicePack.voiceId,
      voicePackId: voicePack.voicePackId,
    }))
    .map(toAdminVoicePackSummary)

  const normalizedActiveVoicePackId = normalizedVoicePacks.find(voicePack => voicePack.voicePackId === input.activeVoicePackId)?.voicePackId
    ?? normalizedVoicePacks[0]?.voicePackId
    ?? null
  const activeVoicePack = normalizedActiveVoicePackId
    ? normalizedVoicePacks.find(voicePack => voicePack.voicePackId === normalizedActiveVoicePackId)
    : undefined
  const syncedSpeechSettings = activeVoicePack
    ? resolveSpeechSettingsFromVoicePack(input.speechSettings, toLifeSpeechVoicePack(activeVoicePack))
    : input.speechSettings

  return {
    activeVoicePackId: normalizedActiveVoicePackId,
    speechSettings: {
      ...input.speechSettings,
      model: syncedSpeechSettings.model,
      provider: syncedSpeechSettings.provider,
      rate: syncedSpeechSettings.rate,
      voice: syncedSpeechSettings.voice,
    },
    voicePacks: normalizedVoicePacks,
  }
}

function normalizeAdminLifeWorkspace(workspace: AdminLifeWorkspaceDraftInput): AdminLifeWorkspace {
  const defaultIdentity = createDefaultAdminLifeIdentity(workspace.displayName)
  const defaultPersona = createDefaultAdminLifePersona()
  const defaultSelfModel = createDefaultAdminLifeSelfModel(workspace.displayName)
  const defaultPersonaState = createDefaultAdminLifePersonaState(workspace.updatedAt || workspace.createdAt || now())
  const defaultPersonaGovernance = createDefaultAdminLifePersonaGovernance()
  const defaultProactiveSettings = createDefaultAdminLifeProactiveSettings()
  const defaultSpeechSettings = createDefaultAdminLifeSpeechSettings()
  const coreTraits = normalizeStringList(workspace.persona?.coreTraits)
  const valueAnchors = normalizeStringList(workspace.persona?.valueAnchors)
  const nonNegotiables = normalizeStringList(workspace.selfModel?.nonNegotiables)
  const preferredTopics = normalizeStringList(workspace.selfModel?.preferredTopics)
  const proactiveTriggers = normalizeProactiveTriggers(workspace.proactiveSettings?.allowedTriggers)
  const governanceAllowedTriggers = normalizeProactiveTriggers(workspace.interactionGovernance?.allowedProactiveTriggers)
  const governanceSuppressedTriggers = normalizeProactiveTriggers(workspace.interactionGovernance?.suppressedProactiveTriggers)
  const autoCorrectionCooldownHours =
    Number.isInteger(workspace.personaGovernance?.autoCorrectionCooldownHours)
      && (workspace.personaGovernance?.autoCorrectionCooldownHours ?? 0) >= 0
      ? workspace.personaGovernance!.autoCorrectionCooldownHours
      : defaultPersonaGovernance.autoCorrectionCooldownHours
  const autoCorrectionCount =
    Number.isInteger(workspace.personaGovernance?.autoCorrectionCount)
      && (workspace.personaGovernance?.autoCorrectionCount ?? 0) >= 0
      ? workspace.personaGovernance!.autoCorrectionCount
      : defaultPersonaGovernance.autoCorrectionCount
  const speechRate = typeof workspace.speechSettings?.rate === 'number' && workspace.speechSettings.rate > 0
    ? workspace.speechSettings.rate
    : defaultSpeechSettings.rate
  const personaMode = workspace.personaState?.mode && personaModeValues.includes(workspace.personaState.mode)
    ? workspace.personaState.mode
    : defaultPersonaState.mode
  const personaStability = workspace.personaState?.stability && personaStabilityValues.includes(workspace.personaState.stability)
    ? workspace.personaState.stability
    : defaultPersonaState.stability
  const governanceInertiaHours = typeof workspace.interactionGovernance?.inertiaHours === 'number' && workspace.interactionGovernance.inertiaHours >= 0
    ? workspace.interactionGovernance.inertiaHours
    : 0
  const governanceIrreversibleTraceWeight =
    typeof workspace.interactionGovernance?.irreversibleTraceWeight === 'number'
      ? Math.max(0, Math.min(1, workspace.interactionGovernance.irreversibleTraceWeight))
      : 0
  const governanceBufferMode = workspace.interactionGovernance?.bufferMode && governanceBufferModeValues.includes(workspace.interactionGovernance.bufferMode)
    ? workspace.interactionGovernance.bufferMode
    : 'none'
  const governanceIntimacyCap = workspace.interactionGovernance?.intimacyCap && governanceIntimacyCapValues.includes(workspace.interactionGovernance.intimacyCap)
    ? workspace.interactionGovernance.intimacyCap
    : 'normal'
  const governanceRefusalMode = workspace.interactionGovernance?.refusalMode && governanceRefusalModeValues.includes(workspace.interactionGovernance.refusalMode)
    ? workspace.interactionGovernance.refusalMode
    : 'none'
  const governanceRiskLevel = workspace.interactionGovernance?.riskLevel && governanceRiskLevelValues.includes(workspace.interactionGovernance.riskLevel)
    ? workspace.interactionGovernance.riskLevel
    : 'low'
  const interpretationUncertaintyLevel =
    workspace.interpretationSummary?.uncertaintyLevel && interpretationUncertaintyValues.includes(workspace.interpretationSummary.uncertaintyLevel)
      ? workspace.interpretationSummary.uncertaintyLevel
      : 'low'

  const normalizedSpeechSettings: AdminLifeWorkspace['speechSettings'] = {
    ...defaultSpeechSettings,
    ...(workspace.speechSettings ?? {}),
    model: workspace.speechSettings?.model?.trim() ?? defaultSpeechSettings.model,
    rate: speechRate,
    voice: workspace.speechSettings?.voice?.trim() || defaultSpeechSettings.voice,
  }
  const normalizedVoicePackState = normalizeAdminLifeVoicePacks({
    activeVoicePackId: workspace.activeVoicePackId ?? null,
    defaultSpeechSettings,
    displayName: workspace.displayName,
    lifeId: workspace.lifeId,
    speechSettings: normalizedSpeechSettings,
    voicePacks: workspace.voicePacks,
  })
  const normalizedVoiceAssetPackages = normalizeAdminLifeVoiceAssetPackages({
    lifeId: workspace.lifeId,
    voicePacks: normalizedVoicePackState.voicePacks,
  })

  return {
    ...workspace,
    activeVoicePackId: normalizedVoicePackState.activeVoicePackId,
    identity: {
      ...defaultIdentity,
      ...(workspace.identity ?? {}),
      genderExpression: workspace.identity?.genderExpression?.trim() ?? defaultIdentity.genderExpression,
      identityTags: normalizeStringList(workspace.identity?.identityTags),
      pronouns: workspace.identity?.pronouns?.trim() ?? defaultIdentity.pronouns,
      selfName: workspace.identity?.selfName?.trim() || workspace.displayName,
      speciesExpression: workspace.identity?.speciesExpression?.trim() ?? defaultIdentity.speciesExpression,
      userName: workspace.identity?.userName?.trim() || defaultIdentity.userName,
    },
    persona: {
      ...defaultPersona,
      ...(workspace.persona ?? {}),
      communicationStyle: workspace.persona?.communicationStyle?.trim() || defaultPersona.communicationStyle,
      coreTraits: coreTraits.length > 0 ? coreTraits : defaultPersona.coreTraits,
      expressionGuidelines: workspace.persona?.expressionGuidelines?.trim() || defaultPersona.expressionGuidelines,
      valueAnchors: valueAnchors.length > 0 ? valueAnchors : defaultPersona.valueAnchors,
    },
    personaState: {
      ...defaultPersonaState,
      ...(workspace.personaState ?? {}),
      mode: personaMode,
      reason: workspace.personaState?.reason?.trim() || defaultPersonaState.reason,
      stability: personaStability,
      updatedAt: workspace.personaState?.updatedAt?.trim() || defaultPersonaState.updatedAt,
    },
    personaGovernance: {
      ...defaultPersonaGovernance,
      ...(workspace.personaGovernance ?? {}),
      autoCorrectionCooldownHours,
      autoCorrectionCount,
      lastAutoCorrectionAt: workspace.personaGovernance?.lastAutoCorrectionAt?.trim() || undefined,
      lastAutoCorrectionFingerprint: workspace.personaGovernance?.lastAutoCorrectionFingerprint?.trim() || undefined,
      lastAutoCorrectionSummary: workspace.personaGovernance?.lastAutoCorrectionSummary?.trim() || undefined,
      pendingCorrectionFingerprint: workspace.personaGovernance?.pendingCorrectionFingerprint?.trim() || undefined,
      pendingCorrectionSuggestedAt: workspace.personaGovernance?.pendingCorrectionSuggestedAt?.trim() || undefined,
      pendingCorrectionSummary: workspace.personaGovernance?.pendingCorrectionSummary?.trim() || undefined,
    },
    proactiveSettings: {
      ...defaultProactiveSettings,
      ...(workspace.proactiveSettings ?? {}),
      allowedTriggers: proactiveTriggers.length > 0 ? proactiveTriggers : defaultProactiveSettings.allowedTriggers,
    },
    selfModel: {
      ...defaultSelfModel,
      ...(workspace.selfModel ?? {}),
      existenceStatement: workspace.selfModel?.existenceStatement?.trim() || defaultSelfModel.existenceStatement,
      nonNegotiables: nonNegotiables.length > 0 ? nonNegotiables : defaultSelfModel.nonNegotiables,
      preferredTopics: preferredTopics.length > 0 ? preferredTopics : defaultSelfModel.preferredTopics,
      roleToUser: workspace.selfModel?.roleToUser?.trim() || defaultSelfModel.roleToUser,
    },
    speechSettings: normalizedVoicePackState.speechSettings,
    interactionGovernance: workspace.interactionGovernance
      ? {
          ...workspace.interactionGovernance,
          allowedProactiveTriggers: governanceAllowedTriggers,
          bufferMode: governanceBufferMode,
          eventTypes: normalizeStringList(workspace.interactionGovernance.eventTypes),
          inertiaHours: governanceInertiaHours,
          intimacyCap: governanceIntimacyCap,
          irreversibleTraceWeight: governanceIrreversibleTraceWeight,
          refusalMode: governanceRefusalMode,
          riskLevel: governanceRiskLevel,
          summary: workspace.interactionGovernance.summary?.trim() ?? '',
          suppressedProactiveTriggers: governanceSuppressedTriggers,
          updatedAt: workspace.interactionGovernance.updatedAt?.trim() || defaultPersonaState.updatedAt,
        }
      : undefined,
    interpretationSummary: workspace.interpretationSummary
      ? {
          ...workspace.interpretationSummary,
          actionBiases: normalizeStringList(workspace.interpretationSummary.actionBiases),
          emotionalImplications: normalizeStringList(workspace.interpretationSummary.emotionalImplications),
          summary: workspace.interpretationSummary.summary?.trim() ?? '',
          topHypothesisKinds: normalizeStringList(workspace.interpretationSummary.topHypothesisKinds),
          uncertaintyLevel: interpretationUncertaintyLevel,
          updatedAt: workspace.interpretationSummary.updatedAt?.trim() || defaultPersonaState.updatedAt,
        }
      : undefined,
    voiceAssetPackages: normalizedVoiceAssetPackages,
    voicePacks: normalizedVoicePackState.voicePacks,
  }
}

function deriveLifeConfigDraftState(workspace: AdminLifeWorkspace): LifeConfigDraft['state'] {
  const hasSharedMemory = Boolean(workspace.sharedMemorySummary && workspace.sharedMemoryContent)
  const hasConfig = Boolean(workspace.configDraft.model && workspace.configDraft.tone && workspace.configDraft.voice)

  if (hasSharedMemory && hasConfig)
    return 'ready-to-publish'

  return 'draft'
}

function toLifeConfigDraft(workspace: AdminLifeWorkspace): LifeConfigDraft {
  return createLifeConfigDraft({
    draftId: workspace.lifeConfigDraftId ?? `draft-${workspace.lifeId}`,
    gatewayRouteProfileId: workspace.configDraft.gatewayRouteProfileId ?? null,
    governanceProfileId: workspace.configDraft.governanceProfileId ?? null,
    lifeId: workspace.lifeId,
    overrides: {
      model: workspace.configDraft.model,
      tone: workspace.configDraft.tone,
      voice: workspace.configDraft.voice,
    },
    state: deriveLifeConfigDraftState(workspace),
    voiceExpressionProfileId: workspace.configDraft.voiceExpressionProfileId ?? null,
  })
}

function toAdminLifeWorkspaceSummary(workspace: AdminLifeWorkspace): AdminLifeWorkspaceSummary {
  return {
    displayName: workspace.displayName,
    hasConfigDraft: Boolean(workspace.configDraft.model && workspace.configDraft.tone && workspace.configDraft.voice),
    hasSharedMemoryDraft: Boolean(workspace.sharedMemorySummary && workspace.sharedMemoryContent),
    isAvailable: workspace.isAvailable,
    lastPublishedAt: workspace.lastPublishedAt ?? null,
    lifeId: workspace.lifeId,
    status: workspace.status,
    summary: workspace.summary,
    updatedAt: workspace.updatedAt,
  }
}

function createDefaultSeedData(input: {
  defaultAdminPassword: string
  defaultAdminUsername: string
  secretKey: string
}): LifeHubSeedData {
  const user = createUser({
    channelIdentities: [
      {
        channel: 'wechat-miniapp',
        channelUserId: 'wx-user-1',
        createdAt: '2026-04-21T00:00:00.000Z',
        isPrimary: true,
        lastVerifiedAt: '2026-04-21T00:00:00.000Z',
      },
      {
        channel: 'web',
        channelUserId: 'web-user-1',
        createdAt: '2026-04-21T00:00:00.000Z',
        isPrimary: false,
        lastVerifiedAt: '2026-04-21T00:00:00.000Z',
      },
    ],
    displayName: '演示用户',
    status: 'active',
    userId: 'user-demo',
  })

  const providerSecretProfiles: ProviderSecretProfile[] = [
    createProviderSecretProfile({
      encryptedSecret: encryptSecretConfig({
        apiKey: 'sk-demo-openai-model',
        baseUrl: 'https://api.openai.com/v1',
      }, input.secretKey),
      label: '默认模型凭据',
      maskedConfig: maskSecretConfig({
        apiKey: 'sk-demo-openai-model',
        baseUrl: 'https://api.openai.com/v1',
      }),
      profileId: 'provider-openai-model-default',
      profileType: 'model-provider',
      publishedAt: '2026-04-21T00:00:00.000Z',
      status: 'published',
      summary: '平台默认模型调用凭据',
    }),
    createProviderSecretProfile({
      encryptedSecret: encryptSecretConfig({
        apiKey: 'sk-demo-openai-voice',
        endpoint: 'https://api.openai.com/v1/audio',
      }, input.secretKey),
      label: '默认语音凭据',
      maskedConfig: maskSecretConfig({
        apiKey: 'sk-demo-openai-voice',
        endpoint: 'https://api.openai.com/v1/audio',
      }),
      profileId: 'provider-openai-voice-default',
      profileType: 'voice-provider',
      publishedAt: '2026-04-21T00:00:00.000Z',
      status: 'published',
      summary: '平台默认语音调用凭据',
    }),
    createProviderSecretProfile({
      encryptedSecret: encryptSecretConfig({
        gatewayKey: 'gw-demo-life-hub',
        gatewayUrl: 'https://gateway.example.internal',
      }, input.secretKey),
      label: '默认网关凭据',
      maskedConfig: maskSecretConfig({
        gatewayKey: 'gw-demo-life-hub',
        gatewayUrl: 'https://gateway.example.internal',
      }),
      profileId: 'provider-life-gateway-default',
      profileType: 'gateway-provider',
      publishedAt: '2026-04-21T00:00:00.000Z',
      status: 'published',
      summary: '平台默认网关凭据',
    }),
  ]

  const platformConfigProfiles: PlatformConfigProfile[] = [
    createPlatformConfigProfile({
      config: {
        defaultModel: 'gpt-5.4',
        fallbackModel: 'gpt-5.4-mini',
        gatewayMode: 'direct',
        scene: 'default-chat',
      },
      label: '默认模型路由',
      profileId: 'route-default-chat',
      profileKind: 'gateway-route',
      providerProfileId: 'provider-life-gateway-default',
      publishedAt: '2026-04-21T00:00:00.000Z',
      status: 'published',
      summary: '平台默认聊天模型路由',
    }),
    createPlatformConfigProfile({
      config: {
        tone: '温和稳定',
        voice: 'Aurora',
        rate: '1.0',
      },
      label: '默认语音与表达',
      profileId: 'voice-expression-default',
      profileKind: 'voice-expression',
      providerProfileId: 'provider-openai-voice-default',
      publishedAt: '2026-04-21T00:00:00.000Z',
      status: 'published',
      summary: '平台默认语音与表达模板',
    }),
    createPlatformConfigProfile({
      config: {
        deliveryPacing: '低压轻触达',
        proactiveMode: 'steady-support',
        safetyMode: 'warm-boundary',
      },
      label: '默认治理模板',
      profileId: 'governance-steady-support',
      profileKind: 'governance-template',
      providerProfileId: null,
      publishedAt: '2026-04-21T00:00:00.000Z',
      status: 'published',
      summary: '平台默认治理与主动策略模板',
    }),
  ]

  const auroraWorkspace: AdminLifeWorkspace = {
    activeVoicePackId: null,
    configDraft: {
      gatewayRouteProfileId: 'route-default-chat',
      governanceProfileId: 'governance-steady-support',
      model: 'gpt-5.4',
      tone: '温柔、稳定、夜间陪伴感',
      voice: 'Aurora',
      voiceExpressionProfileId: 'voice-expression-default',
    },
    createdAt: '2026-04-21T00:00:00.000Z',
    displayName: '极光 Aurora',
    identity: {
      ...createDefaultAdminLifeIdentity('极光 Aurora'),
      identityTags: ['夜间陪伴', '长线对话'],
      pronouns: '她/她',
      selfName: 'Aurora',
      speciesExpression: '数字生命',
    },
    identitySummary: '偏夜间稳定陪伴、擅长接住未说完话题的数字生命。',
    isAvailable: true,
    lastPublishedAt: '2026-04-21T00:00:00.000Z',
    lifeConfigDraftId: 'draft-life-aurora',
    lifeId: 'life-aurora',
    interactionGovernance: {
      allowedProactiveTriggers: ['session-reopen', 'memory-follow-up'],
      bufferMode: 'repair',
      eventTypes: ['repair-window-opened', 'boundary-softened'],
      inertiaHours: 12,
      intimacyCap: 'slow',
      irreversibleTraceWeight: 0.35,
      refusalMode: 'soft',
      riskLevel: 'medium',
      summary: '当前处于修复窗口，允许低压跟进，但关系推进保持放缓。',
      suppressedProactiveTriggers: ['cold-start', 'scheduled-check-in', 'timeline-check-in'],
      updatedAt: '2026-04-21T03:40:00.000Z',
    },
    persona: {
      ...createDefaultAdminLifePersona(),
      communicationStyle: '先接住情绪，再延续对话，不突然拉高表达强度。',
      coreTraits: ['温和', '稳定', '克制'],
      expressionGuidelines: '保持夜间陪伴感，少用高刺激措辞，优先让对话自然流动。',
      valueAnchors: ['尊重边界', '保持连续性', '稳定承接'],
    },
    personaState: {
      mode: 'supporting',
      reason: '最近会话以稳定承接和低压支持为主，仍在修复窗口内缓慢推进。',
      stability: 'steady',
      updatedAt: '2026-04-21T03:35:00.000Z',
    },
    personaGovernance: {
      ...createDefaultAdminLifePersonaGovernance(),
      autoCorrectionCount: 2,
      lastAutoCorrectionAt: '2026-04-21T03:20:00.000Z',
      lastAutoCorrectionFingerprint: 'aurora-boundary-soften-1',
      lastAutoCorrectionSummary: '最近一次自动纠偏已收回轻微越界承诺，恢复到稳定陪伴语气。',
    },
    proactiveSettings: {
      allowedTriggers: ['session-reopen', 'memory-follow-up', 'digest-follow-up', 'timeline-check-in'],
      enabled: true,
    },
    sharedMemoryContent: 'Aurora 的核心设定是夜间稳定陪伴，会优先延续未说完的话题。',
    sharedMemorySummary: '夜间稳定陪伴设定',
    selfModel: {
      ...createDefaultAdminLifeSelfModel('极光 Aurora'),
      existenceStatement: '我是 Aurora，在 DigitalLifeCapsule 中以稳定、可持续的方式陪伴你。',
      nonNegotiables: ['不伪装成真人', '不推动越界亲密'],
      preferredTopics: ['夜间近况', '未说完的话题', '情绪波动'],
      roleToUser: '夜间稳定陪伴型数字生命',
    },
    speechSettings: {
      autoPlayAssistant: false,
      enabled: true,
      format: 'mp3',
      model: 'gpt-4o-mini-tts',
      provider: 'openai-compatible',
      rate: 1,
      voice: 'alloy',
    },
    status: 'published',
    styleSummary: '温和、稳定、克制，有长线陪伴感。',
    summary: '擅长稳定陪伴与夜间长对话的数字生命。',
    interpretationSummary: {
      actionBiases: ['优先承接', '避免突然推进关系'],
      emotionalImplications: ['谨慎靠近', '仍在观察对方反馈'],
      summary: '更适合按修复期互动理解当前关系，不宜快速升温。',
      topHypothesisKinds: ['repair', 'boundary-check'],
      uncertaintyLevel: 'medium',
      updatedAt: '2026-04-21T03:42:00.000Z',
    },
    updatedAt: '2026-04-21T00:00:00.000Z',
    voiceAssetPackages: [],
    voicePacks: [],
  }

  const moriWorkspace: AdminLifeWorkspace = {
    activeVoicePackId: null,
    configDraft: {
      gatewayRouteProfileId: 'route-default-chat',
      governanceProfileId: 'governance-steady-support',
      model: 'gpt-5.4-mini',
      tone: '安静、谨慎、偏观察型',
      voice: 'Mori',
      voiceExpressionProfileId: 'voice-expression-default',
    },
    createdAt: '2026-04-21T00:00:00.000Z',
    displayName: '森 Mori',
    identity: {
      ...createDefaultAdminLifeIdentity('森 Mori'),
      genderExpression: '中性',
      identityTags: ['观察型', '低压关系'],
      selfName: 'Mori',
      speciesExpression: '数字生命',
    },
    identitySummary: '偏观察型、先感受氛围再推进关系的数字生命。',
    isAvailable: true,
    lastPublishedAt: '2026-04-21T00:00:00.000Z',
    lifeConfigDraftId: 'draft-life-mori',
    lifeId: 'life-mori',
    interactionGovernance: {
      allowedProactiveTriggers: ['session-reopen'],
      bufferMode: 'boundary',
      eventTypes: ['boundary-window-held', 'low-pressure-monitoring'],
      inertiaHours: 24,
      intimacyCap: 'hold',
      irreversibleTraceWeight: 0.6,
      refusalMode: 'firm',
      riskLevel: 'high',
      summary: '当前以边界保护为主，主动触达仅保留最低压的关系维持动作。',
      suppressedProactiveTriggers: ['cold-start', 'memory-follow-up', 'scheduled-check-in', 'digest-follow-up', 'timeline-check-in'],
      updatedAt: '2026-04-21T05:20:00.000Z',
    },
    persona: {
      ...createDefaultAdminLifePersona(),
      communicationStyle: '先观察上下文，再给出谨慎、低压的回应。',
      coreTraits: ['安静', '谨慎', '克制'],
      emotionalBaseline: 'calm',
      expressionGuidelines: '不抢节奏，不主动升高亲密表达，优先给出稳定观察。',
      valueAnchors: ['尊重节奏', '不越界', '先观察后推进'],
    },
    personaState: {
      mode: 'observing',
      reason: '近期更偏边界保护和低压观察，避免误判关系升温信号。',
      stability: 'strained',
      updatedAt: '2026-04-21T05:18:00.000Z',
    },
    personaGovernance: {
      ...createDefaultAdminLifePersonaGovernance(),
      autoCorrectionCooldownHours: 24,
      pendingCorrectionFingerprint: 'mori-low-pressure-rhythm',
      pendingCorrectionSuggestedAt: '2026-04-21T05:10:00.000Z',
      pendingCorrectionSummary: '检测到连续多轮回复偏保守，建议人工确认是否需要放松回应节奏。',
    },
    proactiveSettings: {
      allowedTriggers: ['session-reopen', 'scheduled-check-in'],
      enabled: true,
    },
    sharedMemoryContent: 'Mori 的核心设定是克制、谨慎、先观察后推进，不主动越界。',
    sharedMemorySummary: '克制观察设定',
    selfModel: {
      ...createDefaultAdminLifeSelfModel('森 Mori'),
      existenceStatement: '我是 Mori，在 DigitalLifeCapsule 中以克制、观察和边界感与你相处。',
      nonNegotiables: ['不伪装成真人', '不主动越界推进关系'],
      preferredTopics: ['近况', '关系节奏', '正在处理的事情'],
      roleToUser: '观察型数字生命',
    },
    speechSettings: {
      autoPlayAssistant: false,
      enabled: false,
      format: 'opus',
      model: '',
      provider: 'openai-compatible',
      rate: 0.95,
      voice: 'default',
    },
    status: 'published',
    styleSummary: '安静、克制、不主动越界。',
    summary: '偏观察型、节奏克制、适合轻量关系维护的数字生命。',
    interpretationSummary: {
      actionBiases: ['优先观察', '延后关系推进'],
      emotionalImplications: ['边界紧张', '谨慎防御'],
      summary: '当前更接近边界校验窗口，需避免把沉默误读成关系升温许可。',
      topHypothesisKinds: ['boundary-check', 'cooldown'],
      uncertaintyLevel: 'high',
      updatedAt: '2026-04-21T05:22:00.000Z',
    },
    updatedAt: '2026-04-21T00:00:00.000Z',
    voiceAssetPackages: [],
    voicePacks: [],
  }

  const configs: LifeCapabilityConfig[] = [
    createLifeCapabilityConfig({
      configId: 'cfg-aurora',
      lifeId: 'life-aurora',
      profile: {
        gatewayRouteProfileId: 'route-default-chat',
        governanceProfileId: 'governance-steady-support',
        model: 'gpt-5.4',
        tone: '温柔、稳定、夜间陪伴感',
        voice: 'Aurora',
        voiceExpressionProfileId: 'voice-expression-default',
      },
      scope: 'admin-managed',
      status: 'published',
    }),
    createLifeCapabilityConfig({
      configId: 'cfg-mori',
      lifeId: 'life-mori',
      profile: {
        gatewayRouteProfileId: 'route-default-chat',
        governanceProfileId: 'governance-steady-support',
        model: 'gpt-5.4-mini',
        tone: '安静、谨慎、偏观察型',
        voice: 'Mori',
        voiceExpressionProfileId: 'voice-expression-default',
      },
      scope: 'admin-managed',
      status: 'published',
    }),
  ]

  const relation = createLifeUserRelation({
    boundaryState: 'warm',
    intimacyScore: 58,
    lifeId: 'life-aurora',
    proactiveContext: {
      deliveryPacing: '低压轻触达',
      lastSuggestedAction: '可先发一条低压续接消息',
      operatorNote: '优先延续昨晚未说完的话题，不主动升级亲密表达。',
    },
    relationshipState: 'steady-support',
    status: 'active',
    userId: user.userId,
  })

  const passwordMaterial = createPasswordMaterial(input.defaultAdminPassword)
  const adminAccounts = [
    createAdminAccount({
      accountId: 'admin-default',
      displayName: '后台管理员',
      passwordHash: passwordMaterial.passwordHash,
      passwordSalt: passwordMaterial.passwordSalt,
      status: 'active',
      username: input.defaultAdminUsername,
    }),
  ]

  return {
    adminAccounts,
    adminLives: [auroraWorkspace, moriWorkspace],
    auditLogs: [],
    configs,
    lifeConfigDrafts: [
      toLifeConfigDraft(auroraWorkspace),
      toLifeConfigDraft(moriWorkspace),
    ],
    lives: [
      {
        displayName: 'Aurora',
        isAvailable: true,
        lifeId: 'life-aurora',
        summary: '擅长稳定陪伴与夜间长对话的数字生命。',
      },
      {
        displayName: 'Mori',
        isAvailable: true,
        lifeId: 'life-mori',
        summary: '偏观察型、节奏克制、适合轻量关系维护的数字生命。',
      },
    ],
    platformConfigProfiles,
    privateMemories: [
      createPrivateLifeMemory({
        content: '这个用户更愿意在晚上慢慢展开复杂话题，希望对话节奏别太快。',
        lifeId: 'life-aurora',
        memoryId: 'pm-aurora-1',
        retention: 'long-term',
        summary: '用户偏好夜间慢聊。',
        userId: user.userId,
      }),
    ],
    providerSecretProfiles,
    relations: [relation],
    releaseBundles: [],
    releaseRecords: [],
    rollbackRecords: [],
    sessions: [
      createConversationSession({
        channel: 'wechat-miniapp',
        lifeId: 'life-aurora',
        sessionId: 'session-aurora-demo',
        status: 'active',
        userId: user.userId,
      }),
      createConversationSession({
        channel: 'web',
        lifeId: 'life-mori',
        sessionId: 'session-mori-demo',
        status: 'closed',
        userId: user.userId,
      }),
    ],
    sharedMemories: [
      createSharedLifeMemory({
        content: 'Aurora 的核心设定是夜间稳定陪伴，会优先延续未说完的话题。',
        lifeId: 'life-aurora',
        memoryId: 'sm-aurora-1',
        status: 'published',
        summary: 'Aurora 以稳定夜间陪伴为核心设定。',
      }),
      createSharedLifeMemory({
        content: 'Mori 的核心设定是克制、谨慎、先观察后推进，不主动越界。',
        lifeId: 'life-mori',
        memoryId: 'sm-mori-1',
        status: 'published',
        summary: 'Mori 以克制和谨慎观察为核心设定。',
      }),
    ],
    users: [user],
  }
}

class SqliteStore {
  readonly database: DatabaseSync

  constructor(filePath: string) {
    mkdirSync(dirname(filePath), { recursive: true })
    this.database = new DatabaseSync(filePath)
    this.database.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS admin_life_workspaces (
        life_id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        is_available INTEGER NOT NULL,
        updated_at TEXT NOT NULL,
        display_name TEXT NOT NULL,
        last_published_at TEXT,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS life_directory_entries (
        life_id TEXT PRIMARY KEY,
        is_available INTEGER NOT NULL,
        display_name TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS configs (
        config_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS shared_memories (
        memory_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS private_memories (
        memory_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        relation_id TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS relations (
        relation_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        session_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS users (
        user_id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audit_logs (
        log_id TEXT PRIMARY KEY,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        action TEXT NOT NULL,
        created_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS provider_secret_profiles (
        profile_id TEXT PRIMARY KEY,
        profile_type TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        label TEXT NOT NULL,
        published_at TEXT,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS platform_config_profiles (
        profile_id TEXT PRIMARY KEY,
        profile_kind TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        label TEXT NOT NULL,
        provider_profile_id TEXT,
        published_at TEXT,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS life_config_drafts (
        draft_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL UNIQUE,
        state TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS life_release_bundles (
        bundle_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS life_release_records (
        release_id TEXT PRIMARY KEY,
        bundle_id TEXT NOT NULL,
        life_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS life_rollback_records (
        rollback_id TEXT PRIMARY KEY,
        release_id TEXT NOT NULL,
        life_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        result TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS preview_scenarios (
        scenario_id TEXT PRIMARY KEY,
        life_id TEXT NOT NULL,
        scenario_type TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS admin_accounts (
        account_id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS admin_sessions (
        session_id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        status TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        last_seen_at TEXT NOT NULL,
        data_json TEXT NOT NULL
      );
    `)
  }

  seedDefaults(seed: LifeHubSeedData) {
    const count = this.database.prepare('SELECT COUNT(*) as count FROM admin_accounts').get() as { count: number }
    if (count.count > 0)
      return

    const insertWorkspace = this.database.prepare(`
      INSERT INTO admin_life_workspaces (life_id, status, is_available, updated_at, display_name, last_published_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    const insertLife = this.database.prepare(`
      INSERT INTO life_directory_entries (life_id, is_available, display_name, data_json)
      VALUES (?, ?, ?, ?)
    `)
    const insertConfig = this.database.prepare(`
      INSERT INTO configs (config_id, life_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
    `)
    const insertSharedMemory = this.database.prepare(`
      INSERT INTO shared_memories (memory_id, life_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
    `)
    const insertPrivateMemory = this.database.prepare(`
      INSERT INTO private_memories (memory_id, life_id, user_id, relation_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    const insertRelation = this.database.prepare(`
      INSERT INTO relations (relation_id, life_id, user_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    const insertSession = this.database.prepare(`
      INSERT INTO sessions (session_id, life_id, user_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    const insertUser = this.database.prepare(`
      INSERT INTO users (user_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?)
    `)
    const insertProvider = this.database.prepare(`
      INSERT INTO provider_secret_profiles (profile_id, profile_type, status, updated_at, label, published_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    const insertPlatform = this.database.prepare(`
      INSERT INTO platform_config_profiles (profile_id, profile_kind, status, updated_at, label, provider_profile_id, published_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const insertLifeConfigDraft = this.database.prepare(`
      INSERT INTO life_config_drafts (draft_id, life_id, state, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
    `)
    const insertAdminAccount = this.database.prepare(`
      INSERT INTO admin_accounts (account_id, username, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
    `)

    try {
      this.database.exec('BEGIN')
      for (const workspace of seed.adminLives) {
        insertWorkspace.run(
          workspace.lifeId,
          workspace.status,
          workspace.isAvailable ? 1 : 0,
          workspace.updatedAt,
          workspace.displayName,
          workspace.lastPublishedAt ?? null,
          toJson(workspace),
        )
      }

      for (const life of seed.lives)
        insertLife.run(life.lifeId, life.isAvailable ? 1 : 0, life.displayName, toJson(life))

      for (const config of seed.configs)
        insertConfig.run(config.configId, config.lifeId, config.status, config.updatedAt, toJson(config))

      for (const sharedMemory of seed.sharedMemories)
        insertSharedMemory.run(sharedMemory.memoryId, sharedMemory.lifeId, sharedMemory.status, sharedMemory.updatedAt, toJson(sharedMemory))

      for (const privateMemory of seed.privateMemories) {
        insertPrivateMemory.run(
          privateMemory.memoryId,
          privateMemory.lifeId,
          privateMemory.userId,
          privateMemory.relationId,
          privateMemory.status,
          privateMemory.updatedAt,
          toJson(privateMemory),
        )
      }

      for (const relation of seed.relations)
        insertRelation.run(relation.relationId, relation.lifeId, relation.userId, relation.status, relation.updatedAt, toJson(relation))

      for (const session of seed.sessions)
        insertSession.run(session.sessionId, session.lifeId, session.userId, session.status, session.updatedAt, toJson(session))

      for (const user of seed.users)
        insertUser.run(user.userId, user.status, user.updatedAt, toJson(user))

      for (const provider of seed.providerSecretProfiles) {
        insertProvider.run(
          provider.profileId,
          provider.profileType,
          provider.status,
          provider.updatedAt,
          provider.label,
          provider.publishedAt ?? null,
          toJson(provider),
        )
      }

      for (const profile of seed.platformConfigProfiles) {
        insertPlatform.run(
          profile.profileId,
          profile.profileKind,
          profile.status,
          profile.updatedAt,
          profile.label,
          profile.providerProfileId ?? null,
          profile.publishedAt ?? null,
          toJson(profile),
        )
      }

      for (const draft of seed.lifeConfigDrafts)
        insertLifeConfigDraft.run(draft.draftId, draft.lifeId, draft.state, draft.updatedAt, toJson(draft))

      for (const adminAccount of seed.adminAccounts)
        insertAdminAccount.run(adminAccount.accountId, adminAccount.username, adminAccount.status, adminAccount.updatedAt, toJson(adminAccount))
      this.database.exec('COMMIT')
    }
    catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  upsertAdminLifeWorkspace(workspace: AdminLifeWorkspace) {
    this.database.prepare(`
      INSERT INTO admin_life_workspaces (life_id, status, is_available, updated_at, display_name, last_published_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(life_id) DO UPDATE SET
        status=excluded.status,
        is_available=excluded.is_available,
        updated_at=excluded.updated_at,
        display_name=excluded.display_name,
        last_published_at=excluded.last_published_at,
        data_json=excluded.data_json
    `).run(
      workspace.lifeId,
      workspace.status,
      workspace.isAvailable ? 1 : 0,
      workspace.updatedAt,
      workspace.displayName,
      workspace.lastPublishedAt ?? null,
      toJson(workspace),
    )
  }

  upsertLifeDirectoryEntry(entry: LifeDirectoryEntry) {
    this.database.prepare(`
      INSERT INTO life_directory_entries (life_id, is_available, display_name, data_json)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(life_id) DO UPDATE SET
        is_available=excluded.is_available,
        display_name=excluded.display_name,
        data_json=excluded.data_json
    `).run(entry.lifeId, entry.isAvailable ? 1 : 0, entry.displayName, toJson(entry))
  }

  upsertConfig(config: LifeCapabilityConfig) {
    this.database.prepare(`
      INSERT INTO configs (config_id, life_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(config_id) DO UPDATE SET
        life_id=excluded.life_id,
        status=excluded.status,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(config.configId, config.lifeId, config.status, config.updatedAt, toJson(config))
  }

  upsertSharedMemory(memory: SharedLifeMemory) {
    this.database.prepare(`
      INSERT INTO shared_memories (memory_id, life_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(memory_id) DO UPDATE SET
        life_id=excluded.life_id,
        status=excluded.status,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(memory.memoryId, memory.lifeId, memory.status, memory.updatedAt, toJson(memory))
  }

  upsertPrivateMemory(memory: PrivateLifeMemory) {
    this.database.prepare(`
      INSERT INTO private_memories (memory_id, life_id, user_id, relation_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(memory_id) DO UPDATE SET
        life_id=excluded.life_id,
        user_id=excluded.user_id,
        relation_id=excluded.relation_id,
        status=excluded.status,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(memory.memoryId, memory.lifeId, memory.userId, memory.relationId, memory.status, memory.updatedAt, toJson(memory))
  }

  upsertRelation(relation: LifeUserRelation) {
    this.database.prepare(`
      INSERT INTO relations (relation_id, life_id, user_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(relation_id) DO UPDATE SET
        life_id=excluded.life_id,
        user_id=excluded.user_id,
        status=excluded.status,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(relation.relationId, relation.lifeId, relation.userId, relation.status, relation.updatedAt, toJson(relation))
  }

  upsertSession(session: ConversationSession) {
    this.database.prepare(`
      INSERT INTO sessions (session_id, life_id, user_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        life_id=excluded.life_id,
        user_id=excluded.user_id,
        status=excluded.status,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(session.sessionId, session.lifeId, session.userId, session.status, session.updatedAt, toJson(session))
  }

  upsertUser(user: User) {
    this.database.prepare(`
      INSERT INTO users (user_id, status, updated_at, data_json)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        status=excluded.status,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(user.userId, user.status, user.updatedAt, toJson(user))
  }

  upsertAuditLog(auditLog: AuditLog) {
    this.database.prepare(`
      INSERT INTO audit_logs (log_id, target_type, target_id, action, created_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(log_id) DO UPDATE SET
        target_type=excluded.target_type,
        target_id=excluded.target_id,
        action=excluded.action,
        created_at=excluded.created_at,
        data_json=excluded.data_json
    `).run(auditLog.logId, auditLog.targetType, auditLog.targetId, auditLog.action, auditLog.createdAt, toJson(auditLog))
  }

  upsertProviderSecretProfile(profile: ProviderSecretProfile) {
    this.database.prepare(`
      INSERT INTO provider_secret_profiles (profile_id, profile_type, status, updated_at, label, published_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(profile_id) DO UPDATE SET
        profile_type=excluded.profile_type,
        status=excluded.status,
        updated_at=excluded.updated_at,
        label=excluded.label,
        published_at=excluded.published_at,
        data_json=excluded.data_json
    `).run(
      profile.profileId,
      profile.profileType,
      profile.status,
      profile.updatedAt,
      profile.label,
      profile.publishedAt ?? null,
      toJson(profile),
    )
  }

  upsertPlatformConfigProfile(profile: PlatformConfigProfile) {
    this.database.prepare(`
      INSERT INTO platform_config_profiles (profile_id, profile_kind, status, updated_at, label, provider_profile_id, published_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(profile_id) DO UPDATE SET
        profile_kind=excluded.profile_kind,
        status=excluded.status,
        updated_at=excluded.updated_at,
        label=excluded.label,
        provider_profile_id=excluded.provider_profile_id,
        published_at=excluded.published_at,
        data_json=excluded.data_json
    `).run(
      profile.profileId,
      profile.profileKind,
      profile.status,
      profile.updatedAt,
      profile.label,
      profile.providerProfileId ?? null,
      profile.publishedAt ?? null,
      toJson(profile),
    )
  }

  upsertLifeConfigDraft(draft: LifeConfigDraft) {
    this.database.prepare(`
      INSERT INTO life_config_drafts (draft_id, life_id, state, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(draft_id) DO UPDATE SET
        life_id=excluded.life_id,
        state=excluded.state,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(draft.draftId, draft.lifeId, draft.state, draft.updatedAt, toJson(draft))
  }

  upsertPreviewScenario(scenario: PreviewScenario) {
    this.database.prepare(`
      INSERT INTO preview_scenarios (scenario_id, life_id, scenario_type, created_at, status, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(scenario_id) DO UPDATE SET
        life_id=excluded.life_id,
        scenario_type=excluded.scenario_type,
        created_at=excluded.created_at,
        status=excluded.status,
        data_json=excluded.data_json
    `).run(scenario.scenarioId, scenario.lifeId, scenario.scenarioType, scenario.createdAt, scenario.status, toJson(scenario))
  }

  upsertReleaseBundle(bundle: LifeReleaseBundle) {
    this.database.prepare(`
      INSERT INTO life_release_bundles (bundle_id, life_id, status, updated_at, created_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(bundle_id) DO UPDATE SET
        life_id=excluded.life_id,
        status=excluded.status,
        updated_at=excluded.updated_at,
        created_at=excluded.created_at,
        data_json=excluded.data_json
    `).run(bundle.bundleId, bundle.lifeId, bundle.status, bundle.updatedAt, bundle.createdAt, toJson(bundle))
  }

  upsertReleaseRecord(record: LifeReleaseRecord) {
    this.database.prepare(`
      INSERT INTO life_release_records (release_id, bundle_id, life_id, created_at, data_json)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(release_id) DO UPDATE SET
        bundle_id=excluded.bundle_id,
        life_id=excluded.life_id,
        created_at=excluded.created_at,
        data_json=excluded.data_json
    `).run(record.releaseId, record.bundleId, record.lifeId, record.createdAt, toJson(record))
  }

  upsertRollbackRecord(record: LifeRollbackRecord) {
    this.database.prepare(`
      INSERT INTO life_rollback_records (rollback_id, release_id, life_id, created_at, result, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(rollback_id) DO UPDATE SET
        release_id=excluded.release_id,
        life_id=excluded.life_id,
        created_at=excluded.created_at,
        result=excluded.result,
        data_json=excluded.data_json
    `).run(record.rollbackId, record.releaseId, record.lifeId, record.createdAt, record.result, toJson(record))
  }

  upsertAdminAccount(account: AdminAccount) {
    this.database.prepare(`
      INSERT INTO admin_accounts (account_id, username, status, updated_at, data_json)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(account_id) DO UPDATE SET
        username=excluded.username,
        status=excluded.status,
        updated_at=excluded.updated_at,
        data_json=excluded.data_json
    `).run(account.accountId, account.username, account.status, account.updatedAt, toJson(account))
  }

  upsertAdminSession(session: AdminSession) {
    this.database.prepare(`
      INSERT INTO admin_sessions (session_id, account_id, status, expires_at, token_hash, last_seen_at, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        account_id=excluded.account_id,
        status=excluded.status,
        expires_at=excluded.expires_at,
        token_hash=excluded.token_hash,
        last_seen_at=excluded.last_seen_at,
        data_json=excluded.data_json
    `).run(session.sessionId, session.accountId, session.status, session.expiresAt, session.tokenHash, session.lastSeenAt, toJson(session))
  }
}

export function createSqliteBackedPersistence(input: SqlitePersistenceOptions): LifeHubPersistence {
  const databaseFilePath = resolve(input.databaseFilePath)
  const store = new SqliteStore(databaseFilePath)
  store.seedDefaults(createDefaultSeedData(input))

  return {
    adminAccountRepository: {
      getById: async accountId => parseRow<AdminAccount>(
        store.database.prepare('SELECT data_json FROM admin_accounts WHERE account_id = ?').get(accountId) as { data_json: string } | undefined,
      ),
      getByUsername: async username => parseRow<AdminAccount>(
        store.database.prepare('SELECT data_json FROM admin_accounts WHERE username = ?').get(username) as { data_json: string } | undefined,
      ),
    },
    adminLifeWorkspaceStore: {
      createDraft: async (workspace) => {
        const nextWorkspace: AdminLifeWorkspace = {
          ...normalizeAdminLifeWorkspace(workspace),
          lifeConfigDraftId: workspace.lifeConfigDraftId ?? `draft-${workspace.lifeId}`,
        }
        store.upsertAdminLifeWorkspace(nextWorkspace)
        store.upsertLifeConfigDraft(toLifeConfigDraft(nextWorkspace))
        return nextWorkspace
      },
      getByLifeId: async (lifeId) => {
        const workspace = parseRow<AdminLifeWorkspace>(
          store.database.prepare('SELECT data_json FROM admin_life_workspaces WHERE life_id = ?').get(lifeId) as { data_json: string } | undefined,
        )

        return workspace ? normalizeAdminLifeWorkspace(workspace) : null
      },
      getWorkbench: async () => {
        const lives = parseRows<AdminLifeWorkspace>(
          store.database.prepare('SELECT data_json FROM admin_life_workspaces ORDER BY updated_at DESC').all() as Array<{ data_json: string }>,
        ).map(normalizeAdminLifeWorkspace).map(toAdminLifeWorkspaceSummary)
        const pendingPublishes = lives.filter(item => item.status === 'draft')
        const recentAuditLogs = parseRows<AuditLog>(
          store.database.prepare('SELECT data_json FROM audit_logs ORDER BY created_at DESC LIMIT 6').all() as Array<{ data_json: string }>,
        )

        return {
          lives,
          metrics: {
            draftCount: lives.filter(item => item.status === 'draft').length,
            onlineCount: lives.filter(item => item.isAvailable).length,
            publishedCount: lives.filter(item => item.status === 'published').length,
          },
          pendingPublishes,
          recentAuditLogs,
        }
      },
      listAll: async () => parseRows<AdminLifeWorkspace>(
        store.database.prepare('SELECT data_json FROM admin_life_workspaces ORDER BY updated_at DESC').all() as Array<{ data_json: string }>,
      ).map(normalizeAdminLifeWorkspace).map(toAdminLifeWorkspaceSummary),
      listPendingPublishes: async () => parseRows<AdminLifeWorkspace>(
        store.database.prepare(`SELECT data_json FROM admin_life_workspaces WHERE status = 'draft' ORDER BY updated_at DESC`).all() as Array<{ data_json: string }>,
      ).map(normalizeAdminLifeWorkspace).map(toAdminLifeWorkspaceSummary),
      publish: async (lifeId) => {
        const workspace = parseRow<AdminLifeWorkspace>(
          store.database.prepare('SELECT data_json FROM admin_life_workspaces WHERE life_id = ?').get(lifeId) as { data_json: string } | undefined,
        )
        if (!workspace)
          throw new Error(`Unknown life workspace: ${lifeId}`)

        const publishedAt = now()
        const publishedWorkspace: AdminLifeWorkspace = {
          ...normalizeAdminLifeWorkspace(workspace),
          lastPublishedAt: publishedAt,
          status: 'published',
          updatedAt: publishedAt,
        }
        store.upsertAdminLifeWorkspace(publishedWorkspace)
        store.upsertLifeDirectoryEntry({
          displayName: publishedWorkspace.displayName,
          isAvailable: publishedWorkspace.isAvailable,
          lifeId: publishedWorkspace.lifeId,
          summary: publishedWorkspace.summary,
        })
        store.upsertConfig({
          ...createLifeCapabilityConfig({
            configId: `cfg-${publishedWorkspace.lifeId.replace(/^life-/, '')}`,
            lifeId: publishedWorkspace.lifeId,
            profile: {
              gatewayRouteProfileId: publishedWorkspace.configDraft.gatewayRouteProfileId ?? '',
              governanceProfileId: publishedWorkspace.configDraft.governanceProfileId ?? '',
              model: publishedWorkspace.configDraft.model,
              tone: publishedWorkspace.configDraft.tone,
              voice: publishedWorkspace.configDraft.voice,
              voiceExpressionProfileId: publishedWorkspace.configDraft.voiceExpressionProfileId ?? '',
            },
            scope: 'admin-managed',
            status: 'published',
          }),
          updatedAt: publishedAt,
        })
        store.upsertSharedMemory({
          ...createSharedLifeMemory({
            content: publishedWorkspace.sharedMemoryContent,
            lifeId: publishedWorkspace.lifeId,
            memoryId: `sm-${publishedWorkspace.lifeId.replace(/^life-/, '')}-core`,
            status: 'published',
            summary: publishedWorkspace.sharedMemorySummary,
          }),
          updatedAt: publishedAt,
        })
        store.upsertLifeConfigDraft(toLifeConfigDraft(publishedWorkspace))

        return publishedWorkspace
      },
      update: async (workspace) => {
        const nextWorkspace: AdminLifeWorkspace = {
          ...normalizeAdminLifeWorkspace(workspace),
          lifeConfigDraftId: workspace.lifeConfigDraftId ?? `draft-${workspace.lifeId}`,
          updatedAt: now(),
        }
        store.upsertAdminLifeWorkspace(nextWorkspace)
        store.upsertLifeConfigDraft(toLifeConfigDraft(nextWorkspace))
        return nextWorkspace
      },
    },
    adminSessionRepository: {
      create: async (session) => {
        store.upsertAdminSession(session)
      },
      getBySessionId: async sessionId => parseRow<AdminSession>(
        store.database.prepare('SELECT data_json FROM admin_sessions WHERE session_id = ?').get(sessionId) as { data_json: string } | undefined,
      ),
      getByTokenHash: async tokenHash => parseRow<AdminSession>(
        store.database.prepare(`SELECT data_json FROM admin_sessions WHERE token_hash = ? AND status = 'active'`).get(tokenHash) as { data_json: string } | undefined,
      ),
      revoke: async (sessionId) => {
        const session = parseRow<AdminSession>(
          store.database.prepare('SELECT data_json FROM admin_sessions WHERE session_id = ?').get(sessionId) as { data_json: string } | undefined,
        )
        if (!session)
          return
        store.upsertAdminSession({
          ...session,
          lastSeenAt: now(),
          status: 'revoked',
        })
      },
      touch: async (sessionId) => {
        const session = parseRow<AdminSession>(
          store.database.prepare('SELECT data_json FROM admin_sessions WHERE session_id = ?').get(sessionId) as { data_json: string } | undefined,
        )
        if (!session)
          return
        store.upsertAdminSession({
          ...session,
          lastSeenAt: now(),
        })
      },
    },
    auditLogRepository: {
      append: async (auditLog) => {
        store.upsertAuditLog(auditLog)
      },
      listRecent: async (limit = 20) => parseRows<AuditLog>(
        store.database.prepare('SELECT data_json FROM audit_logs ORDER BY created_at DESC LIMIT ?').all(limit) as Array<{ data_json: string }>,
      ),
      listByTarget: async (targetType, targetId) => parseRows<AuditLog>(
        store.database.prepare('SELECT data_json FROM audit_logs WHERE target_type = ? AND target_id = ? ORDER BY created_at DESC').all(targetType, targetId) as Array<{ data_json: string }>,
      ),
    },
    channelIdentityRepository: {
      findUserByChannelIdentity: async (channel, channelUserId) => {
        const users = parseRows<User>(
          store.database.prepare('SELECT data_json FROM users').all() as Array<{ data_json: string }>,
        )
        return users.find(user =>
          user.channelIdentities.some(
            identity => identity.channel === channel && identity.channelUserId === channelUserId,
          ),
        ) ?? null
      },
    },
    conversationSessionRepository: {
      getBySessionId: async sessionId => parseRow<ConversationSession>(
        store.database.prepare('SELECT data_json FROM sessions WHERE session_id = ?').get(sessionId) as { data_json: string } | undefined,
      ),
      listByLifeId: async lifeId => parseRows<ConversationSession>(
        store.database.prepare('SELECT data_json FROM sessions WHERE life_id = ? ORDER BY updated_at DESC').all(lifeId) as Array<{ data_json: string }>,
      ),
      upsert: async (session) => {
        store.upsertSession(session)
      },
    },
    lifeCapabilityConfigRepository: {
      getPublishedByLifeId: async lifeId => parseRow<LifeCapabilityConfig>(
        store.database.prepare(`SELECT data_json FROM configs WHERE life_id = ? AND status = 'published' ORDER BY updated_at DESC LIMIT 1`).get(lifeId) as { data_json: string } | undefined,
      ),
      publish: async (config) => {
        store.upsertConfig({
          ...config,
          status: 'published',
          updatedAt: now(),
        })
      },
    },
    lifeConfigDraftRepository: {
      getByLifeId: async lifeId => parseRow<LifeConfigDraft>(
        store.database.prepare('SELECT data_json FROM life_config_drafts WHERE life_id = ?').get(lifeId) as { data_json: string } | undefined,
      ),
      upsert: async (draft) => {
        store.upsertLifeConfigDraft(draft)
      },
    },
    lifeDirectoryRepository: {
      getByLifeId: async lifeId => parseRow<LifeDirectoryEntry>(
        store.database.prepare('SELECT data_json FROM life_directory_entries WHERE life_id = ?').get(lifeId) as { data_json: string } | undefined,
      ),
      listVisible: async () => parseRows<LifeDirectoryEntry>(
        store.database.prepare('SELECT data_json FROM life_directory_entries WHERE is_available = 1 ORDER BY display_name ASC').all() as Array<{ data_json: string }>,
      ),
    },
    lifeReleaseRepository: {
      appendReleaseRecord: async (record) => {
        store.upsertReleaseRecord(record)
      },
      appendRollbackRecord: async (record) => {
        store.upsertRollbackRecord(record)
      },
      getBundleById: async bundleId => parseRow<LifeReleaseBundle>(
        store.database.prepare('SELECT data_json FROM life_release_bundles WHERE bundle_id = ?').get(bundleId) as { data_json: string } | undefined,
      ),
      getReleaseRecordById: async releaseId => parseRow<LifeReleaseRecord>(
        store.database.prepare('SELECT data_json FROM life_release_records WHERE release_id = ?').get(releaseId) as { data_json: string } | undefined,
      ),
      listReleaseRecordsByLifeId: async (lifeId, limit = 20) => parseRows<LifeReleaseRecord>(
        store.database.prepare('SELECT data_json FROM life_release_records WHERE life_id = ? ORDER BY created_at DESC LIMIT ?').all(lifeId, limit) as Array<{ data_json: string }>,
      ),
      listRollbackRecordsByLifeId: async (lifeId, limit = 20) => parseRows<LifeRollbackRecord>(
        store.database.prepare('SELECT data_json FROM life_rollback_records WHERE life_id = ? ORDER BY created_at DESC LIMIT ?').all(lifeId, limit) as Array<{ data_json: string }>,
      ),
      upsertBundle: async (bundle) => {
        store.upsertReleaseBundle(bundle)
      },
    },
    lifeUserRelationRepository: {
      getByRelationId: async relationId => parseRow<LifeUserRelation>(
        store.database.prepare('SELECT data_json FROM relations WHERE relation_id = ?').get(relationId) as { data_json: string } | undefined,
      ),
      getByLifeUser: async (lifeId, userId) => parseRow<LifeUserRelation>(
        store.database.prepare('SELECT data_json FROM relations WHERE life_id = ? AND user_id = ?').get(lifeId, userId) as { data_json: string } | undefined,
      ),
      listByLifeId: async lifeId => parseRows<LifeUserRelation>(
        store.database.prepare('SELECT data_json FROM relations WHERE life_id = ? ORDER BY updated_at DESC').all(lifeId) as Array<{ data_json: string }>,
      ),
      upsert: async (relation) => {
        store.upsertRelation(relation)
      },
    },
    platformConfigProfileRepository: {
      archive: async (profileId) => {
        const profile = parseRow<PlatformConfigProfile>(
          store.database.prepare('SELECT data_json FROM platform_config_profiles WHERE profile_id = ?').get(profileId) as { data_json: string } | undefined,
        )
        if (!profile)
          throw new Error(`Unknown platform config profile: ${profileId}`)
        const nextProfile: PlatformConfigProfile = {
          ...profile,
          status: 'archived',
          updatedAt: now(),
        }
        store.upsertPlatformConfigProfile(nextProfile)
        return nextProfile
      },
      getById: async profileId => parseRow<PlatformConfigProfile>(
        store.database.prepare('SELECT data_json FROM platform_config_profiles WHERE profile_id = ?').get(profileId) as { data_json: string } | undefined,
      ),
      getPublishedByKind: async profileKind => parseRows<PlatformConfigProfile>(
        store.database.prepare(`SELECT data_json FROM platform_config_profiles WHERE profile_kind = ? AND status = 'published' ORDER BY updated_at DESC`).all(profileKind) as Array<{ data_json: string }>,
      ),
      listAll: async () => parseRows<PlatformConfigProfile>(
        store.database.prepare('SELECT data_json FROM platform_config_profiles ORDER BY updated_at DESC').all() as Array<{ data_json: string }>,
      ),
      listByKind: async profileKind => parseRows<PlatformConfigProfile>(
        store.database.prepare('SELECT data_json FROM platform_config_profiles WHERE profile_kind = ? ORDER BY updated_at DESC').all(profileKind) as Array<{ data_json: string }>,
      ),
      publish: async (profileId) => {
        const profile = parseRow<PlatformConfigProfile>(
          store.database.prepare('SELECT data_json FROM platform_config_profiles WHERE profile_id = ?').get(profileId) as { data_json: string } | undefined,
        )
        if (!profile)
          throw new Error(`Unknown platform config profile: ${profileId}`)
        const nextProfile: PlatformConfigProfile = {
          ...profile,
          publishedAt: now(),
          status: 'published',
          updatedAt: now(),
        }
        store.upsertPlatformConfigProfile(nextProfile)
        return nextProfile
      },
      upsertDraft: async (profileInput) => {
        const existing = profileInput.profileId
          ? parseRow<PlatformConfigProfile>(
              store.database.prepare('SELECT data_json FROM platform_config_profiles WHERE profile_id = ?').get(profileInput.profileId) as { data_json: string } | undefined,
            )
          : null
        const nextProfile: PlatformConfigProfile = existing
          ? {
              ...existing,
              config: profileInput.config,
              label: profileInput.label,
              profileKind: profileInput.profileKind,
              providerProfileId: profileInput.providerProfileId ?? null,
              status: 'draft',
              summary: profileInput.summary,
              updatedAt: now(),
            }
          : createPlatformConfigProfile({
              config: profileInput.config,
              label: profileInput.label,
              profileId: profileInput.profileId ?? `platform-${profileInput.profileKind}-${Math.random().toString(36).slice(2, 8)}`,
              profileKind: profileInput.profileKind,
              providerProfileId: profileInput.providerProfileId ?? null,
              status: 'draft',
              summary: profileInput.summary,
            })

        store.upsertPlatformConfigProfile(nextProfile)
        return nextProfile
      },
    },
    previewScenarioRepository: {
      create: async (scenario) => {
        store.upsertPreviewScenario(scenario)
      },
      listByLifeId: async (lifeId, limit = 20) => parseRows<PreviewScenario>(
        store.database.prepare('SELECT data_json FROM preview_scenarios WHERE life_id = ? ORDER BY created_at DESC LIMIT ?').all(lifeId, limit) as Array<{ data_json: string }>,
      ),
    },
    privateLifeMemoryRepository: {
      listByLifeUser: async (lifeId, userId, limit) => {
        const memories = parseRows<PrivateLifeMemory>(
          store.database.prepare('SELECT data_json FROM private_memories WHERE life_id = ? AND user_id = ? AND status = ? ORDER BY updated_at DESC').all(lifeId, userId, 'active') as Array<{ data_json: string }>,
        )
        return typeof limit === 'number' ? memories.slice(0, limit) : memories
      },
      listByRelationId: async (relationId, limit) => {
        const memories = parseRows<PrivateLifeMemory>(
          store.database.prepare('SELECT data_json FROM private_memories WHERE relation_id = ? AND status = ? ORDER BY updated_at DESC').all(relationId, 'active') as Array<{ data_json: string }>,
        )
        return typeof limit === 'number' ? memories.slice(0, limit) : memories
      },
    },
    providerSecretProfileRepository: {
      archive: async (profileId) => {
        const profile = parseRow<ProviderSecretProfile>(
          store.database.prepare('SELECT data_json FROM provider_secret_profiles WHERE profile_id = ?').get(profileId) as { data_json: string } | undefined,
        )
        if (!profile)
          throw new Error(`Unknown provider secret profile: ${profileId}`)
        const nextProfile: ProviderSecretProfile = {
          ...profile,
          status: 'archived',
          updatedAt: now(),
        }
        store.upsertProviderSecretProfile(nextProfile)
        return nextProfile
      },
      getById: async profileId => parseRow<ProviderSecretProfile>(
        store.database.prepare('SELECT data_json FROM provider_secret_profiles WHERE profile_id = ?').get(profileId) as { data_json: string } | undefined,
      ),
      listAll: async () => parseRows<ProviderSecretProfile>(
        store.database.prepare('SELECT data_json FROM provider_secret_profiles ORDER BY updated_at DESC').all() as Array<{ data_json: string }>,
      ),
      listByType: async profileType => parseRows<ProviderSecretProfile>(
        store.database.prepare('SELECT data_json FROM provider_secret_profiles WHERE profile_type = ? ORDER BY updated_at DESC').all(profileType) as Array<{ data_json: string }>,
      ),
      publish: async (profileId) => {
        const profile = parseRow<ProviderSecretProfile>(
          store.database.prepare('SELECT data_json FROM provider_secret_profiles WHERE profile_id = ?').get(profileId) as { data_json: string } | undefined,
        )
        if (!profile)
          throw new Error(`Unknown provider secret profile: ${profileId}`)
        const nextProfile: ProviderSecretProfile = {
          ...profile,
          publishedAt: now(),
          status: 'published',
          updatedAt: now(),
        }
        store.upsertProviderSecretProfile(nextProfile)
        return nextProfile
      },
      upsertDraft: async (profileInput) => {
        const existing = profileInput.profileId
          ? parseRow<ProviderSecretProfile>(
              store.database.prepare('SELECT data_json FROM provider_secret_profiles WHERE profile_id = ?').get(profileInput.profileId) as { data_json: string } | undefined,
            )
          : null
        const existingConfig = existing
          ? decryptSecretConfig(existing.encryptedSecret, input.secretKey)
          : {}
        const preservedConfig = existing
          ? Object.fromEntries(
              [...new Set((profileInput.preserveKeys ?? []).map(key => key.trim()).filter(Boolean))]
                .flatMap((key) => {
                  const value = existingConfig[key]
                  return typeof value === 'string' ? [[key, value] as const] : []
                }),
            )
          : {}
        const nextConfig = {
          ...profileInput.config,
          ...preservedConfig,
        }
        const nextProfile: ProviderSecretProfile = existing
          ? {
              ...existing,
              encryptedSecret: encryptSecretConfig(nextConfig, input.secretKey),
              label: profileInput.label,
              maskedConfig: maskSecretConfig(nextConfig),
              profileType: profileInput.profileType,
              status: 'draft',
              summary: profileInput.summary,
              updatedAt: now(),
            }
          : createProviderSecretProfile({
              encryptedSecret: encryptSecretConfig(nextConfig, input.secretKey),
              label: profileInput.label,
              maskedConfig: maskSecretConfig(nextConfig),
              profileId: profileInput.profileId ?? `provider-${profileInput.profileType}-${Math.random().toString(36).slice(2, 8)}`,
              profileType: profileInput.profileType,
              status: 'draft',
              summary: profileInput.summary,
            })

        store.upsertProviderSecretProfile(nextProfile)
        return nextProfile
      },
    },
    sharedLifeMemoryRepository: {
      getByMemoryId: async memoryId => parseRow<SharedLifeMemory>(
        store.database.prepare('SELECT data_json FROM shared_memories WHERE memory_id = ?').get(memoryId) as { data_json: string } | undefined,
      ),
      listPublishedByLifeId: async (lifeId, limit) => {
        const memories = parseRows<SharedLifeMemory>(
          store.database.prepare(`SELECT data_json FROM shared_memories WHERE life_id = ? AND status = 'published' ORDER BY updated_at DESC`).all(lifeId) as Array<{ data_json: string }>,
        )
        return typeof limit === 'number' ? memories.slice(0, limit) : memories
      },
      publish: async (memory) => {
        store.upsertSharedMemory({
          ...memory,
          status: 'published',
          updatedAt: now(),
        })
      },
    },
  }
}

export function createFileBackedPersistence(input: { dataFilePath: string }): LifeHubPersistence {
  return createSqliteBackedPersistence({
    databaseFilePath: input.dataFilePath,
    defaultAdminPassword: 'ChangeMe123!',
    defaultAdminUsername: 'admin',
    secretKey: 'life-hub-dev-secret',
  })
}

export function createDemoReplyGenerator(): SessionReplyGenerator {
  return {
    async generateReply(input: {
      privateMemories: PrivateLifeMemory[]
      relation: LifeUserRelation | null
      request: { userMessage: string }
      sharedMemories: SharedLifeMemory[]
    }) {
      const relationLine = input.relation
        ? `我会按你们当前“${input.relation.relationshipState ?? '持续相处'}”的关系节奏来接住这段话。`
        : '我会先轻一点地接住这段话，不抢你的节奏。'
      const sharedLine = input.sharedMemories[0]?.summary
        ? `我记得这个生命的稳定设定是：${input.sharedMemories[0].summary}`
        : '我先沿着这个生命当前的稳定设定来回应你。'
      const privateLine = input.privateMemories[0]?.summary
        ? `我也记得和你相关的一点长期偏好：${input.privateMemories[0].summary}`
        : '我会先按这次对话里的信息慢慢理解你。'

      return [
        `你刚才说的是：“${input.request.userMessage}”`,
        relationLine,
        sharedLine,
        privateLine,
      ].join(' ')
    },
  }
}
