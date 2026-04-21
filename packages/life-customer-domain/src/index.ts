import type { InferOutput } from 'valibot'

import {
  array,
  boolean,
  maxLength,
  minLength,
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
const TimestampSchema = pipe(string(), minLength(1))
const ShortTextSchema = pipe(string(), minLength(1), maxLength(200))
const OptionalStringMapSchema = record(string(), string())

export const ChannelKindSchema = picklist([
  'desktop',
  'service',
  'web',
  'wechat-miniapp',
])

export const UserStatusSchema = picklist([
  'active',
  'deleted',
  'pending',
  'suspended',
])

export const RelationStatusSchema = picklist([
  'active',
  'archived',
  'new',
  'paused',
])

export const SharedMemoryStatusSchema = picklist([
  'archived',
  'draft',
  'published',
])

export const PrivateMemoryStatusSchema = picklist([
  'active',
  'archived',
  'suppressed',
])

export const PrivateMemoryRetentionSchema = picklist([
  'long-term',
  'session',
  'working',
])

export const ConfigStatusSchema = picklist([
  'archived',
  'draft',
  'published',
])

export const VersionStatusSchema = picklist([
  'archived',
  'draft',
  'published',
])

export const SessionStatusSchema = picklist([
  'active',
  'archived',
  'closed',
])

export const AuditActionSchema = picklist([
  'approve',
  'archive',
  'bind-channel-identity',
  'create',
  'login',
  'logout',
  'preview',
  'publish',
  'read-sensitive',
  'rollback',
  'toggle-availability',
  'unbind-channel-identity',
  'update',
])

export const ActorRoleSchema = picklist([
  'platform-admin',
  'platform-operator',
  'system',
  'user',
])

export const ProviderSecretProfileTypeSchema = picklist([
  'gateway-provider',
  'model-provider',
  'voice-provider',
])

export const PlatformConfigProfileKindSchema = picklist([
  'gateway-route',
  'governance-template',
  'voice-expression',
])

export const LifeConfigDraftStateSchema = picklist([
  'draft',
  'ready-to-preview',
  'ready-to-publish',
])

export const PreviewScenarioTypeSchema = picklist([
  'life-card',
  'proactive-message',
  'session-turn',
])

export const PreviewScenarioStatusSchema = picklist([
  'failed',
  'succeeded',
])

export const AdminAccountStatusSchema = picklist([
  'active',
  'suspended',
])

export const AdminSessionStatusSchema = picklist([
  'active',
  'revoked',
])

export const RollbackResultStatusSchema = picklist([
  'failed',
  'success',
])

export const ChannelIdentitySchema = object({
  channel: ChannelKindSchema,
  channelUserId: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  isPrimary: optional(boolean()),
  lastVerifiedAt: optional(nullable(TimestampSchema)),
})

export const UserSchema = object({
  channelIdentities: array(ChannelIdentitySchema),
  createdAt: TimestampSchema,
  displayName: optional(ShortTextSchema),
  lastSeenAt: optional(nullable(TimestampSchema)),
  settings: optional(OptionalStringMapSchema),
  status: UserStatusSchema,
  updatedAt: TimestampSchema,
  userId: NonEmptyStringSchema,
})

export const LifeUserRelationSchema = object({
  activeExpressionVersionId: optional(nullable(NonEmptyStringSchema)),
  boundaryState: optional(ShortTextSchema),
  createdAt: TimestampSchema,
  intimacyScore: optional(number()),
  lifeId: NonEmptyStringSchema,
  proactiveContext: optional(OptionalStringMapSchema),
  relationId: NonEmptyStringSchema,
  relationshipState: optional(ShortTextSchema),
  status: RelationStatusSchema,
  updatedAt: TimestampSchema,
  userId: NonEmptyStringSchema,
})

export const SharedLifeMemorySchema = object({
  content: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  keywords: optional(array(NonEmptyStringSchema)),
  lifeId: NonEmptyStringSchema,
  memoryId: NonEmptyStringSchema,
  publishedVersionId: optional(nullable(NonEmptyStringSchema)),
  scope: picklist(['life-core']),
  status: SharedMemoryStatusSchema,
  summary: NonEmptyStringSchema,
  updatedAt: TimestampSchema,
})

export const PrivateLifeMemorySchema = object({
  content: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  keywords: optional(array(NonEmptyStringSchema)),
  lifeId: NonEmptyStringSchema,
  memoryId: NonEmptyStringSchema,
  relationId: NonEmptyStringSchema,
  retention: PrivateMemoryRetentionSchema,
  sessionId: optional(nullable(NonEmptyStringSchema)),
  status: PrivateMemoryStatusSchema,
  summary: NonEmptyStringSchema,
  updatedAt: TimestampSchema,
  userId: NonEmptyStringSchema,
})

export const LifeCapabilityConfigSchema = object({
  configId: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  lifeId: NonEmptyStringSchema,
  profile: OptionalStringMapSchema,
  publishedVersionId: optional(nullable(NonEmptyStringSchema)),
  scope: picklist(['admin-managed', 'public']),
  status: ConfigStatusSchema,
  updatedAt: TimestampSchema,
})

export const ProviderSecretProfileSchema = object({
  createdAt: TimestampSchema,
  encryptedSecret: NonEmptyStringSchema,
  maskedConfig: OptionalStringMapSchema,
  profileId: NonEmptyStringSchema,
  profileType: ProviderSecretProfileTypeSchema,
  publishedAt: optional(nullable(TimestampSchema)),
  status: ConfigStatusSchema,
  summary: NonEmptyStringSchema,
  updatedAt: TimestampSchema,
  label: NonEmptyStringSchema,
})

export const PlatformConfigProfileSchema = object({
  config: OptionalStringMapSchema,
  createdAt: TimestampSchema,
  label: NonEmptyStringSchema,
  profileId: NonEmptyStringSchema,
  profileKind: PlatformConfigProfileKindSchema,
  providerProfileId: optional(nullable(NonEmptyStringSchema)),
  publishedAt: optional(nullable(TimestampSchema)),
  status: ConfigStatusSchema,
  summary: NonEmptyStringSchema,
  updatedAt: TimestampSchema,
})

export const LifeConfigDraftSchema = object({
  createdAt: TimestampSchema,
  draftId: NonEmptyStringSchema,
  gatewayRouteProfileId: optional(nullable(NonEmptyStringSchema)),
  governanceProfileId: optional(nullable(NonEmptyStringSchema)),
  lifeId: NonEmptyStringSchema,
  overrides: OptionalStringMapSchema,
  state: LifeConfigDraftStateSchema,
  updatedAt: TimestampSchema,
  voiceExpressionProfileId: optional(nullable(NonEmptyStringSchema)),
})

export const LifeCoreProfileVersionSchema = object({
  coreIdentitySummary: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  lifeId: NonEmptyStringSchema,
  publishedAt: optional(nullable(TimestampSchema)),
  releaseNote: optional(ShortTextSchema),
  status: VersionStatusSchema,
  summary: NonEmptyStringSchema,
  versionId: NonEmptyStringSchema,
})

export const LifeUserExpressionVersionSchema = object({
  createdAt: TimestampSchema,
  expressionNotes: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  publishedAt: optional(nullable(TimestampSchema)),
  relationId: NonEmptyStringSchema,
  source: picklist(['operator', 'relationship-evolution', 'system']),
  status: VersionStatusSchema,
  updatedAt: TimestampSchema,
  userId: NonEmptyStringSchema,
  versionId: NonEmptyStringSchema,
})

export const LifeReleaseBundleSchema = object({
  bundleId: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  createdBy: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  snapshotJson: NonEmptyStringSchema,
  status: ConfigStatusSchema,
  summary: NonEmptyStringSchema,
  updatedAt: TimestampSchema,
})

export const LifeReleaseRecordSchema = object({
  actor: NonEmptyStringSchema,
  bundleId: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  diffJson: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  releaseId: NonEmptyStringSchema,
  rollbackable: boolean(),
  summary: NonEmptyStringSchema,
})

export const LifeRollbackRecordSchema = object({
  actor: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  diffJson: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
  releaseId: NonEmptyStringSchema,
  result: RollbackResultStatusSchema,
  rollbackId: NonEmptyStringSchema,
  summary: NonEmptyStringSchema,
})

export const PreviewScenarioSchema = object({
  createdAt: TimestampSchema,
  errorMessage: optional(nullable(NonEmptyStringSchema)),
  inputJson: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  outputJson: NonEmptyStringSchema,
  scenarioId: NonEmptyStringSchema,
  scenarioType: PreviewScenarioTypeSchema,
  status: PreviewScenarioStatusSchema,
  summary: NonEmptyStringSchema,
})

export const AdminAccountSchema = object({
  accountId: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  displayName: NonEmptyStringSchema,
  passwordHash: NonEmptyStringSchema,
  passwordSalt: NonEmptyStringSchema,
  status: AdminAccountStatusSchema,
  updatedAt: TimestampSchema,
  username: NonEmptyStringSchema,
})

export const AdminSessionSchema = object({
  accountId: NonEmptyStringSchema,
  createdAt: TimestampSchema,
  expiresAt: TimestampSchema,
  lastSeenAt: TimestampSchema,
  sessionId: NonEmptyStringSchema,
  status: AdminSessionStatusSchema,
  tokenHash: NonEmptyStringSchema,
})

export const ConversationSessionSchema = object({
  channel: ChannelKindSchema,
  channelSessionId: optional(nullable(NonEmptyStringSchema)),
  createdAt: TimestampSchema,
  lastActivityAt: optional(nullable(TimestampSchema)),
  lifeId: NonEmptyStringSchema,
  sessionId: NonEmptyStringSchema,
  status: SessionStatusSchema,
  updatedAt: TimestampSchema,
  userId: NonEmptyStringSchema,
})

export const AuditLogSchema = object({
  action: AuditActionSchema,
  actor: NonEmptyStringSchema,
  actorRole: ActorRoleSchema,
  createdAt: TimestampSchema,
  logId: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
  targetId: NonEmptyStringSchema,
  targetType: NonEmptyStringSchema,
})

export const CrossChannelSessionRecoveryKeySchema = object({
  channel: ChannelKindSchema,
  lifeId: NonEmptyStringSchema,
  sessionId: NonEmptyStringSchema,
  userId: NonEmptyStringSchema,
})

export type ChannelKind = InferOutput<typeof ChannelKindSchema>
export type UserStatus = InferOutput<typeof UserStatusSchema>
export type RelationStatus = InferOutput<typeof RelationStatusSchema>
export type SharedMemoryStatus = InferOutput<typeof SharedMemoryStatusSchema>
export type PrivateMemoryStatus = InferOutput<typeof PrivateMemoryStatusSchema>
export type PrivateMemoryRetention = InferOutput<typeof PrivateMemoryRetentionSchema>
export type ConfigStatus = InferOutput<typeof ConfigStatusSchema>
export type VersionStatus = InferOutput<typeof VersionStatusSchema>
export type SessionStatus = InferOutput<typeof SessionStatusSchema>
export type ActorRole = InferOutput<typeof ActorRoleSchema>
export type AuditAction = InferOutput<typeof AuditActionSchema>
export type ProviderSecretProfileType = InferOutput<typeof ProviderSecretProfileTypeSchema>
export type PlatformConfigProfileKind = InferOutput<typeof PlatformConfigProfileKindSchema>
export type LifeConfigDraftState = InferOutput<typeof LifeConfigDraftStateSchema>
export type PreviewScenarioType = InferOutput<typeof PreviewScenarioTypeSchema>
export type PreviewScenarioStatus = InferOutput<typeof PreviewScenarioStatusSchema>
export type AdminAccountStatus = InferOutput<typeof AdminAccountStatusSchema>
export type AdminSessionStatus = InferOutput<typeof AdminSessionStatusSchema>
export type RollbackResultStatus = InferOutput<typeof RollbackResultStatusSchema>

export type ChannelIdentity = InferOutput<typeof ChannelIdentitySchema>
export type User = InferOutput<typeof UserSchema>
export type LifeUserRelation = InferOutput<typeof LifeUserRelationSchema>
export type SharedLifeMemory = InferOutput<typeof SharedLifeMemorySchema>
export type PrivateLifeMemory = InferOutput<typeof PrivateLifeMemorySchema>
export type LifeCapabilityConfig = InferOutput<typeof LifeCapabilityConfigSchema>
export type ProviderSecretProfile = InferOutput<typeof ProviderSecretProfileSchema>
export type PlatformConfigProfile = InferOutput<typeof PlatformConfigProfileSchema>
export type LifeConfigDraft = InferOutput<typeof LifeConfigDraftSchema>
export type LifeCoreProfileVersion = InferOutput<typeof LifeCoreProfileVersionSchema>
export type LifeUserExpressionVersion = InferOutput<typeof LifeUserExpressionVersionSchema>
export type LifeReleaseBundle = InferOutput<typeof LifeReleaseBundleSchema>
export type LifeReleaseRecord = InferOutput<typeof LifeReleaseRecordSchema>
export type LifeRollbackRecord = InferOutput<typeof LifeRollbackRecordSchema>
export type PreviewScenario = InferOutput<typeof PreviewScenarioSchema>
export type AdminAccount = InferOutput<typeof AdminAccountSchema>
export type AdminSession = InferOutput<typeof AdminSessionSchema>
export type ConversationSession = InferOutput<typeof ConversationSessionSchema>
export type AuditLog = InferOutput<typeof AuditLogSchema>
export type CrossChannelSessionRecoveryKey = InferOutput<typeof CrossChannelSessionRecoveryKeySchema>

export interface EntityIndexSpec {
  primary: string[]
  secondary: string[][]
}

export interface CustomerDomainIndexSpecs {
  adminAccount: EntityIndexSpec
  adminSession: EntityIndexSpec
  auditLog: EntityIndexSpec
  conversationSession: EntityIndexSpec
  lifeCapabilityConfig: EntityIndexSpec
  lifeConfigDraft: EntityIndexSpec
  lifeCoreProfileVersion: EntityIndexSpec
  lifeReleaseBundle: EntityIndexSpec
  lifeReleaseRecord: EntityIndexSpec
  lifeRollbackRecord: EntityIndexSpec
  lifeUserExpressionVersion: EntityIndexSpec
  lifeUserRelation: EntityIndexSpec
  platformConfigProfile: EntityIndexSpec
  previewScenario: EntityIndexSpec
  privateLifeMemory: EntityIndexSpec
  providerSecretProfile: EntityIndexSpec
  sharedLifeMemory: EntityIndexSpec
  user: EntityIndexSpec
}

export const CUSTOMER_DOMAIN_INDEX_SPECS: CustomerDomainIndexSpecs = {
  adminAccount: {
    primary: ['accountId'],
    secondary: [
      ['username'],
      ['status', 'updatedAt'],
    ],
  },
  adminSession: {
    primary: ['sessionId'],
    secondary: [
      ['accountId', 'status'],
      ['expiresAt', 'status'],
    ],
  },
  auditLog: {
    primary: ['logId'],
    secondary: [
      ['targetType', 'targetId'],
      ['actorRole', 'createdAt'],
    ],
  },
  conversationSession: {
    primary: ['sessionId'],
    secondary: [
      ['lifeId', 'userId', 'status'],
      ['channel', 'channelSessionId'],
    ],
  },
  lifeCapabilityConfig: {
    primary: ['configId'],
    secondary: [
      ['lifeId', 'scope', 'status'],
      ['lifeId', 'publishedVersionId'],
    ],
  },
  lifeConfigDraft: {
    primary: ['draftId'],
    secondary: [
      ['lifeId', 'state'],
      ['gatewayRouteProfileId', 'voiceExpressionProfileId', 'governanceProfileId'],
    ],
  },
  lifeCoreProfileVersion: {
    primary: ['versionId'],
    secondary: [
      ['lifeId', 'status', 'createdAt'],
    ],
  },
  lifeReleaseBundle: {
    primary: ['bundleId'],
    secondary: [
      ['lifeId', 'status', 'createdAt'],
    ],
  },
  lifeReleaseRecord: {
    primary: ['releaseId'],
    secondary: [
      ['lifeId', 'createdAt'],
      ['bundleId', 'createdAt'],
    ],
  },
  lifeRollbackRecord: {
    primary: ['rollbackId'],
    secondary: [
      ['lifeId', 'createdAt'],
      ['releaseId', 'createdAt'],
    ],
  },
  lifeUserExpressionVersion: {
    primary: ['versionId'],
    secondary: [
      ['lifeId', 'userId', 'status', 'createdAt'],
      ['relationId', 'status', 'createdAt'],
    ],
  },
  lifeUserRelation: {
    primary: ['relationId'],
    secondary: [
      ['lifeId', 'userId'],
      ['lifeId', 'status', 'updatedAt'],
    ],
  },
  platformConfigProfile: {
    primary: ['profileId'],
    secondary: [
      ['profileKind', 'status', 'updatedAt'],
      ['providerProfileId', 'status', 'updatedAt'],
    ],
  },
  previewScenario: {
    primary: ['scenarioId'],
    secondary: [
      ['lifeId', 'scenarioType', 'createdAt'],
      ['status', 'createdAt'],
    ],
  },
  privateLifeMemory: {
    primary: ['memoryId'],
    secondary: [
      ['lifeId', 'userId', 'retention', 'updatedAt'],
      ['relationId', 'status', 'updatedAt'],
      ['sessionId', 'updatedAt'],
    ],
  },
  providerSecretProfile: {
    primary: ['profileId'],
    secondary: [
      ['profileType', 'status', 'updatedAt'],
      ['label', 'status', 'updatedAt'],
    ],
  },
  sharedLifeMemory: {
    primary: ['memoryId'],
    secondary: [
      ['lifeId', 'status', 'updatedAt'],
      ['lifeId', 'publishedVersionId'],
    ],
  },
  user: {
    primary: ['userId'],
    secondary: [
      ['status', 'updatedAt'],
    ],
  },
}

export interface CustomerDomainLifecycleMap {
  adminAccount: AdminAccountStatus[]
  adminSession: AdminSessionStatus[]
  lifeCapabilityConfig: ConfigStatus[]
  lifeConfigDraft: LifeConfigDraftState[]
  lifeCoreProfileVersion: VersionStatus[]
  lifeReleaseBundle: ConfigStatus[]
  lifeUserExpressionVersion: VersionStatus[]
  lifeUserRelation: RelationStatus[]
  platformConfigProfile: ConfigStatus[]
  previewScenario: PreviewScenarioStatus[]
  privateLifeMemory: PrivateMemoryStatus[]
  providerSecretProfile: ConfigStatus[]
  session: SessionStatus[]
  sharedLifeMemory: SharedMemoryStatus[]
  user: UserStatus[]
}

export const CUSTOMER_DOMAIN_LIFECYCLE_MAP: CustomerDomainLifecycleMap = {
  adminAccount: ['active', 'suspended'],
  adminSession: ['active', 'revoked'],
  lifeCapabilityConfig: ['draft', 'published', 'archived'],
  lifeConfigDraft: ['draft', 'ready-to-preview', 'ready-to-publish'],
  lifeCoreProfileVersion: ['draft', 'published', 'archived'],
  lifeReleaseBundle: ['draft', 'published', 'archived'],
  lifeUserExpressionVersion: ['draft', 'published', 'archived'],
  lifeUserRelation: ['new', 'active', 'paused', 'archived'],
  platformConfigProfile: ['draft', 'published', 'archived'],
  previewScenario: ['succeeded', 'failed'],
  privateLifeMemory: ['active', 'suppressed', 'archived'],
  providerSecretProfile: ['draft', 'published', 'archived'],
  session: ['active', 'closed', 'archived'],
  sharedLifeMemory: ['draft', 'published', 'archived'],
  user: ['pending', 'active', 'suspended', 'deleted'],
}

function createTimestamp() {
  return new Date().toISOString()
}

export function buildLifeUserRelationId(lifeId: string, userId: string) {
  return `${lifeId}:${userId}`
}

export function buildCrossChannelSessionRecoveryKey(input: CrossChannelSessionRecoveryKey) {
  const record = parse(CrossChannelSessionRecoveryKeySchema, input)
  return [
    record.lifeId,
    record.userId,
    record.sessionId,
    record.channel,
  ].join('|')
}

export function parseCrossChannelSessionRecoveryKey(key: string): CrossChannelSessionRecoveryKey {
  const [lifeId, userId, sessionId, channel] = key.split('|')

  return parse(CrossChannelSessionRecoveryKeySchema, {
    channel,
    lifeId,
    sessionId,
    userId,
  })
}

export interface CreateUserInput {
  channelIdentities?: ChannelIdentity[]
  displayName?: string
  settings?: Record<string, string>
  status?: UserStatus
  userId: string
}

export interface CreateLifeUserRelationInput {
  boundaryState?: string
  intimacyScore?: number
  lifeId: string
  proactiveContext?: Record<string, string>
  relationshipState?: string
  status?: RelationStatus
  userId: string
}

export interface CreateSharedLifeMemoryInput {
  content: string
  keywords?: string[]
  lifeId: string
  memoryId: string
  publishedVersionId?: string | null
  status?: SharedMemoryStatus
  summary: string
}

export interface CreatePrivateLifeMemoryInput {
  content: string
  keywords?: string[]
  lifeId: string
  memoryId: string
  retention: PrivateMemoryRetention
  sessionId?: string | null
  status?: PrivateMemoryStatus
  summary: string
  userId: string
}

export interface CreateLifeCapabilityConfigInput {
  configId: string
  lifeId: string
  profile: Record<string, string>
  publishedVersionId?: string | null
  scope: 'admin-managed' | 'public'
  status?: ConfigStatus
}

export interface CreateProviderSecretProfileInput {
  encryptedSecret: string
  maskedConfig: Record<string, string>
  profileId: string
  profileType: ProviderSecretProfileType
  publishedAt?: string | null
  status?: ConfigStatus
  summary: string
  label: string
}

export interface CreatePlatformConfigProfileInput {
  config: Record<string, string>
  label: string
  profileId: string
  profileKind: PlatformConfigProfileKind
  providerProfileId?: string | null
  publishedAt?: string | null
  status?: ConfigStatus
  summary: string
}

export interface CreateLifeConfigDraftInput {
  draftId: string
  gatewayRouteProfileId?: string | null
  governanceProfileId?: string | null
  lifeId: string
  overrides?: Record<string, string>
  state?: LifeConfigDraftState
  voiceExpressionProfileId?: string | null
}

export interface CreateLifeCoreProfileVersionInput {
  coreIdentitySummary: string
  lifeId: string
  publishedAt?: string | null
  releaseNote?: string
  status?: VersionStatus
  summary: string
  versionId: string
}

export interface CreateLifeUserExpressionVersionInput {
  expressionNotes: string
  lifeId: string
  publishedAt?: string | null
  relationId: string
  source: 'operator' | 'relationship-evolution' | 'system'
  status?: VersionStatus
  userId: string
  versionId: string
}

export interface CreateLifeReleaseBundleInput {
  bundleId: string
  createdBy: string
  lifeId: string
  snapshotJson: string
  status?: ConfigStatus
  summary: string
}

export interface CreateLifeReleaseRecordInput {
  actor: string
  bundleId: string
  diffJson: string
  lifeId: string
  releaseId: string
  rollbackable?: boolean
  summary: string
}

export interface CreateLifeRollbackRecordInput {
  actor: string
  diffJson: string
  lifeId: string
  reason: string
  releaseId: string
  result: RollbackResultStatus
  rollbackId: string
  summary: string
}

export interface CreatePreviewScenarioInput {
  errorMessage?: string | null
  inputJson: string
  lifeId: string
  outputJson: string
  scenarioId: string
  scenarioType: PreviewScenarioType
  status: PreviewScenarioStatus
  summary: string
}

export interface CreateAdminAccountInput {
  accountId: string
  displayName: string
  passwordHash: string
  passwordSalt: string
  status?: AdminAccountStatus
  username: string
}

export interface CreateAdminSessionInput {
  accountId: string
  expiresAt: string
  sessionId: string
  status?: AdminSessionStatus
  tokenHash: string
}

export interface CreateConversationSessionInput {
  channel: ChannelKind
  channelSessionId?: string | null
  lifeId: string
  sessionId: string
  status?: SessionStatus
  userId: string
}

export interface CreateAuditLogInput {
  action: AuditAction
  actor: string
  actorRole: ActorRole
  logId: string
  reason: string
  targetId: string
  targetType: string
}

export function createUser(input: CreateUserInput): User {
  const timestamp = createTimestamp()

  return parse(UserSchema, {
    channelIdentities: input.channelIdentities ?? [],
    createdAt: timestamp,
    displayName: input.displayName,
    lastSeenAt: null,
    settings: input.settings,
    status: input.status ?? 'pending',
    updatedAt: timestamp,
    userId: input.userId,
  })
}

export function createLifeUserRelation(input: CreateLifeUserRelationInput): LifeUserRelation {
  const timestamp = createTimestamp()

  return parse(LifeUserRelationSchema, {
    activeExpressionVersionId: null,
    boundaryState: input.boundaryState ?? 'neutral',
    createdAt: timestamp,
    intimacyScore: input.intimacyScore ?? 0,
    lifeId: input.lifeId,
    proactiveContext: input.proactiveContext,
    relationId: buildLifeUserRelationId(input.lifeId, input.userId),
    relationshipState: input.relationshipState ?? 'new',
    status: input.status ?? 'new',
    updatedAt: timestamp,
    userId: input.userId,
  })
}

export function createSharedLifeMemory(input: CreateSharedLifeMemoryInput): SharedLifeMemory {
  const timestamp = createTimestamp()

  return parse(SharedLifeMemorySchema, {
    content: input.content,
    createdAt: timestamp,
    keywords: input.keywords ?? [],
    lifeId: input.lifeId,
    memoryId: input.memoryId,
    publishedVersionId: input.publishedVersionId ?? null,
    scope: 'life-core',
    status: input.status ?? 'draft',
    summary: input.summary,
    updatedAt: timestamp,
  })
}

export function createPrivateLifeMemory(input: CreatePrivateLifeMemoryInput): PrivateLifeMemory {
  const relationId = buildLifeUserRelationId(input.lifeId, input.userId)
  const timestamp = createTimestamp()

  return parse(PrivateLifeMemorySchema, {
    content: input.content,
    createdAt: timestamp,
    keywords: input.keywords ?? [],
    lifeId: input.lifeId,
    memoryId: input.memoryId,
    relationId,
    retention: input.retention,
    sessionId: input.sessionId ?? null,
    status: input.status ?? 'active',
    summary: input.summary,
    updatedAt: timestamp,
    userId: input.userId,
  })
}

export function createLifeCapabilityConfig(input: CreateLifeCapabilityConfigInput): LifeCapabilityConfig {
  const timestamp = createTimestamp()

  return parse(LifeCapabilityConfigSchema, {
    configId: input.configId,
    createdAt: timestamp,
    lifeId: input.lifeId,
    profile: input.profile,
    publishedVersionId: input.publishedVersionId ?? null,
    scope: input.scope,
    status: input.status ?? 'draft',
    updatedAt: timestamp,
  })
}

export function createProviderSecretProfile(input: CreateProviderSecretProfileInput): ProviderSecretProfile {
  const timestamp = createTimestamp()

  return parse(ProviderSecretProfileSchema, {
    createdAt: timestamp,
    encryptedSecret: input.encryptedSecret,
    label: input.label,
    maskedConfig: input.maskedConfig,
    profileId: input.profileId,
    profileType: input.profileType,
    publishedAt: input.publishedAt ?? null,
    status: input.status ?? 'draft',
    summary: input.summary,
    updatedAt: timestamp,
  })
}

export function createPlatformConfigProfile(input: CreatePlatformConfigProfileInput): PlatformConfigProfile {
  const timestamp = createTimestamp()

  return parse(PlatformConfigProfileSchema, {
    config: input.config,
    createdAt: timestamp,
    label: input.label,
    profileId: input.profileId,
    profileKind: input.profileKind,
    providerProfileId: input.providerProfileId ?? null,
    publishedAt: input.publishedAt ?? null,
    status: input.status ?? 'draft',
    summary: input.summary,
    updatedAt: timestamp,
  })
}

export function createLifeConfigDraft(input: CreateLifeConfigDraftInput): LifeConfigDraft {
  const timestamp = createTimestamp()

  return parse(LifeConfigDraftSchema, {
    createdAt: timestamp,
    draftId: input.draftId,
    gatewayRouteProfileId: input.gatewayRouteProfileId ?? null,
    governanceProfileId: input.governanceProfileId ?? null,
    lifeId: input.lifeId,
    overrides: input.overrides ?? {},
    state: input.state ?? 'draft',
    updatedAt: timestamp,
    voiceExpressionProfileId: input.voiceExpressionProfileId ?? null,
  })
}

export function createLifeCoreProfileVersion(input: CreateLifeCoreProfileVersionInput): LifeCoreProfileVersion {
  const timestamp = createTimestamp()

  return parse(LifeCoreProfileVersionSchema, {
    coreIdentitySummary: input.coreIdentitySummary,
    createdAt: timestamp,
    lifeId: input.lifeId,
    publishedAt: input.publishedAt ?? null,
    releaseNote: input.releaseNote,
    status: input.status ?? 'draft',
    summary: input.summary,
    versionId: input.versionId,
  })
}

export function createLifeUserExpressionVersion(input: CreateLifeUserExpressionVersionInput): LifeUserExpressionVersion {
  const timestamp = createTimestamp()

  return parse(LifeUserExpressionVersionSchema, {
    createdAt: timestamp,
    expressionNotes: input.expressionNotes,
    lifeId: input.lifeId,
    publishedAt: input.publishedAt ?? null,
    relationId: input.relationId,
    source: input.source,
    status: input.status ?? 'draft',
    updatedAt: timestamp,
    userId: input.userId,
    versionId: input.versionId,
  })
}

export function createLifeReleaseBundle(input: CreateLifeReleaseBundleInput): LifeReleaseBundle {
  const timestamp = createTimestamp()

  return parse(LifeReleaseBundleSchema, {
    bundleId: input.bundleId,
    createdAt: timestamp,
    createdBy: input.createdBy,
    lifeId: input.lifeId,
    snapshotJson: input.snapshotJson,
    status: input.status ?? 'draft',
    summary: input.summary,
    updatedAt: timestamp,
  })
}

export function createLifeReleaseRecord(input: CreateLifeReleaseRecordInput): LifeReleaseRecord {
  return parse(LifeReleaseRecordSchema, {
    actor: input.actor,
    bundleId: input.bundleId,
    createdAt: createTimestamp(),
    diffJson: input.diffJson,
    lifeId: input.lifeId,
    releaseId: input.releaseId,
    rollbackable: input.rollbackable ?? true,
    summary: input.summary,
  })
}

export function createLifeRollbackRecord(input: CreateLifeRollbackRecordInput): LifeRollbackRecord {
  return parse(LifeRollbackRecordSchema, {
    actor: input.actor,
    createdAt: createTimestamp(),
    diffJson: input.diffJson,
    lifeId: input.lifeId,
    reason: input.reason,
    releaseId: input.releaseId,
    result: input.result,
    rollbackId: input.rollbackId,
    summary: input.summary,
  })
}

export function createPreviewScenario(input: CreatePreviewScenarioInput): PreviewScenario {
  return parse(PreviewScenarioSchema, {
    createdAt: createTimestamp(),
    errorMessage: input.errorMessage ?? null,
    inputJson: input.inputJson,
    lifeId: input.lifeId,
    outputJson: input.outputJson,
    scenarioId: input.scenarioId,
    scenarioType: input.scenarioType,
    status: input.status,
    summary: input.summary,
  })
}

export function createAdminAccount(input: CreateAdminAccountInput): AdminAccount {
  const timestamp = createTimestamp()

  return parse(AdminAccountSchema, {
    accountId: input.accountId,
    createdAt: timestamp,
    displayName: input.displayName,
    passwordHash: input.passwordHash,
    passwordSalt: input.passwordSalt,
    status: input.status ?? 'active',
    updatedAt: timestamp,
    username: input.username,
  })
}

export function createAdminSession(input: CreateAdminSessionInput): AdminSession {
  const timestamp = createTimestamp()

  return parse(AdminSessionSchema, {
    accountId: input.accountId,
    createdAt: timestamp,
    expiresAt: input.expiresAt,
    lastSeenAt: timestamp,
    sessionId: input.sessionId,
    status: input.status ?? 'active',
    tokenHash: input.tokenHash,
  })
}

export function createConversationSession(input: CreateConversationSessionInput): ConversationSession {
  const timestamp = createTimestamp()

  return parse(ConversationSessionSchema, {
    channel: input.channel,
    channelSessionId: input.channelSessionId ?? null,
    createdAt: timestamp,
    lastActivityAt: null,
    lifeId: input.lifeId,
    sessionId: input.sessionId,
    status: input.status ?? 'active',
    updatedAt: timestamp,
    userId: input.userId,
  })
}

export function createAuditLog(input: CreateAuditLogInput): AuditLog {
  return parse(AuditLogSchema, {
    action: input.action,
    actor: input.actor,
    actorRole: input.actorRole,
    createdAt: createTimestamp(),
    logId: input.logId,
    reason: input.reason,
    targetId: input.targetId,
    targetType: input.targetType,
  })
}
