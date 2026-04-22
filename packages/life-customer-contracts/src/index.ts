import type {
  AdminAccount,
  AdminSession,
  AuditLog,
  ChannelKind,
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
import type { InferOutput } from 'valibot'

import {
  ActorRoleSchema,
  AdminAccountStatusSchema,
  AdminSessionStatusSchema,
  AuditActionSchema,
  AuditLogSchema,
  ChannelKindSchema,
  ConversationSessionSchema,
  LifeCapabilityConfigSchema,
  LifeReleaseBundleSchema,
  LifeReleaseRecordSchema,
  LifeRollbackRecordSchema,
  LifeUserRelationSchema,
  PlatformConfigProfileKindSchema,
  PlatformConfigProfileSchema,
  PreviewScenarioSchema,
  PreviewScenarioTypeSchema,
  PrivateLifeMemorySchema,
  ProviderSecretProfileSchema,
  ProviderSecretProfileTypeSchema,
  SharedLifeMemorySchema,
  UserSchema,
} from '@digital-life-capsule/life-customer-domain'
import {
  array,
  boolean,
  integer,
  maxValue,
  minLength,
  minValue,
  nullable,
  number,
  object,
  optional,
  parse,
  picklist,
  pipe,
  record,
  string,
} from 'valibot'

const NonEmptyStringSchema = pipe(string(), minLength(1))
const OptionalStringMapSchema = record(string(), string())

const AdminLifeEmotionalBaselineSchema = picklist(['warm', 'calm', 'playful', 'guarded', 'serious'])
const AdminLifeProactivitySchema = picklist(['low', 'balanced', 'high'])
const AdminLifeBoundaryStrengthSchema = picklist(['soft', 'balanced', 'firm'])
const AdminLifeResponseRhythmSchema = picklist(['concise', 'balanced', 'detailed'])
const AdminLifePersonaModeSchema = picklist(['observing', 'engaging', 'supporting', 'reflecting'])
const AdminLifePersonaStabilitySchema = picklist(['steady', 'warming', 'strained'])

export const ServiceModuleNameSchema = picklist([
  'admin',
  'identity',
  'memory',
  'relation',
  'session',
])

export const RequestContextSchema = object({
  actorRole: ActorRoleSchema,
  channel: ChannelKindSchema,
  lifeId: NonEmptyStringSchema,
  requestId: NonEmptyStringSchema,
  sessionId: NonEmptyStringSchema,
  traceId: NonEmptyStringSchema,
  userId: NonEmptyStringSchema,
})

export const LifeDirectoryEntrySchema = object({
  displayName: NonEmptyStringSchema,
  isAvailable: boolean(),
  lifeId: NonEmptyStringSchema,
  summary: NonEmptyStringSchema,
})

export const SessionTurnRequestSchema = object({
  context: RequestContextSchema,
  userMessage: NonEmptyStringSchema,
})

export const SessionTurnResponseSchema = object({
  relation: nullable(LifeUserRelationSchema),
  reply: NonEmptyStringSchema,
  session: ConversationSessionSchema,
  usedPrivateMemoryIds: array(NonEmptyStringSchema),
  usedSharedMemoryIds: array(NonEmptyStringSchema),
})

export const RelationReadRequestSchema = object({
  context: RequestContextSchema,
})

export const RelationReadResponseSchema = object({
  relation: nullable(LifeUserRelationSchema),
})

export const MemoryReadRequestSchema = object({
  context: RequestContextSchema,
  limit: optional(number()),
  query: optional(NonEmptyStringSchema),
})

export const MemoryReadResponseSchema = object({
  privateMemories: array(PrivateLifeMemorySchema),
  sharedMemories: array(SharedLifeMemorySchema),
})

export const IdentityResolveRequestSchema = object({
  channel: ChannelKindSchema,
  channelUserId: NonEmptyStringSchema,
})

export const IdentityResolveResponseSchema = object({
  bindingStatus: picklist(['bound', 'missing']),
  channel: ChannelKindSchema,
  user: nullable(UserSchema),
})

export const AdminAccountProfileSchema = object({
  accountId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  displayName: NonEmptyStringSchema,
  status: AdminAccountStatusSchema,
  updatedAt: NonEmptyStringSchema,
  username: NonEmptyStringSchema,
})

export const AdminSessionProfileSchema = object({
  accountId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  expiresAt: NonEmptyStringSchema,
  lastSeenAt: NonEmptyStringSchema,
  sessionId: NonEmptyStringSchema,
  status: AdminSessionStatusSchema,
})

export const AdminLoginRequestSchema = object({
  password: NonEmptyStringSchema,
  username: NonEmptyStringSchema,
})

export const AdminLoginResponseSchema = object({
  accessToken: NonEmptyStringSchema,
  account: AdminAccountProfileSchema,
  session: AdminSessionProfileSchema,
})

export const AdminCurrentAdminResponseSchema = object({
  account: AdminAccountProfileSchema,
  session: AdminSessionProfileSchema,
})

export const AdminLogoutResponseSchema = object({
  loggedOut: boolean(),
})

export const AdminSensitiveReadRequestSchema = object({
  action: AuditActionSchema,
  context: RequestContextSchema,
  reason: NonEmptyStringSchema,
  targetId: NonEmptyStringSchema,
  targetType: NonEmptyStringSchema,
})

export const AdminSensitiveReadResponseSchema = object({
  auditLog: AuditLogSchema,
  canRead: boolean(),
})

export const AdminPublishConfigRequestSchema = object({
  config: LifeCapabilityConfigSchema,
  context: RequestContextSchema,
  reason: NonEmptyStringSchema,
})

export const AdminPublishConfigResponseSchema = object({
  auditLog: AuditLogSchema,
  published: boolean(),
})

export const AdminLifeStatusSchema = picklist([
  'draft',
  'published',
])

export const AdminLifeConfigDraftSchema = object({
  gatewayRouteProfileId: optional(nullable(NonEmptyStringSchema)),
  governanceProfileId: optional(nullable(NonEmptyStringSchema)),
  model: NonEmptyStringSchema,
  tone: NonEmptyStringSchema,
  voice: NonEmptyStringSchema,
  voiceExpressionProfileId: optional(nullable(NonEmptyStringSchema)),
})

export const AdminLifeIdentitySchema = object({
  genderExpression: string(),
  identityTags: array(string()),
  pronouns: string(),
  selfName: NonEmptyStringSchema,
  speciesExpression: string(),
  userName: NonEmptyStringSchema,
})

export const AdminLifePersonaSchema = object({
  boundaryStrength: AdminLifeBoundaryStrengthSchema,
  communicationStyle: string(),
  coreTraits: array(string()),
  emotionalBaseline: AdminLifeEmotionalBaselineSchema,
  expressionGuidelines: string(),
  proactivity: AdminLifeProactivitySchema,
  responseRhythm: AdminLifeResponseRhythmSchema,
  valueAnchors: array(string()),
})

export const AdminLifeSelfModelSchema = object({
  existenceStatement: string(),
  nonNegotiables: array(string()),
  preferredTopics: array(string()),
  roleToUser: string(),
})

export const AdminLifePersonaStateSchema = object({
  mode: AdminLifePersonaModeSchema,
  reason: string(),
  stability: AdminLifePersonaStabilitySchema,
  updatedAt: NonEmptyStringSchema,
})

export const AdminLifePersonaGovernanceSchema = object({
  autoCorrectionCooldownHours: pipe(number(), integer(), minValue(0)),
  autoCorrectionCount: pipe(number(), integer(), minValue(0)),
  autoCorrectionEnabled: boolean(),
  lastAutoCorrectionAt: optional(string()),
  lastAutoCorrectionFingerprint: optional(string()),
  lastAutoCorrectionSummary: optional(string()),
  pendingCorrectionFingerprint: optional(string()),
  pendingCorrectionSuggestedAt: optional(string()),
  pendingCorrectionSummary: optional(string()),
})

export const AdminProactiveInteractionTaskTriggerSchema = picklist([
  'session-reopen',
  'memory-follow-up',
  'scheduled-check-in',
  'cold-start',
  'digest-follow-up',
  'timeline-check-in',
])

export const AdminLifeProactiveSettingsSchema = object({
  allowedTriggers: array(AdminProactiveInteractionTaskTriggerSchema),
  enabled: boolean(),
})

export const AdminLifeSpeechProviderSchema = picklist([
  'openai-compatible',
])

export const AdminLifeSpeechFormatSchema = picklist([
  'mp3',
  'opus',
  'wav',
])

export const AdminLifeSpeechSettingsSchema = object({
  autoPlayAssistant: boolean(),
  enabled: boolean(),
  format: AdminLifeSpeechFormatSchema,
  model: string(),
  provider: AdminLifeSpeechProviderSchema,
  rate: number(),
  voice: string(),
})

export const AdminLifeVoicePackSourceTypeSchema = picklist([
  'builtin',
  'provider-reference',
  'user-imported',
])

export const AdminLifeVoicePackSampleSchema = object({
  assetId: NonEmptyStringSchema,
  fileName: NonEmptyStringSchema,
  importedAt: NonEmptyStringSchema,
  mimeType: NonEmptyStringSchema,
  sampleId: NonEmptyStringSchema,
  sizeBytes: pipe(number(), minValue(0)),
})

export const AdminLifeVoicePackSummarySchema = object({
  assetPackageId: string(),
  createdAt: NonEmptyStringSchema,
  description: string(),
  language: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  model: string(),
  name: NonEmptyStringSchema,
  previewText: string(),
  primarySampleId: string(),
  provider: AdminLifeSpeechProviderSchema,
  rate: number(),
  sample: optional(AdminLifeVoicePackSampleSchema),
  sortOrder: pipe(number(), integer(), minValue(0)),
  sourceType: AdminLifeVoicePackSourceTypeSchema,
  updatedAt: NonEmptyStringSchema,
  voiceId: NonEmptyStringSchema,
  voicePackId: NonEmptyStringSchema,
})

export const AdminLifeVoiceAssetPackageSourceTypeSchema = picklist([
  'imported-package',
  'local-package',
  'sample-import',
])

export const AdminLifeVoiceAssetPackageSampleSummarySchema = object({
  assetId: NonEmptyStringSchema,
  fileName: NonEmptyStringSchema,
  importedAt: NonEmptyStringSchema,
  isPrimary: boolean(),
  mimeType: NonEmptyStringSchema,
  sampleId: NonEmptyStringSchema,
  sizeBytes: pipe(number(), minValue(0)),
  voicePackId: NonEmptyStringSchema,
  voicePackName: NonEmptyStringSchema,
})

export const AdminLifeVoiceAssetPackageSummarySchema = object({
  assetIds: array(NonEmptyStringSchema),
  assetPackageId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  description: string(),
  lifeId: NonEmptyStringSchema,
  linkedVoicePackIds: array(NonEmptyStringSchema),
  linkedVoicePackNames: array(NonEmptyStringSchema),
  name: NonEmptyStringSchema,
  primarySampleId: string(),
  sampleCount: pipe(number(), integer(), minValue(0)),
  samples: array(AdminLifeVoiceAssetPackageSampleSummarySchema),
  sourceType: AdminLifeVoiceAssetPackageSourceTypeSchema,
  updatedAt: NonEmptyStringSchema,
})

export const AdminLifeInteractionGovernanceSummarySchema = object({
  allowedProactiveTriggers: array(AdminProactiveInteractionTaskTriggerSchema),
  bufferMode: picklist(['none', 'repair', 'boundary', 'cooldown']),
  eventTypes: array(string()),
  inertiaHours: pipe(number(), minValue(0)),
  intimacyCap: picklist(['hold', 'slow', 'normal']),
  irreversibleTraceWeight: pipe(number(), minValue(0), maxValue(1)),
  refusalMode: picklist(['none', 'soft', 'firm']),
  riskLevel: picklist(['low', 'medium', 'high']),
  summary: string(),
  suppressedProactiveTriggers: array(AdminProactiveInteractionTaskTriggerSchema),
  updatedAt: NonEmptyStringSchema,
})

export const AdminLifeInterpretationSummarySchema = object({
  actionBiases: array(string()),
  emotionalImplications: array(string()),
  summary: string(),
  topHypothesisKinds: array(string()),
  uncertaintyLevel: picklist(['low', 'medium', 'high']),
  updatedAt: NonEmptyStringSchema,
})

export const AdminLifeWorkspaceSummarySchema = object({
  displayName: NonEmptyStringSchema,
  hasConfigDraft: boolean(),
  hasSharedMemoryDraft: boolean(),
  isAvailable: boolean(),
  lastPublishedAt: optional(nullable(NonEmptyStringSchema)),
  lifeId: NonEmptyStringSchema,
  status: AdminLifeStatusSchema,
  summary: NonEmptyStringSchema,
  updatedAt: NonEmptyStringSchema,
})

export const AdminLifeWorkspaceSchema = object({
  activeVoicePackId: optional(nullable(NonEmptyStringSchema)),
  configDraft: AdminLifeConfigDraftSchema,
  createdAt: NonEmptyStringSchema,
  displayName: NonEmptyStringSchema,
  identity: AdminLifeIdentitySchema,
  identitySummary: NonEmptyStringSchema,
  isAvailable: boolean(),
  lastPublishedAt: optional(nullable(NonEmptyStringSchema)),
  lifeConfigDraftId: optional(nullable(NonEmptyStringSchema)),
  lifeId: NonEmptyStringSchema,
  interactionGovernance: optional(AdminLifeInteractionGovernanceSummarySchema),
  persona: AdminLifePersonaSchema,
  personaState: AdminLifePersonaStateSchema,
  personaGovernance: AdminLifePersonaGovernanceSchema,
  proactiveSettings: AdminLifeProactiveSettingsSchema,
  // 共享记忆在草稿态允许为空，进入预览/发布前再由服务层收紧。
  sharedMemoryContent: string(),
  sharedMemorySummary: string(),
  selfModel: AdminLifeSelfModelSchema,
  speechSettings: AdminLifeSpeechSettingsSchema,
  status: AdminLifeStatusSchema,
  styleSummary: NonEmptyStringSchema,
  summary: NonEmptyStringSchema,
  interpretationSummary: optional(AdminLifeInterpretationSummarySchema),
  updatedAt: NonEmptyStringSchema,
  voiceAssetPackages: array(AdminLifeVoiceAssetPackageSummarySchema),
  voicePacks: array(AdminLifeVoicePackSummarySchema),
})

export const AdminWorkbenchResponseSchema = object({
  lives: array(AdminLifeWorkspaceSummarySchema),
  metrics: object({
    draftCount: number(),
    onlineCount: number(),
    publishedCount: number(),
  }),
  pendingPublishes: array(AdminLifeWorkspaceSummarySchema),
  recentAuditLogs: array(AuditLogSchema),
})

export const AdminCreateLifeWorkspaceRequestSchema = object({
  context: RequestContextSchema,
  life: object({
    activeVoicePackId: optional(nullable(NonEmptyStringSchema)),
    configDraft: optional(AdminLifeConfigDraftSchema),
    displayName: NonEmptyStringSchema,
    identity: optional(AdminLifeIdentitySchema),
    identitySummary: NonEmptyStringSchema,
    lifeId: NonEmptyStringSchema,
    persona: optional(AdminLifePersonaSchema),
    personaGovernance: optional(AdminLifePersonaGovernanceSchema),
    proactiveSettings: optional(AdminLifeProactiveSettingsSchema),
    selfModel: optional(AdminLifeSelfModelSchema),
    speechSettings: optional(AdminLifeSpeechSettingsSchema),
    styleSummary: NonEmptyStringSchema,
    summary: NonEmptyStringSchema,
    voicePacks: optional(array(AdminLifeVoicePackSummarySchema)),
  }),
  reason: NonEmptyStringSchema,
})

export const AdminUpdateLifeWorkspaceRequestSchema = object({
  context: RequestContextSchema,
  life: AdminLifeWorkspaceSchema,
  reason: NonEmptyStringSchema,
})

export const AdminUpsertLifeWorkspaceResponseSchema = object({
  auditLog: AuditLogSchema,
  workspace: AdminLifeWorkspaceSchema,
})

export const AdminPublishLifeWorkspaceRequestSchema = object({
  bundleId: optional(nullable(NonEmptyStringSchema)),
  context: RequestContextSchema,
  lifeId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
})

export const AdminPublishLifeWorkspaceResponseSchema = object({
  auditLog: AuditLogSchema,
  published: boolean(),
  releaseRecord: optional(nullable(LifeReleaseRecordSchema)),
  workspace: AdminLifeWorkspaceSchema,
})

export const AdminRelationDetailResponseSchema = object({
  auditLogs: array(AuditLogSchema),
  privateMemories: array(PrivateLifeMemorySchema),
  relation: nullable(LifeUserRelationSchema),
})

export const AdminProactiveMessageRecordSchema = object({
  operatorNote: optional(string()),
  recommendedAction: NonEmptyStringSchema,
  relationId: NonEmptyStringSchema,
  relationshipState: optional(NonEmptyStringSchema),
  suggestedPacing: NonEmptyStringSchema,
  userId: NonEmptyStringSchema,
})

export const AdminUpdateProactiveMessageRequestSchema = object({
  context: RequestContextSchema,
  operatorNote: optional(string()),
  reason: NonEmptyStringSchema,
  relationId: NonEmptyStringSchema,
  suggestedPacing: NonEmptyStringSchema,
})

export const AdminUpdateProactiveMessageResponseSchema = object({
  auditLog: AuditLogSchema,
  record: AdminProactiveMessageRecordSchema,
})

export const AdminProviderSecretDraftInputSchema = object({
  configJson: NonEmptyStringSchema,
  label: NonEmptyStringSchema,
  preserveKeys: optional(array(NonEmptyStringSchema)),
  profileId: optional(nullable(NonEmptyStringSchema)),
  profileType: ProviderSecretProfileTypeSchema,
  summary: NonEmptyStringSchema,
})

export const AdminUpsertProviderSecretProfileRequestSchema = object({
  context: RequestContextSchema,
  profile: AdminProviderSecretDraftInputSchema,
  reason: NonEmptyStringSchema,
})

export const AdminUpsertProviderSecretProfileResponseSchema = object({
  auditLog: AuditLogSchema,
  profile: ProviderSecretProfileSchema,
})

export const AdminPublishProviderSecretProfileRequestSchema = object({
  context: RequestContextSchema,
  profileId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
})

export const AdminPublishProviderSecretProfileResponseSchema = object({
  auditLog: AuditLogSchema,
  profile: ProviderSecretProfileSchema,
})

export const AdminArchiveProviderSecretProfileRequestSchema = object({
  context: RequestContextSchema,
  profileId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
})

export const AdminArchiveProviderSecretProfileResponseSchema = object({
  auditLog: AuditLogSchema,
  profile: ProviderSecretProfileSchema,
})

export const AdminPlatformConfigDraftInputSchema = object({
  config: OptionalStringMapSchema,
  label: NonEmptyStringSchema,
  profileId: optional(nullable(NonEmptyStringSchema)),
  profileKind: PlatformConfigProfileKindSchema,
  providerProfileId: optional(nullable(NonEmptyStringSchema)),
  summary: NonEmptyStringSchema,
})

export const AdminUpsertPlatformConfigProfileRequestSchema = object({
  context: RequestContextSchema,
  profile: AdminPlatformConfigDraftInputSchema,
  reason: NonEmptyStringSchema,
})

export const AdminUpsertPlatformConfigProfileResponseSchema = object({
  auditLog: AuditLogSchema,
  profile: PlatformConfigProfileSchema,
})

export const AdminPublishPlatformConfigProfileRequestSchema = object({
  context: RequestContextSchema,
  profileId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
})

export const AdminPublishPlatformConfigProfileResponseSchema = object({
  auditLog: AuditLogSchema,
  profile: PlatformConfigProfileSchema,
})

export const AdminArchivePlatformConfigProfileRequestSchema = object({
  context: RequestContextSchema,
  profileId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
})

export const AdminArchivePlatformConfigProfileResponseSchema = object({
  auditLog: AuditLogSchema,
  profile: PlatformConfigProfileSchema,
})

export const AdminLifePreviewRequestSchema = object({
  context: RequestContextSchema,
  lifeId: NonEmptyStringSchema,
  message: optional(string()),
  reason: NonEmptyStringSchema,
  relationId: optional(nullable(NonEmptyStringSchema)),
  scenarioType: PreviewScenarioTypeSchema,
  userId: optional(nullable(NonEmptyStringSchema)),
})

export const AdminLifePreviewResponseSchema = object({
  auditLog: AuditLogSchema,
  bundle: LifeReleaseBundleSchema,
  lifeCardSummary: NonEmptyStringSchema,
  lifeCardTitle: NonEmptyStringSchema,
  preview: PreviewScenarioSchema,
  proactiveMessage: optional(nullable(NonEmptyStringSchema)),
  sessionReply: optional(nullable(NonEmptyStringSchema)),
})

export const AdminGenerateReleaseBundleRequestSchema = object({
  context: RequestContextSchema,
  lifeId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
})

export const AdminGenerateReleaseBundleResponseSchema = object({
  auditLog: AuditLogSchema,
  bundle: LifeReleaseBundleSchema,
  diffJson: NonEmptyStringSchema,
})

export const AdminRollbackLifeRequestSchema = object({
  context: RequestContextSchema,
  lifeId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
  releaseId: NonEmptyStringSchema,
})

export const AdminRollbackLifeResponseSchema = object({
  auditLog: AuditLogSchema,
  rollbackRecord: LifeRollbackRecordSchema,
  workspace: AdminLifeWorkspaceSchema,
})

export type ServiceModuleName = InferOutput<typeof ServiceModuleNameSchema>
export type RequestContext = InferOutput<typeof RequestContextSchema>
export type LifeDirectoryEntry = InferOutput<typeof LifeDirectoryEntrySchema>
export type SessionTurnRequest = InferOutput<typeof SessionTurnRequestSchema>
export type SessionTurnResponse = InferOutput<typeof SessionTurnResponseSchema>
export type RelationReadRequest = InferOutput<typeof RelationReadRequestSchema>
export type RelationReadResponse = InferOutput<typeof RelationReadResponseSchema>
export type MemoryReadRequest = InferOutput<typeof MemoryReadRequestSchema>
export type MemoryReadResponse = InferOutput<typeof MemoryReadResponseSchema>
export type IdentityResolveRequest = InferOutput<typeof IdentityResolveRequestSchema>
export type IdentityResolveResponse = InferOutput<typeof IdentityResolveResponseSchema>
export type AdminAccountProfile = InferOutput<typeof AdminAccountProfileSchema>
export type AdminSessionProfile = InferOutput<typeof AdminSessionProfileSchema>
export type AdminLoginRequest = InferOutput<typeof AdminLoginRequestSchema>
export type AdminLoginResponse = InferOutput<typeof AdminLoginResponseSchema>
export type AdminCurrentAdminResponse = InferOutput<typeof AdminCurrentAdminResponseSchema>
export type AdminLogoutResponse = InferOutput<typeof AdminLogoutResponseSchema>
export type AdminSensitiveReadRequest = InferOutput<typeof AdminSensitiveReadRequestSchema>
export type AdminSensitiveReadResponse = InferOutput<typeof AdminSensitiveReadResponseSchema>
export type AdminPublishConfigRequest = InferOutput<typeof AdminPublishConfigRequestSchema>
export type AdminPublishConfigResponse = InferOutput<typeof AdminPublishConfigResponseSchema>
export type AdminLifeStatus = InferOutput<typeof AdminLifeStatusSchema>
export type AdminLifeConfigDraft = InferOutput<typeof AdminLifeConfigDraftSchema>
export type AdminLifeIdentity = InferOutput<typeof AdminLifeIdentitySchema>
export type AdminLifePersona = InferOutput<typeof AdminLifePersonaSchema>
export type AdminLifeSelfModel = InferOutput<typeof AdminLifeSelfModelSchema>
export type AdminLifePersonaState = InferOutput<typeof AdminLifePersonaStateSchema>
export type AdminLifePersonaGovernance = InferOutput<typeof AdminLifePersonaGovernanceSchema>
export type AdminProactiveInteractionTaskTrigger = InferOutput<typeof AdminProactiveInteractionTaskTriggerSchema>
export type AdminLifeProactiveSettings = InferOutput<typeof AdminLifeProactiveSettingsSchema>
export type AdminLifeSpeechProvider = InferOutput<typeof AdminLifeSpeechProviderSchema>
export type AdminLifeSpeechFormat = InferOutput<typeof AdminLifeSpeechFormatSchema>
export type AdminLifeSpeechSettings = InferOutput<typeof AdminLifeSpeechSettingsSchema>
export type AdminLifeVoicePackSourceType = InferOutput<typeof AdminLifeVoicePackSourceTypeSchema>
export type AdminLifeVoicePackSample = InferOutput<typeof AdminLifeVoicePackSampleSchema>
export type AdminLifeVoicePackSummary = InferOutput<typeof AdminLifeVoicePackSummarySchema>
export type AdminLifeVoiceAssetPackageSourceType = InferOutput<typeof AdminLifeVoiceAssetPackageSourceTypeSchema>
export type AdminLifeVoiceAssetPackageSampleSummary = InferOutput<typeof AdminLifeVoiceAssetPackageSampleSummarySchema>
export type AdminLifeVoiceAssetPackageSummary = InferOutput<typeof AdminLifeVoiceAssetPackageSummarySchema>
export type AdminLifeInteractionGovernanceSummary = InferOutput<typeof AdminLifeInteractionGovernanceSummarySchema>
export type AdminLifeInterpretationSummary = InferOutput<typeof AdminLifeInterpretationSummarySchema>
export type AdminLifeWorkspaceSummary = InferOutput<typeof AdminLifeWorkspaceSummarySchema>
export type AdminLifeWorkspace = InferOutput<typeof AdminLifeWorkspaceSchema>
export type AdminWorkbenchResponse = InferOutput<typeof AdminWorkbenchResponseSchema>
export type AdminCreateLifeWorkspaceRequest = InferOutput<typeof AdminCreateLifeWorkspaceRequestSchema>
export type AdminUpdateLifeWorkspaceRequest = InferOutput<typeof AdminUpdateLifeWorkspaceRequestSchema>
export type AdminUpsertLifeWorkspaceResponse = InferOutput<typeof AdminUpsertLifeWorkspaceResponseSchema>
export type AdminPublishLifeWorkspaceRequest = InferOutput<typeof AdminPublishLifeWorkspaceRequestSchema>
export type AdminPublishLifeWorkspaceResponse = InferOutput<typeof AdminPublishLifeWorkspaceResponseSchema>
export type AdminRelationDetailResponse = InferOutput<typeof AdminRelationDetailResponseSchema>
export type AdminProactiveMessageRecord = InferOutput<typeof AdminProactiveMessageRecordSchema>
export type AdminUpdateProactiveMessageRequest = InferOutput<typeof AdminUpdateProactiveMessageRequestSchema>
export type AdminUpdateProactiveMessageResponse = InferOutput<typeof AdminUpdateProactiveMessageResponseSchema>
export type AdminProviderSecretDraftInput = InferOutput<typeof AdminProviderSecretDraftInputSchema>
export type AdminUpsertProviderSecretProfileRequest = InferOutput<typeof AdminUpsertProviderSecretProfileRequestSchema>
export type AdminUpsertProviderSecretProfileResponse = InferOutput<typeof AdminUpsertProviderSecretProfileResponseSchema>
export type AdminPublishProviderSecretProfileRequest = InferOutput<typeof AdminPublishProviderSecretProfileRequestSchema>
export type AdminPublishProviderSecretProfileResponse = InferOutput<typeof AdminPublishProviderSecretProfileResponseSchema>
export type AdminArchiveProviderSecretProfileRequest = InferOutput<typeof AdminArchiveProviderSecretProfileRequestSchema>
export type AdminArchiveProviderSecretProfileResponse = InferOutput<typeof AdminArchiveProviderSecretProfileResponseSchema>
export type AdminPlatformConfigDraftInput = InferOutput<typeof AdminPlatformConfigDraftInputSchema>
export type AdminUpsertPlatformConfigProfileRequest = InferOutput<typeof AdminUpsertPlatformConfigProfileRequestSchema>
export type AdminUpsertPlatformConfigProfileResponse = InferOutput<typeof AdminUpsertPlatformConfigProfileResponseSchema>
export type AdminPublishPlatformConfigProfileRequest = InferOutput<typeof AdminPublishPlatformConfigProfileRequestSchema>
export type AdminPublishPlatformConfigProfileResponse = InferOutput<typeof AdminPublishPlatformConfigProfileResponseSchema>
export type AdminArchivePlatformConfigProfileRequest = InferOutput<typeof AdminArchivePlatformConfigProfileRequestSchema>
export type AdminArchivePlatformConfigProfileResponse = InferOutput<typeof AdminArchivePlatformConfigProfileResponseSchema>
export type AdminLifePreviewRequest = InferOutput<typeof AdminLifePreviewRequestSchema>
export type AdminLifePreviewResponse = InferOutput<typeof AdminLifePreviewResponseSchema>
export type AdminGenerateReleaseBundleRequest = InferOutput<typeof AdminGenerateReleaseBundleRequestSchema>
export type AdminGenerateReleaseBundleResponse = InferOutput<typeof AdminGenerateReleaseBundleResponseSchema>
export type AdminRollbackLifeRequest = InferOutput<typeof AdminRollbackLifeRequestSchema>
export type AdminRollbackLifeResponse = InferOutput<typeof AdminRollbackLifeResponseSchema>

export interface LifeDirectoryRepository {
  getByLifeId: (lifeId: string) => Promise<LifeDirectoryEntry | null>
  listVisible: (userId: string) => Promise<LifeDirectoryEntry[]>
}

export interface ChannelIdentityRepository {
  findUserByChannelIdentity: (channel: ChannelKind, channelUserId: string) => Promise<User | null>
}

export interface LifeUserRelationRepository {
  getByRelationId: (relationId: string) => Promise<LifeUserRelation | null>
  getByLifeUser: (lifeId: string, userId: string) => Promise<LifeUserRelation | null>
  listByLifeId: (lifeId: string) => Promise<LifeUserRelation[]>
  upsert: (relation: LifeUserRelation) => Promise<void>
}

export interface SharedLifeMemoryRepository {
  getByMemoryId: (memoryId: string) => Promise<SharedLifeMemory | null>
  listPublishedByLifeId: (lifeId: string, limit?: number) => Promise<SharedLifeMemory[]>
  publish: (memory: SharedLifeMemory) => Promise<void>
}

export interface PrivateLifeMemoryRepository {
  listByLifeUser: (lifeId: string, userId: string, limit?: number) => Promise<PrivateLifeMemory[]>
  listByRelationId: (relationId: string, limit?: number) => Promise<PrivateLifeMemory[]>
}

export interface ConversationSessionRepository {
  getBySessionId: (sessionId: string) => Promise<ConversationSession | null>
  listByLifeId: (lifeId: string) => Promise<ConversationSession[]>
  upsert: (session: ConversationSession) => Promise<void>
}

export interface LifeCapabilityConfigRepository {
  getPublishedByLifeId: (lifeId: string) => Promise<LifeCapabilityConfig | null>
  publish: (config: LifeCapabilityConfig) => Promise<void>
}

export interface ProviderSecretProfileRepository {
  archive: (profileId: string) => Promise<ProviderSecretProfile>
  getById: (profileId: string) => Promise<ProviderSecretProfile | null>
  listAll: () => Promise<ProviderSecretProfile[]>
  listByType: (profileType: ProviderSecretProfile['profileType']) => Promise<ProviderSecretProfile[]>
  publish: (profileId: string) => Promise<ProviderSecretProfile>
  upsertDraft: (input: {
    config: Record<string, string>
    label: string
    preserveKeys?: string[]
    profileId?: string | null
    profileType: ProviderSecretProfile['profileType']
    summary: string
  }) => Promise<ProviderSecretProfile>
}

export interface PlatformConfigProfileRepository {
  archive: (profileId: string) => Promise<PlatformConfigProfile>
  getById: (profileId: string) => Promise<PlatformConfigProfile | null>
  getPublishedByKind: (profileKind: PlatformConfigProfile['profileKind']) => Promise<PlatformConfigProfile[]>
  listAll: () => Promise<PlatformConfigProfile[]>
  listByKind: (profileKind: PlatformConfigProfile['profileKind']) => Promise<PlatformConfigProfile[]>
  publish: (profileId: string) => Promise<PlatformConfigProfile>
  upsertDraft: (input: {
    config: Record<string, string>
    label: string
    profileId?: string | null
    profileKind: PlatformConfigProfile['profileKind']
    providerProfileId?: string | null
    summary: string
  }) => Promise<PlatformConfigProfile>
}

export interface LifeConfigDraftRepository {
  getByLifeId: (lifeId: string) => Promise<LifeConfigDraft | null>
  upsert: (draft: LifeConfigDraft) => Promise<void>
}

export interface PreviewScenarioRepository {
  create: (scenario: PreviewScenario) => Promise<void>
  listByLifeId: (lifeId: string, limit?: number) => Promise<PreviewScenario[]>
}

export interface LifeReleaseRepository {
  appendReleaseRecord: (record: LifeReleaseRecord) => Promise<void>
  appendRollbackRecord: (record: LifeRollbackRecord) => Promise<void>
  getBundleById: (bundleId: string) => Promise<LifeReleaseBundle | null>
  getReleaseRecordById: (releaseId: string) => Promise<LifeReleaseRecord | null>
  listReleaseRecordsByLifeId: (lifeId: string, limit?: number) => Promise<LifeReleaseRecord[]>
  listRollbackRecordsByLifeId: (lifeId: string, limit?: number) => Promise<LifeRollbackRecord[]>
  upsertBundle: (bundle: LifeReleaseBundle) => Promise<void>
}

export interface AdminAccountRepository {
  getById: (accountId: string) => Promise<AdminAccount | null>
  getByUsername: (username: string) => Promise<AdminAccount | null>
}

export interface AdminSessionRepository {
  create: (session: AdminSession) => Promise<void>
  getBySessionId: (sessionId: string) => Promise<AdminSession | null>
  getByTokenHash: (tokenHash: string) => Promise<AdminSession | null>
  revoke: (sessionId: string) => Promise<void>
  touch: (sessionId: string) => Promise<void>
}

export interface AuditLogRepository {
  append: (auditLog: AuditLog) => Promise<void>
  listRecent: (limit?: number) => Promise<AuditLog[]>
  listByTarget: (targetType: string, targetId: string) => Promise<AuditLog[]>
}

export interface SessionReplyGenerator {
  generateReply: (input: {
    privateMemories: PrivateLifeMemory[]
    relation: LifeUserRelation | null
    request: SessionTurnRequest
    sharedMemories: SharedLifeMemory[]
  }) => Promise<string>
}

export interface LifeHubModuleContract {
  module: ServiceModuleName
  summary: string
}

export const LIFE_HUB_MODULE_CONTRACTS: LifeHubModuleContract[] = [
  { module: 'session', summary: '统一会话入口与回复编排' },
  { module: 'relation', summary: '关系读取与关系摘要承载' },
  { module: 'memory', summary: '共享/私有记忆读取边界' },
  { module: 'identity', summary: '渠道身份映射到统一平台账号' },
  { module: 'admin', summary: '后台认证、配置中台、发布闭环与审计' },
]

export function createRequestContext(input: RequestContext): RequestContext {
  return parse(RequestContextSchema, input)
}

export function parseSessionTurnRequest(input: SessionTurnRequest): SessionTurnRequest {
  return parse(SessionTurnRequestSchema, input)
}

export function parseRelationReadRequest(input: RelationReadRequest): RelationReadRequest {
  return parse(RelationReadRequestSchema, input)
}

export function parseMemoryReadRequest(input: MemoryReadRequest): MemoryReadRequest {
  return parse(MemoryReadRequestSchema, input)
}

export function parseIdentityResolveRequest(input: IdentityResolveRequest): IdentityResolveRequest {
  return parse(IdentityResolveRequestSchema, input)
}

export function parseAdminLoginRequest(input: AdminLoginRequest): AdminLoginRequest {
  return parse(AdminLoginRequestSchema, input)
}

export function parseAdminSensitiveReadRequest(input: AdminSensitiveReadRequest): AdminSensitiveReadRequest {
  return parse(AdminSensitiveReadRequestSchema, input)
}

export function parseAdminPublishConfigRequest(input: AdminPublishConfigRequest): AdminPublishConfigRequest {
  return parse(AdminPublishConfigRequestSchema, input)
}

export function parseAdminCreateLifeWorkspaceRequest(input: AdminCreateLifeWorkspaceRequest): AdminCreateLifeWorkspaceRequest {
  return parse(AdminCreateLifeWorkspaceRequestSchema, input)
}

export function parseAdminUpdateLifeWorkspaceRequest(input: AdminUpdateLifeWorkspaceRequest): AdminUpdateLifeWorkspaceRequest {
  return parse(AdminUpdateLifeWorkspaceRequestSchema, input)
}

export function parseAdminPublishLifeWorkspaceRequest(input: AdminPublishLifeWorkspaceRequest): AdminPublishLifeWorkspaceRequest {
  return parse(AdminPublishLifeWorkspaceRequestSchema, input)
}

export function parseAdminUpdateProactiveMessageRequest(input: AdminUpdateProactiveMessageRequest): AdminUpdateProactiveMessageRequest {
  return parse(AdminUpdateProactiveMessageRequestSchema, input)
}

export function parseAdminUpsertProviderSecretProfileRequest(input: AdminUpsertProviderSecretProfileRequest): AdminUpsertProviderSecretProfileRequest {
  return parse(AdminUpsertProviderSecretProfileRequestSchema, input)
}

export function parseAdminPublishProviderSecretProfileRequest(input: AdminPublishProviderSecretProfileRequest): AdminPublishProviderSecretProfileRequest {
  return parse(AdminPublishProviderSecretProfileRequestSchema, input)
}

export function parseAdminArchiveProviderSecretProfileRequest(input: AdminArchiveProviderSecretProfileRequest): AdminArchiveProviderSecretProfileRequest {
  return parse(AdminArchiveProviderSecretProfileRequestSchema, input)
}

export function parseAdminUpsertPlatformConfigProfileRequest(input: AdminUpsertPlatformConfigProfileRequest): AdminUpsertPlatformConfigProfileRequest {
  return parse(AdminUpsertPlatformConfigProfileRequestSchema, input)
}

export function parseAdminPublishPlatformConfigProfileRequest(input: AdminPublishPlatformConfigProfileRequest): AdminPublishPlatformConfigProfileRequest {
  return parse(AdminPublishPlatformConfigProfileRequestSchema, input)
}

export function parseAdminArchivePlatformConfigProfileRequest(input: AdminArchivePlatformConfigProfileRequest): AdminArchivePlatformConfigProfileRequest {
  return parse(AdminArchivePlatformConfigProfileRequestSchema, input)
}

export function parseAdminLifePreviewRequest(input: AdminLifePreviewRequest): AdminLifePreviewRequest {
  return parse(AdminLifePreviewRequestSchema, input)
}

export function parseAdminGenerateReleaseBundleRequest(input: AdminGenerateReleaseBundleRequest): AdminGenerateReleaseBundleRequest {
  return parse(AdminGenerateReleaseBundleRequestSchema, input)
}

export function parseAdminRollbackLifeRequest(input: AdminRollbackLifeRequest): AdminRollbackLifeRequest {
  return parse(AdminRollbackLifeRequestSchema, input)
}
