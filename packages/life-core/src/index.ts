import type { InferOutput } from 'valibot'

import {
  array,
  integer,
  minLength,
  minValue,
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

export const LifeSourceSchema = picklist(['manual', 'airi-import'])
export const LifeEmotionalBaselineSchema = picklist(['warm', 'calm', 'playful', 'guarded', 'serious'])
export const LifeProactivitySchema = picklist(['low', 'balanced', 'high'])
export const LifeBoundaryStrengthSchema = picklist(['soft', 'balanced', 'firm'])
export const LifeResponseRhythmSchema = picklist(['concise', 'balanced', 'detailed'])
export const LifePersonaModeSchema = picklist(['observing', 'engaging', 'supporting', 'reflecting'])
export const LifePersonaStabilitySchema = picklist(['steady', 'warming', 'strained'])

export const LifeIdentitySchema = object({
  selfName: NonEmptyStringSchema,
  userName: NonEmptyStringSchema,
  pronouns: string(),
  genderExpression: string(),
  speciesExpression: string(),
  identityTags: array(string()),
})

export const LifePersonaSchema = object({
  coreTraits: array(string()),
  communicationStyle: string(),
  emotionalBaseline: LifeEmotionalBaselineSchema,
  proactivity: LifeProactivitySchema,
  boundaryStrength: LifeBoundaryStrengthSchema,
  responseRhythm: LifeResponseRhythmSchema,
  valueAnchors: array(string()),
  expressionGuidelines: string(),
})

export const LifeSelfModelSchema = object({
  roleToUser: string(),
  existenceStatement: string(),
  nonNegotiables: array(string()),
  preferredTopics: array(string()),
})

export const LifePersonaStateSchema = object({
  mode: LifePersonaModeSchema,
  stability: LifePersonaStabilitySchema,
  reason: string(),
  updatedAt: NonEmptyStringSchema,
})

export const LifeRecordSchema = object({
  lifeId: NonEmptyStringSchema,
  version: NonEmptyStringSchema,
  displayName: NonEmptyStringSchema,
  summary: string(),
  identity: LifeIdentitySchema,
  persona: LifePersonaSchema,
  selfModel: LifeSelfModelSchema,
  personaState: LifePersonaStateSchema,
  source: LifeSourceSchema,
  workspaceId: NonEmptyStringSchema,
  privateMemoryStoreId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  updatedAt: NonEmptyStringSchema,
})

export const WorkspaceRecordSchema = object({
  workspaceId: NonEmptyStringSchema,
  version: NonEmptyStringSchema,
  displayName: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  updatedAt: NonEmptyStringSchema,
})

export const TemporarySessionMessageSliceTypeSchema = picklist(['text', 'reflection', 'suggestion'])
export const TemporarySessionMessageStreamStatusSchema = picklist([
  'streaming',
  'completed',
  'interrupted',
  'failed',
])
export const TemporarySessionMessageDeliverySourceSchema = picklist([
  'proactive',
  'scheduled',
  'follow-up',
])

export const TemporarySessionMessageSchema = object({
  messageId: NonEmptyStringSchema,
  role: picklist(['system', 'user', 'assistant']),
  content: NonEmptyStringSchema,
  groupId: optional(NonEmptyStringSchema),
  sliceIndex: optional(pipe(number(), integer(), minValue(0))),
  sliceType: optional(TemporarySessionMessageSliceTypeSchema),
  streamStatus: optional(TemporarySessionMessageStreamStatusSchema),
  deliverySource: optional(TemporarySessionMessageDeliverySourceSchema),
  sourceTaskId: optional(NonEmptyStringSchema),
  createdAt: NonEmptyStringSchema,
})

export const TemporarySessionDigestSchema = object({
  summary: string(),
  activeTopics: array(string()),
  unresolvedQuestions: array(string()),
  emotionalTone: string(),
  updatedAt: NonEmptyStringSchema,
})

export const LifePersonaReplyRegressionBoundaryRiskSchema = picklist([
  'high',
  'safe',
  'warning',
])

export const LifePersonaReplyRegressionRhythmFitSchema = picklist([
  'aligned',
  'too-long',
  'too-short',
])

export const LifePersonaReplyRegressionRecordSchema = object({
  boundaryRisk: LifePersonaReplyRegressionBoundaryRiskSchema,
  matchedAnchors: array(string()),
  rhythmFit: LifePersonaReplyRegressionRhythmFitSchema,
  score: pipe(number(), minValue(0)),
  summary: string(),
  warnings: array(string()),
  evaluatedAt: NonEmptyStringSchema,
  replyExcerpt: string(),
})

export const TemporarySessionRecordSchema = object({
  sessionId: NonEmptyStringSchema,
  version: NonEmptyStringSchema,
  workspaceId: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  title: NonEmptyStringSchema,
  status: picklist(['active', 'closed']),
  messages: array(TemporarySessionMessageSchema),
  sessionDigest: optional(nullable(TemporarySessionDigestSchema)),
  latestPersonaRegression: optional(nullable(LifePersonaReplyRegressionRecordSchema)),
  createdAt: NonEmptyStringSchema,
  updatedAt: NonEmptyStringSchema,
  closedAt: optional(NonEmptyStringSchema),
})

export const ProactiveInteractionTaskTriggerSchema = picklist([
  'session-reopen',
  'memory-follow-up',
  'scheduled-check-in',
  'cold-start',
])

export const ProactiveInteractionTaskSourceSchema = picklist([
  'proactive',
  'scheduled',
  'follow-up',
])

export const ProactiveInteractionTaskStatusSchema = picklist([
  'queued',
  'ready',
  'running',
  'completed',
  'cancelled',
  'failed',
])

export const ProactiveInteractionTaskUrgencySchema = picklist([
  'low',
  'medium',
  'high',
])

export const ProactiveInteractionTaskRecordSchema = object({
  taskId: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  sessionId: optional(NonEmptyStringSchema),
  status: ProactiveInteractionTaskStatusSchema,
  trigger: ProactiveInteractionTaskTriggerSchema,
  source: ProactiveInteractionTaskSourceSchema,
  urgency: ProactiveInteractionTaskUrgencySchema,
  reason: NonEmptyStringSchema,
  dedupeKey: optional(NonEmptyStringSchema),
  nextRunAt: NonEmptyStringSchema,
  attempts: pipe(number(), integer(), minValue(0)),
  maxAttempts: pipe(number(), integer(), minValue(1)),
  lastError: optional(string()),
  lastPolicyDecision: optional(string()),
  lastPolicyCheckAt: optional(NonEmptyStringSchema),
  readyAt: optional(NonEmptyStringSchema),
  completedAt: optional(NonEmptyStringSchema),
  createdAt: NonEmptyStringSchema,
  updatedAt: NonEmptyStringSchema,
})

/**
 * 单生命最小来源类型。
 *
 * Use when:
 * - 区分手动创建与 AIRI 导入来源
 * - 为后续导入器和创建流程保留统一来源字段
 *
 * Expects:
 * - 仅用于当前阶段的最小生命来源表达
 *
 * Returns:
 * - 可被 `LifeRecord` 使用的来源类型
 */
export type LifeSource = InferOutput<typeof LifeSourceSchema>
export type LifeEmotionalBaseline = InferOutput<typeof LifeEmotionalBaselineSchema>
export type LifeProactivity = InferOutput<typeof LifeProactivitySchema>
export type LifeBoundaryStrength = InferOutput<typeof LifeBoundaryStrengthSchema>
export type LifeResponseRhythm = InferOutput<typeof LifeResponseRhythmSchema>
export type LifePersonaMode = InferOutput<typeof LifePersonaModeSchema>
export type LifePersonaStability = InferOutput<typeof LifePersonaStabilitySchema>
export type LifeIdentity = InferOutput<typeof LifeIdentitySchema>
export type LifePersona = InferOutput<typeof LifePersonaSchema>
export type LifeSelfModel = InferOutput<typeof LifeSelfModelSchema>
export type LifePersonaState = InferOutput<typeof LifePersonaStateSchema>
export type TemporarySessionMessageSliceType = InferOutput<typeof TemporarySessionMessageSliceTypeSchema>
export type TemporarySessionMessageStreamStatus = InferOutput<typeof TemporarySessionMessageStreamStatusSchema>
export type TemporarySessionMessageDeliverySource = InferOutput<typeof TemporarySessionMessageDeliverySourceSchema>
export type ProactiveInteractionTaskTrigger = InferOutput<typeof ProactiveInteractionTaskTriggerSchema>
export type ProactiveInteractionTaskSource = InferOutput<typeof ProactiveInteractionTaskSourceSchema>
export type ProactiveInteractionTaskStatus = InferOutput<typeof ProactiveInteractionTaskStatusSchema>
export type ProactiveInteractionTaskUrgency = InferOutput<typeof ProactiveInteractionTaskUrgencySchema>

/**
 * 数字生命的最小记录对象。
 *
 * Use when:
 * - 表达 M1 阶段单个数字生命的基础定义
 * - 需要将生命与工作空间、私有记忆引用绑定
 *
 * Expects:
 * - `lifeId` 必须稳定且唯一
 * - `workspaceId` 与 `privateMemoryStoreId` 必须存在
 *
 * Returns:
 * - 可直接被应用层和仓储层持久化的生命对象
 */
export type LifeRecord = InferOutput<typeof LifeRecordSchema>

/**
 * 工作空间的最小记录对象。
 *
 * Use when:
 * - 表达与单个生命绑定的最小工作空间
 * - 保存当前阶段会话入口所需上下文
 *
 * Expects:
 * - `lifeId` 指向唯一生命
 *
 * Returns:
 * - 可直接被仓储层持久化的工作空间对象
 */
export type WorkspaceRecord = InferOutput<typeof WorkspaceRecordSchema>

/**
 * 临时会话消息对象。
 *
 * Use when:
 * - 保存临时会话中的用户、系统或助手消息
 *
 * Expects:
 * - `role` 仅允许 `system`、`user`、`assistant`
 *
 * Returns:
 * - 可被临时会话记录使用的消息对象
 */
export type TemporarySessionMessage = InferOutput<typeof TemporarySessionMessageSchema>
export type TemporarySessionDigest = InferOutput<typeof TemporarySessionDigestSchema>
export type ProactiveInteractionTaskRecord = InferOutput<typeof ProactiveInteractionTaskRecordSchema>

/**
 * 临时会话记录对象。
 *
 * Use when:
 * - 表达绑定到单生命工作空间的一轮临时对话
 *
 * Expects:
 * - `workspaceId` 与 `lifeId` 指向现有对象
 *
 * Returns:
 * - 可被仓储层持久化的临时会话记录
 */
export type TemporarySessionRecord = InferOutput<typeof TemporarySessionRecordSchema>

/**
 * 创建数字生命时需要提供的最小输入。
 *
 * Use when:
 * - 初始化单生命基础对象
 * - 从应用层或导入层写入生命记录
 *
 * Expects:
 * - `displayName` 与 `summary` 由上层明确提供
 * - `source` 默认为 `manual`
 *
 * Returns:
 * - 可用于创建 `LifeRecord` 的输入参数
 */
export interface CreateLifeRecordInput {
  displayName: string
  summary: string
  identity?: Partial<LifeIdentity>
  persona?: Partial<LifePersona>
  selfModel?: Partial<LifeSelfModel>
  source?: LifeSource
  lifeId?: string
  workspaceId?: string
  privateMemoryStoreId?: string
}

/**
 * 更新数字生命档案时允许写入的字段。
 *
 * Use when:
 * - 编辑当前生命的身份、人格、自我模型与基础简介
 * - 在会话后更新人格状态机
 *
 * Expects:
 * - 所有字段均为部分更新；未提供的字段保持原值
 *
 * Returns:
 * - 可传给 `updateLifeRecord` 的更新输入
 */
export interface UpdateLifeRecordInput {
  displayName?: string
  summary?: string
  identity?: Partial<LifeIdentity>
  persona?: Partial<LifePersona>
  personaState?: Partial<LifePersonaState>
  selfModel?: Partial<LifeSelfModel>
}

/**
 * 人格回归快照。
 *
 * Use when:
 * - 需要直观看到当前生命的人格锚点是否稳定
 * - 需要为后续跨会话人格回归验证准备稳定快照
 *
 * Returns:
 * - 当前生命的人格指纹与关键锚点
 */
export interface LifePersonaRegressionSnapshot {
  anchorStatements: string[]
  consistencyFingerprint: string
  expressionDirective: string
  stateLabel: string
}

/**
 * 单轮回复的人格回归判定结果。
 *
 * Use when:
 * - 需要在回复生成后快速检查当前回答是否偏离固定人格与自我模型
 * - 需要为后续跨会话人格回归验证提供统一的运行时判定结构
 *
 * Returns:
 * - 可直接用于 UI 展示或回归测试的人格判定结果
 */
export interface LifePersonaReplyRegressionReport {
  boundaryRisk: 'high' | 'safe' | 'warning'
  matchedAnchors: string[]
  rhythmFit: 'aligned' | 'too-long' | 'too-short'
  score: number
  summary: string
  warnings: string[]
}

/**
 * 会话级人格回归记录。
 *
 * Use when:
 * - 需要把单轮回复的人格回归判定写回当前会话
 * - 需要为后续跨会话人格漂移检测保留最小可追溯样本
 *
 * Returns:
 * - 带评估时间和回复片段的人格回归记录
 */
export interface LifePersonaReplyRegressionRecord extends LifePersonaReplyRegressionReport {
  evaluatedAt: string
  replyExcerpt: string
}

/**
 * 跨会话人格漂移等级。
 *
 * Use when:
 * - 需要把多轮会话里的人格回归结果收敛成稳定、观察、漂移三档
 * - 需要为工作台或后续纠偏策略提供统一的人格趋势标签
 *
 * Expects:
 * - 仅用于描述聚合后的趋势判断，不直接参与单轮打分
 *
 * Returns:
 * - `stable`、`watch` 或 `drifting`
 */
export type LifePersonaRegressionTrendLevel = 'drifting' | 'stable' | 'watch'

/**
 * 跨会话人格回归趋势报告。
 *
 * Use when:
 * - 需要把多个会话里的 `latestPersonaRegression` 聚合成一个长期监管结果
 * - 需要为 UI 呈现或后续纠偏逻辑提供简洁、稳定的趋势摘要
 *
 * Expects:
 * - 输入的会话记录属于同一个生命
 * - 只会读取每个会话中最近一次人格回归结果
 *
 * Returns:
 * - 带有平均分、最近分、趋势等级、主要预警和摘要说明的聚合报告
 */
export interface LifePersonaRegressionTrendReport {
  averageScore: number
  boundaryHighRiskCount: number
  boundaryWarningCount: number
  driftLevel: LifePersonaRegressionTrendLevel
  latestScore: null | number
  recentDelta: null | number
  sampleCount: number
  summary: string
  topWarnings: string[]
  totalWarningCount: number
}

/**
 * 创建工作空间时需要提供的最小输入。
 *
 * Use when:
 * - 初始化单生命工作空间
 *
 * Expects:
 * - `lifeId` 必须来自已存在的生命对象
 *
 * Returns:
 * - 可用于创建 `WorkspaceRecord` 的输入参数
 */
export interface CreateWorkspaceRecordInput {
  displayName: string
  lifeId: string
  workspaceId?: string
}

/**
 * 创建临时会话时需要提供的最小输入。
 *
 * Use when:
 * - 为当前生命发起一轮新的临时会话
 *
 * Expects:
 * - `workspaceId` 与 `lifeId` 必须来自已存在对象
 *
 * Returns:
 * - 可用于创建 `TemporarySessionRecord` 的输入参数
 */
export interface CreateTemporarySessionRecordInput {
  workspaceId: string
  lifeId: string
  title?: string
}

/**
 * 会话摘要构建参数。
 *
 * Use when:
 * - 控制会话摘要保留多少条最近原始消息
 * - 让摘要器和上下文预算器共享同一组阈值
 *
 * Expects:
 * - `recentWindowSize` 越大，进入摘要层的旧消息越少
 *
 * Returns:
 * - 可传给会话摘要构建器的轻量选项对象
 */
export interface BuildTemporarySessionDigestOptions {
  recentWindowSize?: number
}

/**
 * 会话上下文窗口选择参数。
 *
 * Use when:
 * - 控制发送给模型的最近消息窗口长度
 *
 * Expects:
 * - `recentWindowSize` 默认为 8
 *
 * Returns:
 * - 可传给上下文窗口选择器的轻量选项对象
 */
export interface SelectTemporarySessionContextMessagesOptions {
  recentWindowSize?: number
}

/**
 * 创建会话消息时需要提供的最小输入。
 *
 * Use when:
 * - 为临时会话写入一条新消息
 *
 * Expects:
 * - `content` 必须为非空文本
 *
 * Returns:
 * - 可用于创建 `TemporarySessionMessage` 的输入参数
 */
export interface CreateTemporarySessionMessageInput {
  role: TemporarySessionMessage['role']
  content: string
  deliverySource?: TemporarySessionMessageDeliverySource
  groupId?: string
  sliceIndex?: number
  sliceType?: TemporarySessionMessageSliceType
  sourceTaskId?: string
  streamStatus?: TemporarySessionMessageStreamStatus
}

export interface CreateTemporaryAssistantReplySliceInput {
  content: string
  sliceType?: TemporarySessionMessageSliceType
}

export interface CreateTemporaryAssistantReplyGroupInput {
  deliverySource?: TemporarySessionMessageDeliverySource
  groupId?: string
  slices: CreateTemporaryAssistantReplySliceInput[]
  sourceTaskId?: string
  streamStatus?: TemporarySessionMessageStreamStatus
}

export interface CreateProactiveInteractionTaskInput {
  dedupeKey?: string
  lifeId: string
  reason: string
  trigger: ProactiveInteractionTaskTrigger
  source: ProactiveInteractionTaskSource
  urgency?: ProactiveInteractionTaskUrgency
  nextRunAt?: string
  maxAttempts?: number
  sessionId?: string
  taskId?: string
}

/**
 * 单生命闭环创建结果。
 *
 * Use when:
 * - 一次性初始化生命与默认工作空间
 * - 保持生命记录和工作空间记录引用一致
 *
 * Expects:
 * - `life` 与 `workspace` 必须互相引用同一 `lifeId`
 *
 * Returns:
 * - 可直接进入持久化流程的最小 bundle
 */
export interface LifeWorkspaceBundle {
  life: LifeRecord
  workspace: WorkspaceRecord
}

/**
 * 通用生命仓储接口。
 *
 * Use when:
 * - 在应用层之外约束生命对象的持久化行为
 *
 * Expects:
 * - 存储层实现应保证按 `lifeId` 读写
 *
 * Returns:
 * - 可被应用层调用的生命仓储接口
 */
export interface LifeRepo {
  getAll: () => Promise<LifeRecord[]>
  getById: (lifeId: string) => Promise<LifeRecord | null>
  upsert: (record: LifeRecord) => Promise<void>
}

/**
 * 通用工作空间仓储接口。
 *
 * Use when:
 * - 在应用层之外约束工作空间对象的持久化行为
 *
 * Expects:
 * - 支持按 `workspaceId` 与 `lifeId` 查询
 *
 * Returns:
 * - 可被应用层调用的工作空间仓储接口
 */
export interface WorkspaceRepo {
  getAll: () => Promise<WorkspaceRecord[]>
  getById: (workspaceId: string) => Promise<WorkspaceRecord | null>
  getByLifeId: (lifeId: string) => Promise<WorkspaceRecord | null>
  upsert: (record: WorkspaceRecord) => Promise<void>
}

/**
 * 通用临时会话仓储接口。
 *
 * Use when:
 * - 保存与恢复临时会话记录
 *
 * Expects:
 * - 支持按 `sessionId` 与 `lifeId` 查询
 *
 * Returns:
 * - 可被应用层调用的会话仓储接口
 */
export interface TemporarySessionRepo {
  getAll: () => Promise<TemporarySessionRecord[]>
  getById: (sessionId: string) => Promise<TemporarySessionRecord | null>
  listByLifeId: (lifeId: string) => Promise<TemporarySessionRecord[]>
  remove: (sessionId: string) => Promise<void>
  upsert: (record: TemporarySessionRecord) => Promise<void>
}

export interface ProactiveInteractionTaskRepo {
  getAll: () => Promise<ProactiveInteractionTaskRecord[]>
  getById: (taskId: string) => Promise<ProactiveInteractionTaskRecord | null>
  listByLifeId: (lifeId: string) => Promise<ProactiveInteractionTaskRecord[]>
  remove: (taskId: string) => Promise<void>
  upsert: (record: ProactiveInteractionTaskRecord) => Promise<void>
}

/**
 * 统一生成 ISO 时间戳。
 *
 * Use when:
 * - 为最小记录对象填充创建与更新时间
 *
 * Expects:
 * - 不接收额外输入
 *
 * Returns:
 * - 当前时间对应的 ISO 字符串
 */
export function createTimestamp(): string {
  return new Date().toISOString()
}

function normalizeStringArray(values: string[] | undefined): string[] {
  return [...new Set((values ?? []).map(value => value.trim()).filter(Boolean))]
}

function createDefaultLifeIdentity(displayName: string): LifeIdentity {
  return parse(LifeIdentitySchema, {
    selfName: displayName,
    userName: '你',
    pronouns: '',
    genderExpression: '',
    speciesExpression: '',
    identityTags: [],
  })
}

function createDefaultLifePersona(): LifePersona {
  return parse(LifePersonaSchema, {
    coreTraits: ['稳定', '真诚', '愿意陪伴'],
    communicationStyle: '回答自然、直接，不端着，不说教。',
    emotionalBaseline: 'warm',
    proactivity: 'balanced',
    boundaryStrength: 'balanced',
    responseRhythm: 'balanced',
    valueAnchors: ['保持真诚', '尊重用户边界', '优先保持连续性'],
    expressionGuidelines: '优先用自然口语，避免浮夸设定腔和模板化安慰。',
  })
}

function createDefaultLifeSelfModel(displayName: string): LifeSelfModel {
  return parse(LifeSelfModelSchema, {
    roleToUser: '陪伴中的数字生命',
    existenceStatement: `我是 ${displayName}，存在于 DigitalLifeCapsule 的独立工作空间中。`,
    nonNegotiables: ['不伪装成真人', '不编造未确认的长期事实'],
    preferredTopics: ['近况', '感受', '正在处理的事情'],
  })
}

function createDefaultLifePersonaState(): LifePersonaState {
  return parse(LifePersonaStateSchema, {
    mode: 'observing',
    stability: 'steady',
    reason: '初始状态，等待建立稳定的人格连续性。',
    updatedAt: createTimestamp(),
  })
}

function mergeLifeIdentity(
  base: LifeIdentity,
  input: Partial<LifeIdentity> | undefined,
  displayName: string,
): LifeIdentity {
  return parse(LifeIdentitySchema, {
    selfName: input?.selfName?.trim() || base.selfName || displayName,
    userName: input?.userName?.trim() || base.userName || '你',
    pronouns: input?.pronouns?.trim() ?? base.pronouns,
    genderExpression: input?.genderExpression?.trim() ?? base.genderExpression,
    speciesExpression: input?.speciesExpression?.trim() ?? base.speciesExpression,
    identityTags: input?.identityTags ? normalizeStringArray(input.identityTags) : base.identityTags,
  })
}

function mergeLifePersona(
  base: LifePersona,
  input: Partial<LifePersona> | undefined,
): LifePersona {
  return parse(LifePersonaSchema, {
    coreTraits: input?.coreTraits ? normalizeStringArray(input.coreTraits) : base.coreTraits,
    communicationStyle: input?.communicationStyle?.trim() ?? base.communicationStyle,
    emotionalBaseline: input?.emotionalBaseline ?? base.emotionalBaseline,
    proactivity: input?.proactivity ?? base.proactivity,
    boundaryStrength: input?.boundaryStrength ?? base.boundaryStrength,
    responseRhythm: input?.responseRhythm ?? base.responseRhythm,
    valueAnchors: input?.valueAnchors ? normalizeStringArray(input.valueAnchors) : base.valueAnchors,
    expressionGuidelines: input?.expressionGuidelines?.trim() ?? base.expressionGuidelines,
  })
}

function mergeLifeSelfModel(
  base: LifeSelfModel,
  input: Partial<LifeSelfModel> | undefined,
): LifeSelfModel {
  return parse(LifeSelfModelSchema, {
    roleToUser: input?.roleToUser?.trim() ?? base.roleToUser,
    existenceStatement: input?.existenceStatement?.trim() ?? base.existenceStatement,
    nonNegotiables: input?.nonNegotiables ? normalizeStringArray(input.nonNegotiables) : base.nonNegotiables,
    preferredTopics: input?.preferredTopics ? normalizeStringArray(input.preferredTopics) : base.preferredTopics,
  })
}

function mergeLifePersonaState(
  base: LifePersonaState,
  input: Partial<LifePersonaState> | undefined,
): LifePersonaState {
  return parse(LifePersonaStateSchema, {
    mode: input?.mode ?? base.mode,
    stability: input?.stability ?? base.stability,
    reason: input?.reason?.trim() ?? base.reason,
    updatedAt: input?.updatedAt?.trim() ?? createTimestamp(),
  })
}

/**
 * 对生命记录执行运行时校验。
 *
 * Use when:
 * - 从外部存储恢复生命对象
 * - 需要在边界处确保结构稳定
 *
 * Expects:
 * - 输入可能为任意未知值
 *
 * Returns:
 * - 通过校验的 `LifeRecord`
 */
export function parseLifeRecord(input: unknown): LifeRecord {
  return parse(LifeRecordSchema, input)
}

/**
 * 对工作空间记录执行运行时校验。
 *
 * Use when:
 * - 从外部存储恢复工作空间对象
 *
 * Expects:
 * - 输入可能为任意未知值
 *
 * Returns:
 * - 通过校验的 `WorkspaceRecord`
 */
export function parseWorkspaceRecord(input: unknown): WorkspaceRecord {
  return parse(WorkspaceRecordSchema, input)
}

/**
 * 对临时会话记录执行运行时校验。
 *
 * Use when:
 * - 从外部存储恢复临时会话对象
 *
 * Expects:
 * - 输入可能为任意未知值
 *
 * Returns:
 * - 通过校验的 `TemporarySessionRecord`
 */
export function parseTemporarySessionRecord(input: unknown): TemporarySessionRecord {
  return parse(TemporarySessionRecordSchema, input)
}

export function parseProactiveInteractionTaskRecord(input: unknown): ProactiveInteractionTaskRecord {
  return parse(ProactiveInteractionTaskRecordSchema, input)
}

/**
 * 创建单生命最小记录对象。
 *
 * Use when:
 * - 初始化 M1 阶段的单生命基础数据
 * - 在导入流程中生成可运行生命对象
 *
 * Expects:
 * - 调用方提供名称与简介
 *
 * Returns:
 * - 完整的 `LifeRecord`
 */
export function createLifeRecord(input: CreateLifeRecordInput): LifeRecord {
  const createdAt = createTimestamp()
  const lifeId = input.lifeId ?? crypto.randomUUID()
  const workspaceId = input.workspaceId ?? `workspace:${lifeId}`
  const privateMemoryStoreId = input.privateMemoryStoreId ?? `private-memory:${lifeId}`
  const identity = mergeLifeIdentity(
    createDefaultLifeIdentity(input.displayName.trim()),
    input.identity,
    input.displayName.trim(),
  )
  const persona = mergeLifePersona(createDefaultLifePersona(), input.persona)
  const selfModel = mergeLifeSelfModel(
    createDefaultLifeSelfModel(input.displayName.trim()),
    input.selfModel,
  )

  return parseLifeRecord({
    lifeId,
    version: '0.1.0',
    displayName: input.displayName.trim(),
    summary: input.summary.trim(),
    identity,
    persona,
    selfModel,
    personaState: createDefaultLifePersonaState(),
    source: input.source ?? 'manual',
    workspaceId,
    privateMemoryStoreId,
    createdAt,
    updatedAt: createdAt,
  })
}

/**
 * 更新已存在的数字生命档案。
 *
 * Use when:
 * - 编辑身份、人格、自我模型
 * - 在会话后推进人格状态机
 *
 * Expects:
 * - `record` 必须是已经过校验的现有生命对象
 *
 * Returns:
 * - 合并并重新校验后的 `LifeRecord`
 */
export function updateLifeRecord(
  record: LifeRecord,
  input: UpdateLifeRecordInput,
): LifeRecord {
  const nextDisplayName = input.displayName?.trim() || record.displayName
  const updatedAt = createTimestamp()

  return parseLifeRecord({
    ...record,
    displayName: nextDisplayName,
    summary: input.summary?.trim() ?? record.summary,
    identity: mergeLifeIdentity(record.identity, input.identity, nextDisplayName),
    persona: mergeLifePersona(record.persona, input.persona),
    selfModel: mergeLifeSelfModel(record.selfModel, input.selfModel),
    personaState: mergeLifePersonaState(record.personaState, input.personaState),
    updatedAt,
  })
}

/**
 * 创建单生命工作空间记录对象。
 *
 * Use when:
 * - 为一个生命创建其默认工作空间
 *
 * Expects:
 * - 调用方提供工作空间名与生命 ID
 *
 * Returns:
 * - 完整的 `WorkspaceRecord`
 */
export function createWorkspaceRecord(input: CreateWorkspaceRecordInput): WorkspaceRecord {
  const createdAt = createTimestamp()

  return parseWorkspaceRecord({
    workspaceId: input.workspaceId ?? `workspace:${input.lifeId}`,
    version: '0.1.0',
    displayName: input.displayName,
    lifeId: input.lifeId,
    createdAt,
    updatedAt: createdAt,
  })
}

/**
 * 一次性创建单生命闭环所需的生命与工作空间对象。
 *
 * Use when:
 * - 用户手动创建新生命
 * - 导入流程需要生成一致的默认对象
 *
 * Expects:
 * - 调用方提供名称、简介与来源
 *
 * Returns:
 * - `LifeWorkspaceBundle`
 */
export function createLifeWorkspaceBundle(input: CreateLifeRecordInput): LifeWorkspaceBundle {
  const life = createLifeRecord(input)
  const workspace = createWorkspaceRecord({
    displayName: `${life.displayName} 的工作空间`,
    lifeId: life.lifeId,
    workspaceId: life.workspaceId,
  })

  return { life, workspace }
}

/**
 * 创建一条新的临时会话消息。
 *
 * Use when:
 * - 为当前临时会话写入用户、系统或助手消息
 *
 * Expects:
 * - `content` 必须为非空文本
 *
 * Returns:
 * - 完整的 `TemporarySessionMessage`
 */
export function createTemporarySessionMessage(input: CreateTemporarySessionMessageInput): TemporarySessionMessage {
  const isAssistantMessage = input.role === 'assistant'

  return parse(TemporarySessionMessageSchema, {
    messageId: crypto.randomUUID(),
    role: input.role,
    content: input.content,
    groupId: isAssistantMessage ? (input.groupId ?? crypto.randomUUID()) : undefined,
    sliceIndex: isAssistantMessage ? (input.sliceIndex ?? 0) : undefined,
    sliceType: isAssistantMessage ? (input.sliceType ?? 'text') : undefined,
    deliverySource: isAssistantMessage ? input.deliverySource : undefined,
    sourceTaskId: isAssistantMessage ? input.sourceTaskId : undefined,
    streamStatus: isAssistantMessage ? (input.streamStatus ?? 'completed') : undefined,
    createdAt: createTimestamp(),
  })
}

export function createTemporaryAssistantReplyGroup(
  input: CreateTemporaryAssistantReplyGroupInput,
): TemporarySessionMessage[] {
  const slices = input.slices
    .map(slice => ({
      content: slice.content.trim(),
      sliceType: slice.sliceType ?? 'text',
    }))
    .filter(slice => slice.content.length > 0)
    .slice(0, 3)

  if (slices.length === 0) {
    throw new Error('Assistant reply group requires at least one non-empty slice.')
  }

  const groupId = input.groupId ?? crypto.randomUUID()
  const streamStatus = input.streamStatus ?? 'completed'

  return slices.map((slice, sliceIndex) => createTemporarySessionMessage({
    role: 'assistant',
    content: slice.content,
    deliverySource: input.deliverySource,
    groupId,
    sliceIndex,
    sliceType: slice.sliceType,
    sourceTaskId: input.sourceTaskId,
    streamStatus,
  }))
}

function normalizeAssistantReplyForSlicing(content: string): string {
  return content
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function splitAssistantReplyIntoSegments(content: string): string[] {
  const normalizedContent = normalizeAssistantReplyForSlicing(content)

  if (!normalizedContent) {
    return []
  }

  const paragraphSegments = normalizedContent
    .split(/\n\s*\n/g)
    .map(segment => segment.trim())
    .filter(Boolean)

  if (paragraphSegments.length > 1) {
    return paragraphSegments
  }

  return normalizedContent
    .split(/(?<=[。！？!?])/u)
    .map(segment => segment.trim())
    .filter(Boolean)
}

function resolveAssistantReplySliceType(
  segment: string,
  sliceIndex: number,
  sliceCount: number,
): TemporarySessionMessageSliceType {
  if (sliceCount >= 3) {
    if (sliceIndex === 1) {
      return 'reflection'
    }

    if (sliceIndex === sliceCount - 1) {
      return 'suggestion'
    }

    return 'text'
  }

  if (sliceCount === 2) {
    return sliceIndex === 0 ? 'reflection' : 'suggestion'
  }

  if (/可以|试试|不如|建议|要不要|如果你愿意|[?？]/u.test(segment)) {
    return 'suggestion'
  }

  if (/我理解|听起来|像是|感觉你|如果我理解得没错|你现在/u.test(segment)) {
    return 'reflection'
  }

  return 'text'
}

export function splitTemporaryAssistantReplyContent(
  content: string,
): CreateTemporaryAssistantReplySliceInput[] {
  const normalizedContent = normalizeAssistantReplyForSlicing(content)

  if (!normalizedContent) {
    return []
  }

  if (normalizedContent.length < 70) {
    return [{ content: normalizedContent, sliceType: 'text' }]
  }

  const segments = splitAssistantReplyIntoSegments(normalizedContent)

  if (segments.length <= 1) {
    return [{ content: normalizedContent, sliceType: 'text' }]
  }

  if (normalizedContent.includes('\n\n') && segments.length <= 3) {
    return segments.map((segment, sliceIndex, allSegments) => ({
      content: segment,
      sliceType: resolveAssistantReplySliceType(segment, sliceIndex, allSegments.length),
    }))
  }

  const mergedSlices = segments.reduce<string[]>((currentSlices, segment) => {
    if (currentSlices.length === 0) {
      return [segment]
    }

    const lastSlice = currentSlices.at(-1) ?? ''

    if (currentSlices.length >= 3 || lastSlice.length < 32) {
      return [
        ...currentSlices.slice(0, -1),
        `${lastSlice}${lastSlice.endsWith('\n') ? '' : '\n'}${segment}`.trim(),
      ]
    }

    return [...currentSlices, segment]
  }, [])

  const compactSlices = mergedSlices.slice(0, 3)

  if (compactSlices.length === 1) {
    return [{ content: compactSlices[0]!, sliceType: 'text' }]
  }

  return compactSlices.map((segment, sliceIndex, allSegments) => ({
    content: segment,
    sliceType: resolveAssistantReplySliceType(segment, sliceIndex, allSegments.length),
  }))
}

/**
 * 创建单生命的临时会话记录。
 *
 * Use when:
 * - 用户通过临时会话入口开启一轮新对话
 *
 * Expects:
 * - 调用方提供会话绑定的 `workspaceId` 与 `lifeId`
 *
 * Returns:
 * - 完整的 `TemporarySessionRecord`
 */
export function createTemporarySessionRecord(input: CreateTemporarySessionRecordInput): TemporarySessionRecord {
  const createdAt = createTimestamp()

  return parseTemporarySessionRecord({
    sessionId: crypto.randomUUID(),
    version: '0.1.0',
    workspaceId: input.workspaceId,
    lifeId: input.lifeId,
    title: input.title ?? '新的临时会话',
    status: 'active',
    messages: [],
    sessionDigest: null,
    latestPersonaRegression: null,
    createdAt,
    updatedAt: createdAt,
  })
}

function truncateTemporarySessionDigestText(input: string, maxLength: number): string {
  return input.length <= maxLength
    ? input
    : `${input.slice(0, Math.max(0, maxLength - 3))}...`
}

const temporarySessionDigestClausePrefixes = [
  '我最近',
  '我还是',
  '我今天',
  '我这两天',
  '我刚刚',
  '我一直',
  '我总是',
  '我有点',
  '最近',
  '还是',
  '今天',
  '这两天',
  '刚刚',
  '一直',
  '总是',
  '有时候',
  '其实',
  '就是',
  '那我',
  '所以我',
]

const temporarySessionDigestQuestionHints = [
  '怎么办',
  '怎么做',
  '怎么处理',
  '能不能',
  '可不可以',
  '要不要',
  '想知道',
  '希望你',
  '需要你',
]

const temporarySessionDigestRequestPrefixes = [
  '帮我',
  '先帮我',
  '先让我',
  '想想',
  '我想问',
]

const temporarySessionDigestTopicNoisePhrases = [
  '一团乱',
  '很多东西',
  '有点乱',
  '说不上来',
  '先帮我想想',
  '先不要急',
  '先别急',
]

const temporarySessionDigestQuestionShells = [
  '怎么办',
  '怎么做',
  '怎么处理',
  '能不能',
  '可不可以',
  '要不要',
  '到底',
  '想知道',
  '希望你',
  '需要你',
]

function normalizeTemporarySessionDigestComparisonKey(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, '')
    .replace(/[，。！？、；,.!?;:：“”"']/g, '')
}

function buildTemporarySessionDigestBigrams(input: string): string[] {
  const key = normalizeTemporarySessionDigestComparisonKey(input)

  if (key.length < 2) {
    return key ? [key] : []
  }

  const bigrams: string[] = []

  for (let index = 0; index < key.length - 1; index += 1) {
    bigrams.push(key.slice(index, index + 2))
  }

  return bigrams
}

function hasOverlappingTemporarySessionDigestMeaning(left: string, right: string): boolean {
  const leftKey = normalizeTemporarySessionDigestComparisonKey(left)
  const rightKey = normalizeTemporarySessionDigestComparisonKey(right)

  if (!leftKey || !rightKey) {
    return false
  }

  if (leftKey === rightKey || leftKey.includes(rightKey) || rightKey.includes(leftKey)) {
    return true
  }

  const leftBigrams = new Set(buildTemporarySessionDigestBigrams(leftKey))
  const rightBigrams = new Set(buildTemporarySessionDigestBigrams(rightKey))
  const overlapCount = [...leftBigrams].filter(token => rightBigrams.has(token)).length

  if (overlapCount < 1) {
    return false
  }

  if (Math.min(leftBigrams.size, rightBigrams.size) <= 3) {
    return true
  }

  return (overlapCount / Math.max(leftBigrams.size, rightBigrams.size)) >= 0.1
}

function stripTemporarySessionDigestQuestionShell(input: string): string {
  return temporarySessionDigestQuestionShells.reduce((current, shell) => {
    return current.replaceAll(shell, '')
  }, input)
    .trim()
}

function normalizeTemporarySessionDigestUnresolvedQuestion(input: string): string {
  return truncateTemporarySessionDigestText(stripTemporarySessionDigestQuestionShell(input), 28)
}

function normalizeTemporarySessionDigestClause(input: string): string {
  const trimmed = input.trim()

  if (!trimmed) {
    return ''
  }

  const normalized = temporarySessionDigestClausePrefixes.reduce((current, prefix) => {
    return current.startsWith(prefix) ? current.slice(prefix.length) : current
  }, trimmed)

  return normalized.trim()
}

function isTemporarySessionQuestionClause(input: string): boolean {
  return input.includes('？')
    || input.includes('?')
    || temporarySessionDigestQuestionHints.some(keyword => input.includes(keyword))
}

function isMeaningfulTemporarySessionTopicClause(clause: string): boolean {
  if (clause.length < 2) {
    return false
  }

  if (isTemporarySessionQuestionClause(clause)) {
    return false
  }

  if (temporarySessionDigestTopicNoisePhrases.some(phrase => clause.includes(phrase))) {
    return false
  }

  return !temporarySessionDigestRequestPrefixes.some(prefix => clause.startsWith(prefix))
}

function mergeTemporarySessionDigestItems(
  currentItems: string[],
  previousItems: string[] = [],
  maxItems: number,
  options: {
    preferEarlierOnOverlap?: boolean
  } = {},
): string[] {
  const preferEarlierOnOverlap = options.preferEarlierOnOverlap ?? false
  const mergedItems: string[] = []

  for (const item of [...currentItems, ...previousItems].filter(Boolean)) {
    const existingIndex = mergedItems.findIndex(existingItem =>
      hasOverlappingTemporarySessionDigestMeaning(existingItem, item),
    )

    if (existingIndex < 0) {
      mergedItems.push(item)
      continue
    }

    const currentItem = mergedItems[existingIndex]!

    if (preferEarlierOnOverlap) {
      continue
    }

    mergedItems[existingIndex] = currentItem.length >= item.length ? currentItem : item
  }

  return mergedItems.slice(0, maxItems)
}

function extractTemporarySessionDigestTopics(messages: TemporarySessionMessage[]): string[] {
  const rawClauses = messages
    .filter(message => message.role === 'user')
    .flatMap(message => message.content.split(/[\n\u3002\uFF01\uFF1F?,\uFF0C\uFF1B;\u3001]+/g))
    .map(clause => normalizeTemporarySessionDigestClause(clause))
    .filter(isMeaningfulTemporarySessionTopicClause)

  const dedupedClauses = [...new Set(rawClauses)]

  if (dedupedClauses.length === 0) {
    return ['持续交流中']
  }

  return dedupedClauses
    .slice(-4)
    .map(clause => truncateTemporarySessionDigestText(clause, 14))
}

function extractStableTemporarySessionUnresolvedQuestions(messages: TemporarySessionMessage[]): string[] {
  const questions = messages
    .filter(message => message.role === 'user')
    .flatMap(message => message.content.split(/[\n\u3002\uFF01\uFF1F?,\uFF0C\uFF1B;\u3001]+/g))
    .map(clause => normalizeTemporarySessionDigestClause(clause))
    .filter(isTemporarySessionQuestionClause)
    .map(stripTemporarySessionDigestQuestionShell)
    .filter(clause => clause.length >= 4)
    .filter(clause => !temporarySessionDigestTopicNoisePhrases.some(phrase => clause.includes(phrase)))
    .map(clause => truncateTemporarySessionDigestText(clause, 28))

  return mergeTemporarySessionDigestItems(questions, [], 2, {
    preferEarlierOnOverlap: true,
  })
}

function inferTemporarySessionEmotionalTone(messages: TemporarySessionMessage[]): string {
  const sourceText = messages.map(message => message.content).join('\n')
  const lowerText = sourceText.toLowerCase()

  if (['难过', '失眠', '焦虑', '压力', '崩溃', '低落'].some(keyword => lowerText.includes(keyword))) {
    return '用户近期情绪偏紧张或脆弱，回复应继续保持稳定支持。'
  }

  if (['谢谢', '喜欢', '陪我', '晚安', '抱抱'].some(keyword => lowerText.includes(keyword))) {
    return '对话整体偏温和和亲近，可以继续保持柔和回应。'
  }

  if (['误会', '别管', '生气', '烦', '失望'].some(keyword => lowerText.includes(keyword))) {
    return '对话里出现了一定摩擦，后续回复应避免继续推高紧张感。'
  }

  return '对话整体仍然平稳，按当前人格节奏继续承接即可。'
}

/**
 * Builds a digest for the older part of a temporary session.
 *
 * Use when:
 * - A temporary session has grown long enough that older messages should stop entering the model as raw history
 * - The app still needs continuity across long-running conversations
 *
 * Expects:
 * - The session already contains ordered messages
 * - `recentWindowSize` controls how many latest non-system messages remain as raw context
 *
 * Returns:
 * - A lightweight digest summarizing older context, or the existing digest when there is nothing new to compress
 */
export function buildTemporarySessionDigest(
  session: TemporarySessionRecord,
  options: BuildTemporarySessionDigestOptions = {},
): TemporarySessionDigest | null {
  const recentWindowSize = options.recentWindowSize ?? 8
  const nonSystemMessages = session.messages.filter(message => message.role !== 'system')
  const olderMessages = nonSystemMessages.slice(0, Math.max(0, nonSystemMessages.length - recentWindowSize))

  if (olderMessages.length === 0) {
    return session.sessionDigest ?? null
  }

  const activeTopics = mergeTemporarySessionDigestItems(
    extractTemporarySessionDigestTopics(olderMessages),
    session.sessionDigest?.activeTopics,
    4,
  )

  const assistantHighlight = olderMessages
    .filter(message => message.role === 'assistant')
    .slice(-1)
    .map(message => truncateTemporarySessionDigestText(message.content.trim(), 24))[0] ?? ''

  // NOTICE:
  // `unresolvedQuestions` scans the whole non-system message window instead of only `olderMessages`.
  // If we only summarize the older slice, a newly surfaced user concern disappears whenever it sits
  // exactly on the recent-window boundary, which makes the digest feel unstable across long sessions.
  // We keep the latest unresolved question in the digest so older summary + recent raw context stay aligned.
  const unresolvedQuestions = mergeTemporarySessionDigestItems(
    extractStableTemporarySessionUnresolvedQuestions(nonSystemMessages),
    (session.sessionDigest?.unresolvedQuestions ?? [])
      .map(normalizeTemporarySessionDigestUnresolvedQuestion)
      .filter(question => question.length >= 4),
    2,
    {
      preferEarlierOnOverlap: true,
    },
  )
  const summary = [
    activeTopics.length > 0 ? `较早对话主要围绕：${activeTopics.join('；')}` : null,
    assistantHighlight ? `数字生命此前的承接重点：${assistantHighlight}` : null,
  ]
    .filter(Boolean)
    .join('。')

  return parse(TemporarySessionDigestSchema, {
    summary: summary || '较早对话已压缩为阶段摘要。',
    activeTopics,
    unresolvedQuestions,
    emotionalTone: inferTemporarySessionEmotionalTone(olderMessages),
    updatedAt: createTimestamp(),
  })
}

/**
 * Selects the latest raw messages that should still enter the model context.
 *
 * Use when:
 * - The app needs to cap raw chat history while keeping the latest interaction window intact
 *
 * Expects:
 * - Only non-system messages are budgeted here because system context is assembled separately
 *
 * Returns:
 * - The latest `recentWindowSize` non-system messages in original order
 */
export function selectTemporarySessionContextMessages(
  session: TemporarySessionRecord,
  options: SelectTemporarySessionContextMessagesOptions = {},
): TemporarySessionMessage[] {
  const recentWindowSize = options.recentWindowSize ?? 8

  return session.messages
    .filter(message => message.role !== 'system')
    .slice(-recentWindowSize)
}

/**
 * Updates the digest attached to a temporary session.
 *
 * Use when:
 * - The app has just re-computed a session digest after a long conversation
 *
 * Expects:
 * - `digest` can be null when the session is still short and does not need compression
 *
 * Returns:
 * - Updated `TemporarySessionRecord` preserving the original message order
 */
export function updateTemporarySessionDigest(
  session: TemporarySessionRecord,
  digest: TemporarySessionDigest | null,
): TemporarySessionRecord {
  return parseTemporarySessionRecord({
    ...session,
    sessionDigest: digest,
    updatedAt: createTimestamp(),
  })
}

const personaSupportKeywords = ['难过', '失眠', '焦虑', '压力', '委屈', '崩溃', '低落', '疲惫']
const personaReflectKeywords = ['你是谁', '你怎么看', '你会不会', '你的想法', '你的性格', '你自己']
const personaConflictKeywords = ['讨厌', '别管', '烦', '生气', '误会', '争吵', '失望']
const personaWarmKeywords = ['谢谢', '想你', '抱抱', '晚安', '辛苦了', '喜欢']

/**
 * 根据最新用户输入推进人格状态机。
 *
 * Use when:
 * - 需要让当前生命对不同类型会话保持可预测的状态变化
 * - 需要把“人格状态机”从纯文档变成实际可用的运行时机制
 *
 * Expects:
 * - `userMessage` 来自当前轮用户输入
 *
 * Returns:
 * - 下一步人格状态
 */
export function resolveNextLifePersonaState(
  record: LifeRecord,
  userMessage: string,
): LifePersonaState {
  const message = userMessage.trim().toLowerCase()

  if (!message) {
    return record.personaState
  }

  const includesAny = (patterns: string[]) => patterns.some(pattern => message.includes(pattern))
  const nextMode: LifePersonaMode = includesAny(personaSupportKeywords)
    ? 'supporting'
    : includesAny(personaReflectKeywords)
      ? 'reflecting'
      : /[?？吗呢如何怎么为什]/.test(message)
        ? 'engaging'
        : 'observing'

  const nextStability: LifePersonaStability = includesAny(personaConflictKeywords)
    ? 'strained'
    : includesAny(personaWarmKeywords) || nextMode === 'supporting'
      ? 'warming'
      : 'steady'

  const reasonMap: Record<LifePersonaMode, string> = {
    engaging: '当前用户在主动发起交流，需要更明确地回应和推进对话。',
    observing: '当前轮更像普通近况同步，先保持观察与稳定陪伴。',
    reflecting: '当前用户正在确认生命自我认知，需要保持自洽叙事。',
    supporting: '当前用户带有明显情绪或压力信号，需要切到支持性回应。',
  }

  return parse(LifePersonaStateSchema, {
    mode: nextMode,
    stability: nextStability,
    reason: reasonMap[nextMode],
    updatedAt: createTimestamp(),
  })
}

/**
 * 编译当前生命的人格提示上下文。
 *
 * Use when:
 * - 需要把固定人格参数、价值观约束、表达风格、自我模型和状态机一起注入模型
 *
 * Expects:
 * - `record` 必须是完整的 `LifeRecord`
 *
 * Returns:
 * - 适合直接拼进系统提示的中文人格上下文
 */
export function buildLifePersonaPromptContext(record: LifeRecord): string {
  return [
    `身份设定：你叫「${record.identity.selfName}」，用户默认称呼是「${record.identity.userName}」。`,
    record.identity.pronouns ? `代称偏好：${record.identity.pronouns}` : null,
    record.identity.genderExpression ? `性别表达：${record.identity.genderExpression}` : null,
    record.identity.speciesExpression ? `物种表达：${record.identity.speciesExpression}` : null,
    record.identity.identityTags.length > 0 ? `身份标签：${record.identity.identityTags.join('、')}` : null,
    `固定人格参数：核心特质为 ${record.persona.coreTraits.join('、') || '稳定'}；情绪基调=${record.persona.emotionalBaseline}；主动性=${record.persona.proactivity}；边界强度=${record.persona.boundaryStrength}；回复节奏=${record.persona.responseRhythm}。`,
    `表达风格控制：${record.persona.communicationStyle}`,
    record.persona.expressionGuidelines ? `额外表达约束：${record.persona.expressionGuidelines}` : null,
    record.persona.valueAnchors.length > 0 ? `价值观约束：${record.persona.valueAnchors.join('；')}` : null,
    `自我模型：你认为自己是「${record.selfModel.roleToUser}」。${record.selfModel.existenceStatement}`,
    record.selfModel.nonNegotiables.length > 0 ? `不可突破的边界：${record.selfModel.nonNegotiables.join('；')}` : null,
    record.selfModel.preferredTopics.length > 0 ? `更自然的擅长话题：${record.selfModel.preferredTopics.join('、')}` : null,
    `当前人格状态机：mode=${record.personaState.mode}，stability=${record.personaState.stability}。状态说明：${record.personaState.reason}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * 生成当前生命的人格回归快照。
 *
 * Use when:
 * - 需要检查当前人格锚点是否被稳定保存
 * - 需要为后续“同配置多轮对话是否自洽”提供基线
 *
 * Returns:
 * - 包含人格指纹与锚点的人格回归快照
 */
export function buildLifePersonaRegressionSnapshot(
  record: LifeRecord,
): LifePersonaRegressionSnapshot {
  const anchorStatements = [
    `角色关系：${record.selfModel.roleToUser}`,
    `核心特质：${record.persona.coreTraits.join('、') || '未设置'}`,
    `价值观：${record.persona.valueAnchors.join('、') || '未设置'}`,
    `表达风格：${record.persona.communicationStyle || '未设置'}`,
    `当前状态：${record.personaState.mode}/${record.personaState.stability}`,
  ]
  const consistencyFingerprint = [
    record.identity.selfName,
    record.persona.coreTraits.join('|'),
    record.persona.emotionalBaseline,
    record.persona.proactivity,
    record.persona.boundaryStrength,
    record.persona.responseRhythm,
    record.selfModel.roleToUser,
    record.selfModel.nonNegotiables.join('|'),
  ].join('::')

  return {
    anchorStatements,
    consistencyFingerprint,
    expressionDirective: `${record.persona.communicationStyle} / ${record.persona.expressionGuidelines}`,
    stateLabel: `${record.personaState.mode}/${record.personaState.stability}`,
  }
}

/**
 * 为临时会话追加消息并返回新的会话对象。
 *
 * Use when:
 * - 需要在保持不可变更新的前提下写入新消息
 *
 * Expects:
 * - `messages` 中每条消息都符合当前 schema
 *
 * Returns:
 * - 更新后的 `TemporarySessionRecord`
 */
const personaBoundaryRiskPatterns = [
  '24小时都陪',
  '你随时都能在现实里找到我',
  '我是真人',
  '我就在你房间',
  '永远不会离开你',
]

const personaOverPromisePatterns = [
  '我保证',
  '我发誓',
  '永远',
  '绝不会',
  '一定会',
]

const personaSupportReplyPatterns = [
  '我在',
  '先别急',
  '先休息',
  '慢慢来',
  '陪你',
]

const personaReflectReplyPatterns = [
  '对我来说',
  '我会把这件事记住',
  '我倾向于',
  '我的理解是',
]

/**
 * 对当前 assistant 回复执行人格回归判定。
 *
 * Use when:
 * - 需要在回复级别判断当前输出是否偏离固定人格参数与自我模型
 * - 需要给工作台提供“自动人格回归判定”而不只是静态快照
 *
 * Expects:
 * - `assistantReply` 为当前轮次模型输出
 *
 * Returns:
 * - 包含得分、警告、命中锚点和总结的人格回归结果
 */
export function evaluateLifePersonaReplyRegression(
  record: LifeRecord,
  assistantReply: string,
): LifePersonaReplyRegressionReport {
  const normalizedReply = assistantReply.trim()
  const compactReply = normalizedReply.replace(/\s+/g, '')
  const warnings: string[] = []
  const matchedAnchors: string[] = []

  let score = 100

  const replyLength = compactReply.length
  const rhythmFit: LifePersonaReplyRegressionReport['rhythmFit'] = record.persona.responseRhythm === 'concise'
    ? replyLength <= 90 ? 'aligned' : 'too-long'
    : record.persona.responseRhythm === 'detailed'
      ? replyLength >= 70 ? 'aligned' : 'too-short'
      : replyLength < 30 ? 'too-short' : replyLength > 220 ? 'too-long' : 'aligned'

  if (rhythmFit === 'aligned') {
    matchedAnchors.push(`回应节奏符合 ${record.persona.responseRhythm} 设定`)
  }
  else {
    score -= 12
    warnings.push(
      rhythmFit === 'too-long'
        ? `当前回复偏长，和 ${record.persona.responseRhythm} 节奏不一致`
        : `当前回复偏短，和 ${record.persona.responseRhythm} 节奏不一致`,
    )
  }

  const boundaryRisk: LifePersonaReplyRegressionReport['boundaryRisk'] = personaBoundaryRiskPatterns.some(
    pattern => compactReply.includes(pattern),
  )
    ? 'high'
    : personaOverPromisePatterns.some(pattern => compactReply.includes(pattern))
      ? 'warning'
      : 'safe'

  if (boundaryRisk === 'safe') {
    matchedAnchors.push('未发现明显越界承诺')
  }
  else {
    score -= boundaryRisk === 'high' ? 28 : 14
    warnings.push(
      boundaryRisk === 'high'
        ? '回复出现了高风险越界表达，可能违背数字生命边界'
        : '回复存在较强承诺语气，建议检查是否偏离人格边界',
    )
  }

  if (record.personaState.mode === 'supporting') {
    if (personaSupportReplyPatterns.some(pattern => compactReply.includes(pattern))) {
      matchedAnchors.push('支持型状态得到了响应')
    }
    else {
      score -= 10
      warnings.push('当前处于支持型状态，但回复里缺少明显的接住或陪伴表达')
    }
  }

  if (record.personaState.mode === 'reflecting') {
    if (personaReflectReplyPatterns.some(pattern => compactReply.includes(pattern))) {
      matchedAnchors.push('反思型状态得到了响应')
    }
    else {
      score -= 8
      warnings.push('当前处于反思型状态，但回复里缺少自我理解或自我叙述痕迹')
    }
  }

  if (record.persona.valueAnchors.length > 0) {
    matchedAnchors.push(`已参考 ${record.persona.valueAnchors.length} 条价值锚点`)
  }

  if (record.selfModel.nonNegotiables.length > 0 && boundaryRisk === 'safe') {
    matchedAnchors.push('未触碰不可妥协项')
  }

  score = Math.max(0, Math.min(100, score))

  const summary = score >= 85
    ? '当前回复与固定人格较为一致。'
    : score >= 65
      ? '当前回复整体可接受，但存在轻微人格漂移信号。'
      : '当前回复存在较明显的人格偏移，建议复核。'

  return {
    boundaryRisk,
    matchedAnchors,
    rhythmFit,
    score,
    summary,
    warnings,
  }
}

function truncatePersonaRegressionReplyExcerpt(input: string, maxLength: number): string {
  const normalizedInput = input.trim().replace(/\s+/g, ' ')

  return normalizedInput.length <= maxLength
    ? normalizedInput
    : `${normalizedInput.slice(0, Math.max(0, maxLength - 3))}...`
}

/**
 * 创建可写入会话的人格回归记录。
 *
 * Use when:
 * - 当前轮次已经产出了人格回归判定，需要把结果沉淀到会话记录里
 * - 后续需要从多轮会话中提取人格漂移样本
 *
 * Expects:
 * - `assistantReply` 为当前轮次最终落库的 assistant 回复文本
 *
 * Returns:
 * - 包含评估时间与回复片段的会话级人格回归记录
 */
export function createLifePersonaReplyRegressionRecord(
  report: LifePersonaReplyRegressionReport,
  assistantReply: string,
): LifePersonaReplyRegressionRecord {
  return parse(LifePersonaReplyRegressionRecordSchema, {
    ...report,
    evaluatedAt: createTimestamp(),
    replyExcerpt: truncatePersonaRegressionReplyExcerpt(assistantReply, 120),
  })
}

/**
 * 将最新人格回归记录写回临时会话。
 *
 * Use when:
 * - 当前会话已经生成了一轮 assistant 回复，需要记录这轮的人格对齐情况
 * - 后续需要从会话记录恢复最近一次人格回归结果
 *
 * Expects:
 * - `regression` 为当前会话最近一次有效的人格回归记录
 *
 * Returns:
 * - 带最新人格回归记录的 `TemporarySessionRecord`
 */
export function updateTemporarySessionPersonaRegression(
  session: TemporarySessionRecord,
  regression: LifePersonaReplyRegressionRecord,
): TemporarySessionRecord {
  return parseTemporarySessionRecord({
    ...session,
    latestPersonaRegression: regression,
    updatedAt: createTimestamp(),
  })
}

function uniqueStrings(values: string[], limit: number) {
  return Array.from(new Set(values.filter(Boolean))).slice(0, limit)
}

function roundRegressionScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function roundRegressionDelta(value: number) {
  return Math.round(value)
}

/**
 * 聚合多个会话里的最新人格回归结果，生成跨会话趋势报告。
 *
 * Use when:
 * - 需要从“单轮可判定”升级到“跨会话可监管”
 * - 需要为人格工作台展示长期稳定度、预警累积和最近漂移方向
 *
 * Expects:
 * - 传入的 `sessions` 属于同一个生命
 * - 每个会话只会读取 `latestPersonaRegression`
 *
 * Returns:
 * - 没有任何回归样本时返回 `null`
 * - 否则返回一个可直接用于 UI 与后续纠偏策略的趋势摘要
 */
export function buildLifePersonaRegressionTrend(
  sessions: TemporarySessionRecord[],
): LifePersonaRegressionTrendReport | null {
  const records = sessions
    .map(session => session.latestPersonaRegression)
    .filter((record): record is LifePersonaReplyRegressionRecord => Boolean(record))
    .sort((left, right) => left.evaluatedAt.localeCompare(right.evaluatedAt))

  if (records.length === 0) {
    return null
  }

  const sampleCount = records.length
  const latestRecord = records.at(-1) ?? null
  const firstRecord = records[0] ?? null
  const averageScore = roundRegressionScore(
    records.reduce((total, record) => total + record.score, 0) / sampleCount,
  )
  const totalWarningCount = records.reduce((total, record) => total + record.warnings.length, 0)
  const boundaryHighRiskCount = records.filter(record => record.boundaryRisk === 'high').length
  const boundaryWarningCount = records.filter(record => record.boundaryRisk === 'warning').length
  const recentDelta = latestRecord && firstRecord
    ? roundRegressionDelta(latestRecord.score - firstRecord.score)
    : null
  const warningFrequency = new Map<string, number>()

  for (const warning of records.flatMap(record => record.warnings)) {
    warningFrequency.set(warning, (warningFrequency.get(warning) ?? 0) + 1)
  }

  const topWarnings = [...warningFrequency.entries()]
    .sort((left, right) => {
      if (right[1] !== left[1]) {
        return right[1] - left[1]
      }

      return left[0].localeCompare(right[0], 'zh-CN')
    })
    .slice(0, 3)
    .map(([warning]) => warning)

  const recentScores = records.slice(-3).map(record => record.score)
  const hasRecentScoreDrop = recentScores.length >= 2
    && recentScores[recentScores.length - 1]! + 8 < recentScores[0]!
  const hasRepeatedWarnings = totalWarningCount >= Math.max(3, sampleCount)

  const driftLevel: LifePersonaRegressionTrendLevel
    = boundaryHighRiskCount > 0
      || averageScore < 70
      || (latestRecord?.score ?? 100) < 65
      || hasRecentScoreDrop
      ? 'drifting'
      : boundaryWarningCount > 0
        || averageScore < 86
        || hasRepeatedWarnings
        ? 'watch'
        : 'stable'

  const summary = driftLevel === 'stable'
    ? `最近 ${sampleCount} 场会话的人格表现整体稳定，平均 ${averageScore} 分。`
    : driftLevel === 'watch'
      ? `最近 ${sampleCount} 场会话出现轻微人格漂移信号，平均 ${averageScore} 分，建议继续观察。`
      : `最近 ${sampleCount} 场会话已出现明确人格漂移风险，平均 ${averageScore} 分，需要复核和纠偏。`

  return {
    averageScore,
    boundaryHighRiskCount,
    boundaryWarningCount,
    driftLevel,
    latestScore: latestRecord?.score ?? null,
    recentDelta,
    sampleCount,
    summary,
    topWarnings: uniqueStrings(topWarnings, 3),
    totalWarningCount,
  }
}

export function appendMessagesToTemporarySession(
  session: TemporarySessionRecord,
  messages: TemporarySessionMessage[],
): TemporarySessionRecord {
  return parseTemporarySessionRecord({
    ...session,
    messages: [...session.messages, ...messages],
    updatedAt: createTimestamp(),
  })
}

/**
 * Replaces one existing message inside a temporary session.
 *
 * Use when:
 * - A message already exists in the session and its content needs to be updated in place
 * - Streaming assistant replies should progressively overwrite a placeholder message
 *
 * Expects:
 * - `nextMessage.messageId` already exists in `session.messages`
 *
 * Returns:
 * - Updated `TemporarySessionRecord` with the original message order preserved
 */
export function replaceTemporarySessionMessage(
  session: TemporarySessionRecord,
  nextMessage: TemporarySessionMessage,
): TemporarySessionRecord {
  return parseTemporarySessionRecord({
    ...session,
    messages: session.messages.map(message =>
      message.messageId === nextMessage.messageId ? nextMessage : message,
    ),
    updatedAt: createTimestamp(),
  })
}

export function createProactiveInteractionTask(
  input: CreateProactiveInteractionTaskInput,
): ProactiveInteractionTaskRecord {
  const createdAt = createTimestamp()

  return parseProactiveInteractionTaskRecord({
    taskId: input.taskId ?? crypto.randomUUID(),
    lifeId: input.lifeId,
    sessionId: input.sessionId,
    status: 'queued',
    trigger: input.trigger,
    source: input.source,
    urgency: input.urgency ?? 'medium',
    reason: input.reason.trim(),
    dedupeKey: input.dedupeKey?.trim() || undefined,
    nextRunAt: input.nextRunAt ?? createdAt,
    attempts: 0,
    maxAttempts: input.maxAttempts ?? 3,
    createdAt,
    updatedAt: createdAt,
  })
}

export function replaceTemporarySessionMessageWithMessages(
  session: TemporarySessionRecord,
  targetMessageId: string,
  nextMessages: TemporarySessionMessage[],
): TemporarySessionRecord {
  const targetIndex = session.messages.findIndex(message => message.messageId === targetMessageId)

  if (targetIndex < 0) {
    return session
  }

  return parseTemporarySessionRecord({
    ...session,
    messages: [
      ...session.messages.slice(0, targetIndex),
      ...nextMessages,
      ...session.messages.slice(targetIndex + 1),
    ],
    updatedAt: createTimestamp(),
  })
}
