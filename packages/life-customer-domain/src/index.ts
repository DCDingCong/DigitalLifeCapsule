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
  'bind-channel-identity',
  'create',
  'publish',
  'read-sensitive',
  'rollback',
  'unbind-channel-identity',
  'update',
])

export const ActorRoleSchema = picklist([
  'platform-admin',
  'platform-operator',
  'system',
  'user',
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
  userId: NonEmptyStringSchema,
  versionId: NonEmptyStringSchema,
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

export type ChannelIdentity = InferOutput<typeof ChannelIdentitySchema>
export type User = InferOutput<typeof UserSchema>
export type LifeUserRelation = InferOutput<typeof LifeUserRelationSchema>
export type SharedLifeMemory = InferOutput<typeof SharedLifeMemorySchema>
export type PrivateLifeMemory = InferOutput<typeof PrivateLifeMemorySchema>
export type LifeCapabilityConfig = InferOutput<typeof LifeCapabilityConfigSchema>
export type LifeCoreProfileVersion = InferOutput<typeof LifeCoreProfileVersionSchema>
export type LifeUserExpressionVersion = InferOutput<typeof LifeUserExpressionVersionSchema>
export type ConversationSession = InferOutput<typeof ConversationSessionSchema>
export type AuditLog = InferOutput<typeof AuditLogSchema>
export type CrossChannelSessionRecoveryKey = InferOutput<typeof CrossChannelSessionRecoveryKeySchema>

export interface EntityIndexSpec {
  primary: string[]
  secondary: string[][]
}

export interface CustomerDomainIndexSpecs {
  auditLog: EntityIndexSpec
  conversationSession: EntityIndexSpec
  lifeCapabilityConfig: EntityIndexSpec
  lifeCoreProfileVersion: EntityIndexSpec
  lifeUserExpressionVersion: EntityIndexSpec
  lifeUserRelation: EntityIndexSpec
  privateLifeMemory: EntityIndexSpec
  sharedLifeMemory: EntityIndexSpec
  user: EntityIndexSpec
}

export const CUSTOMER_DOMAIN_INDEX_SPECS: CustomerDomainIndexSpecs = {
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
  lifeCoreProfileVersion: {
    primary: ['versionId'],
    secondary: [
      ['lifeId', 'status', 'createdAt'],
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
  privateLifeMemory: {
    primary: ['memoryId'],
    secondary: [
      ['lifeId', 'userId', 'retention', 'updatedAt'],
      ['relationId', 'status', 'updatedAt'],
      ['sessionId', 'updatedAt'],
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
  lifeCapabilityConfig: ConfigStatus[]
  lifeCoreProfileVersion: VersionStatus[]
  lifeUserExpressionVersion: VersionStatus[]
  lifeUserRelation: RelationStatus[]
  privateLifeMemory: PrivateMemoryStatus[]
  session: SessionStatus[]
  sharedLifeMemory: SharedMemoryStatus[]
  user: UserStatus[]
}

export const CUSTOMER_DOMAIN_LIFECYCLE_MAP: CustomerDomainLifecycleMap = {
  lifeCapabilityConfig: ['draft', 'published', 'archived'],
  lifeCoreProfileVersion: ['draft', 'published', 'archived'],
  lifeUserExpressionVersion: ['draft', 'published', 'archived'],
  lifeUserRelation: ['new', 'active', 'paused', 'archived'],
  privateLifeMemory: ['active', 'suppressed', 'archived'],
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
    userId: input.userId,
    versionId: input.versionId,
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
