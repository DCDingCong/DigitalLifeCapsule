import type {
  AuditLog,
  ChannelKind,
  ConversationSession,
  LifeCapabilityConfig,
  LifeUserRelation,
  PrivateLifeMemory,
  SharedLifeMemory,
  User,
} from '@digital-life-capsule/life-customer-domain'
import type { InferOutput } from 'valibot'

import {
  ActorRoleSchema,
  AuditActionSchema,
  AuditLogSchema,
  ChannelKindSchema,
  ConversationSessionSchema,
  LifeCapabilityConfigSchema,
  LifeUserRelationSchema,
  PrivateLifeMemorySchema,
  SharedLifeMemorySchema,
  UserSchema,
} from '@digital-life-capsule/life-customer-domain'
import {
  array,
  boolean,
  minLength,
  nullable,
  number,
  object,
  optional,
  parse,
  picklist,
  pipe,
  string,
} from 'valibot'

const NonEmptyStringSchema = pipe(string(), minLength(1))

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
export type AdminSensitiveReadRequest = InferOutput<typeof AdminSensitiveReadRequestSchema>
export type AdminSensitiveReadResponse = InferOutput<typeof AdminSensitiveReadResponseSchema>
export type AdminPublishConfigRequest = InferOutput<typeof AdminPublishConfigRequestSchema>
export type AdminPublishConfigResponse = InferOutput<typeof AdminPublishConfigResponseSchema>

export interface LifeDirectoryRepository {
  getByLifeId: (lifeId: string) => Promise<LifeDirectoryEntry | null>
  listVisible: (userId: string) => Promise<LifeDirectoryEntry[]>
}

export interface ChannelIdentityRepository {
  findUserByChannelIdentity: (channel: ChannelKind, channelUserId: string) => Promise<User | null>
}

export interface LifeUserRelationRepository {
  getByLifeUser: (lifeId: string, userId: string) => Promise<LifeUserRelation | null>
  upsert: (relation: LifeUserRelation) => Promise<void>
}

export interface SharedLifeMemoryRepository {
  listPublishedByLifeId: (lifeId: string, limit?: number) => Promise<SharedLifeMemory[]>
}

export interface PrivateLifeMemoryRepository {
  listByLifeUser: (lifeId: string, userId: string, limit?: number) => Promise<PrivateLifeMemory[]>
}

export interface ConversationSessionRepository {
  getBySessionId: (sessionId: string) => Promise<ConversationSession | null>
  upsert: (session: ConversationSession) => Promise<void>
}

export interface LifeCapabilityConfigRepository {
  getPublishedByLifeId: (lifeId: string) => Promise<LifeCapabilityConfig | null>
  publish: (config: LifeCapabilityConfig) => Promise<void>
}

export interface AuditLogRepository {
  append: (auditLog: AuditLog) => Promise<void>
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
  { module: 'relation', summary: '关系读取与关系摘要读取' },
  { module: 'memory', summary: '共享/私有记忆读取边界' },
  { module: 'identity', summary: '渠道身份映射到统一平台账号' },
  { module: 'admin', summary: '后台敏感访问、发布与审计' },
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

export function parseAdminSensitiveReadRequest(input: AdminSensitiveReadRequest): AdminSensitiveReadRequest {
  return parse(AdminSensitiveReadRequestSchema, input)
}

export function parseAdminPublishConfigRequest(input: AdminPublishConfigRequest): AdminPublishConfigRequest {
  return parse(AdminPublishConfigRequestSchema, input)
}
