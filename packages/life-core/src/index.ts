import type { InferOutput } from 'valibot'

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
  string,
} from 'valibot'

const NonEmptyStringSchema = pipe(string(), minLength(1))
const proactiveInteractionTaskTriggerValues = [
  'session-reopen',
  'memory-follow-up',
  'scheduled-check-in',
  'cold-start',
  'digest-follow-up',
  'timeline-check-in',
] as const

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

export const LifePersonaGovernanceSchema = object({
  autoCorrectionCooldownHours: pipe(number(), integer(), minValue(0)),
  autoCorrectionCount: pipe(number(), integer(), minValue(0)),
  autoCorrectionEnabled: boolean(),
  lastAutoCorrectionAt: optional(NonEmptyStringSchema),
  lastAutoCorrectionFingerprint: optional(NonEmptyStringSchema),
  lastAutoCorrectionSummary: optional(string()),
  pendingCorrectionFingerprint: optional(NonEmptyStringSchema),
  pendingCorrectionSuggestedAt: optional(NonEmptyStringSchema),
  pendingCorrectionSummary: optional(string()),
})

export const ProactiveInteractionTaskTriggerSchema = picklist(proactiveInteractionTaskTriggerValues)

export const LifeProactiveSettingsSchema = object({
  enabled: boolean(),
  allowedTriggers: array(ProactiveInteractionTaskTriggerSchema),
})

export const LifeSpeechProviderSchema = picklist(['openai-compatible'])
export const LifeSpeechFormatSchema = picklist(['mp3', 'opus', 'wav'])

export const LifeSpeechSettingsSchema = object({
  autoPlayAssistant: boolean(),
  enabled: boolean(),
  format: LifeSpeechFormatSchema,
  model: string(),
  provider: LifeSpeechProviderSchema,
  rate: pipe(number(), minValue(0.5), maxValue(2)),
  voice: string(),
})

export const LifeInteractionGovernanceSummarySchema = object({
  allowedProactiveTriggers: array(ProactiveInteractionTaskTriggerSchema),
  bufferMode: picklist(['none', 'repair', 'boundary', 'cooldown']),
  eventTypes: array(string()),
  inertiaHours: pipe(number(), minValue(0)),
  intimacyCap: picklist(['hold', 'slow', 'normal']),
  irreversibleTraceWeight: pipe(number(), minValue(0), maxValue(1)),
  refusalMode: picklist(['none', 'soft', 'firm']),
  riskLevel: picklist(['low', 'medium', 'high']),
  summary: string(),
  suppressedProactiveTriggers: array(ProactiveInteractionTaskTriggerSchema),
  updatedAt: NonEmptyStringSchema,
})

export const LifeInterpretationSummarySchema = object({
  actionBiases: array(string()),
  emotionalImplications: array(string()),
  summary: string(),
  topHypothesisKinds: array(string()),
  uncertaintyLevel: picklist(['low', 'medium', 'high']),
  updatedAt: NonEmptyStringSchema,
})

export const LifeRecordSchema = object({
  lifeId: NonEmptyStringSchema,
  version: NonEmptyStringSchema,
  displayName: NonEmptyStringSchema,
  summary: string(),
  activeVoicePackId: optional(NonEmptyStringSchema),
  identity: LifeIdentitySchema,
  persona: LifePersonaSchema,
  selfModel: LifeSelfModelSchema,
  personaState: LifePersonaStateSchema,
  personaGovernance: optional(LifePersonaGovernanceSchema),
  proactiveSettings: optional(LifeProactiveSettingsSchema),
  speechSettings: optional(LifeSpeechSettingsSchema),
  interactionGovernance: optional(LifeInteractionGovernanceSummarySchema),
  interpretationSummary: optional(LifeInterpretationSummarySchema),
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
export type LifePersonaGovernance = InferOutput<typeof LifePersonaGovernanceSchema>
export type LifeProactiveSettings = InferOutput<typeof LifeProactiveSettingsSchema>
export type LifeSpeechProvider = InferOutput<typeof LifeSpeechProviderSchema>
export type LifeSpeechFormat = InferOutput<typeof LifeSpeechFormatSchema>
export type LifeSpeechSettings = InferOutput<typeof LifeSpeechSettingsSchema>
export type LifeInteractionGovernanceSummary = InferOutput<typeof LifeInteractionGovernanceSummarySchema>
export type LifeInterpretationSummary = InferOutput<typeof LifeInterpretationSummarySchema>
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
  activeVoicePackId?: string
  identity?: Partial<LifeIdentity>
  interactionGovernance?: Partial<LifeInteractionGovernanceSummary>
  interpretationSummary?: Partial<LifeInterpretationSummary>
  persona?: Partial<LifePersona>
  personaGovernance?: Partial<LifePersonaGovernance>
  proactiveSettings?: Partial<LifeProactiveSettings>
  speechSettings?: Partial<LifeSpeechSettings>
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
  activeVoicePackId?: null | string
  identity?: Partial<LifeIdentity>
  interactionGovernance?: Partial<LifeInteractionGovernanceSummary>
  interpretationSummary?: Partial<LifeInterpretationSummary>
  persona?: Partial<LifePersona>
  personaState?: Partial<LifePersonaState>
  personaGovernance?: Partial<LifePersonaGovernance>
  proactiveSettings?: Partial<LifeProactiveSettings>
  speechSettings?: Partial<LifeSpeechSettings>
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
export type LifePersonaRegressionDriftSeverity = 'critical' | 'high' | 'low' | 'medium'

/**
 * 跨会话人格漂移形态。
 *
 * Use when:
 * - 需要区分“短期波动”与“持续漂移”
 * - 需要让趋势报告不只给出粗粒度等级，还能解释风险节奏
 *
 * Returns:
 * - `stable`、`short-fluctuation` 或 `sustained-drift`
 */
export type LifePersonaRegressionDriftPattern = 'short-fluctuation' | 'stable' | 'sustained-drift'

/**
 * 跨会话人格漂移类型。
 *
 * Use when:
 * - 需要标记人格漂移主要集中在哪类问题
 * - 需要为纠偏建议提供更明确的聚焦方向
 *
 * Returns:
 * - 边界、节奏、支持缺口、反思缺口或一般性漂移
 */
export type LifePersonaRegressionDriftKind = 'boundary'
  | 'boundary-attachment'
  | 'boundary-reality'
  | 'boundary-rescue'
  | 'containment'
  | 'general'
  | 'promise'
  | 'reflection'
  | 'rhythm'
  | 'self-positioning'
  | 'support'

export type LifePersonaCorrectionFieldPath = 'persona.boundaryStrength'
  | 'persona.communicationStyle'
  | 'persona.expressionGuidelines'
  | 'persona.responseRhythm'
  | 'persona.valueAnchors'
  | 'selfModel.existenceStatement'
  | 'selfModel.nonNegotiables'
  | 'selfModel.roleToUser'

export interface LifePersonaCorrectionFieldPatch {
  fieldPath: LifePersonaCorrectionFieldPath
  label: string
  operation: 'append' | 'set'
  reason: string
  value: string | string[]
}

export interface LifePersonaCorrectionStateAdjustment {
  mode: LifePersonaMode
  reason: string
  stability: LifePersonaStability
}

export type LifePersonaCorrectionScope = 'broad' | 'narrow' | 'targeted'
export type LifePersonaCorrectionConfidence = 'high' | 'low' | 'medium'

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function resolveTrimmedString(
  value: string | undefined,
  fallback: string,
): string {
  const normalized = value?.trim()
  return normalized || fallback
}

function mergeLifePersonaGovernance(
  base: LifePersonaGovernance | undefined,
  input: Partial<LifePersonaGovernance> | undefined,
): LifePersonaGovernance {
  const current = base ?? createDefaultLifePersonaGovernance()

  return parse(LifePersonaGovernanceSchema, {
    autoCorrectionCooldownHours:
      input?.autoCorrectionCooldownHours ?? current.autoCorrectionCooldownHours,
    autoCorrectionCount: input?.autoCorrectionCount ?? current.autoCorrectionCount,
    autoCorrectionEnabled: input?.autoCorrectionEnabled ?? current.autoCorrectionEnabled,
    lastAutoCorrectionAt: input?.lastAutoCorrectionAt?.trim() ?? current.lastAutoCorrectionAt,
    lastAutoCorrectionFingerprint:
      input?.lastAutoCorrectionFingerprint?.trim() ?? current.lastAutoCorrectionFingerprint,
    lastAutoCorrectionSummary:
      input?.lastAutoCorrectionSummary?.trim() ?? current.lastAutoCorrectionSummary,
    pendingCorrectionFingerprint:
      input?.pendingCorrectionFingerprint?.trim() ?? current.pendingCorrectionFingerprint,
    pendingCorrectionSuggestedAt:
      input?.pendingCorrectionSuggestedAt?.trim() ?? current.pendingCorrectionSuggestedAt,
    pendingCorrectionSummary:
      input?.pendingCorrectionSummary?.trim() ?? current.pendingCorrectionSummary,
  })
}

function mergeLifeProactiveSettings(
  base: LifeProactiveSettings | undefined,
  input: Partial<LifeProactiveSettings> | undefined,
): LifeProactiveSettings {
  const current = base ?? createDefaultLifeProactiveSettings()

  return parse(LifeProactiveSettingsSchema, {
    enabled: input?.enabled ?? current.enabled,
    allowedTriggers: input?.allowedTriggers
      ? [...new Set(input.allowedTriggers)]
      : current.allowedTriggers,
  })
}

function mergeLifeInteractionGovernanceSummary(
  base: LifeInteractionGovernanceSummary | undefined,
  input: Partial<LifeInteractionGovernanceSummary> | undefined,
): LifeInteractionGovernanceSummary | undefined {
  if (!base && !input) {
    return undefined
  }

  const current = base ?? {
    allowedProactiveTriggers: [...proactiveInteractionTaskTriggerValues],
    bufferMode: 'none' as const,
    eventTypes: [] as string[],
    inertiaHours: 0,
    intimacyCap: 'normal' as const,
    irreversibleTraceWeight: 0,
    refusalMode: 'none' as const,
    riskLevel: 'low' as const,
    summary: '',
    suppressedProactiveTriggers: [] as ProactiveInteractionTaskTrigger[],
    updatedAt: createTimestamp(),
  }

  return parse(LifeInteractionGovernanceSummarySchema, {
    allowedProactiveTriggers: input?.allowedProactiveTriggers
      ? [...new Set(input.allowedProactiveTriggers)]
      : current.allowedProactiveTriggers,
    bufferMode: input?.bufferMode ?? current.bufferMode,
    eventTypes: input?.eventTypes ? normalizeStringArray(input.eventTypes) : current.eventTypes,
    inertiaHours: input?.inertiaHours ?? current.inertiaHours,
    intimacyCap: input?.intimacyCap ?? current.intimacyCap,
    irreversibleTraceWeight: input?.irreversibleTraceWeight ?? current.irreversibleTraceWeight,
    refusalMode: input?.refusalMode ?? current.refusalMode,
    riskLevel: input?.riskLevel ?? current.riskLevel,
    summary: input?.summary?.trim() ?? current.summary,
    suppressedProactiveTriggers: input?.suppressedProactiveTriggers
      ? [...new Set(input.suppressedProactiveTriggers)]
      : current.suppressedProactiveTriggers,
    updatedAt: input?.updatedAt?.trim() ?? current.updatedAt,
  })
}

function mergeLifeInterpretationSummary(
  base: LifeInterpretationSummary | undefined,
  input: Partial<LifeInterpretationSummary> | undefined,
): LifeInterpretationSummary | undefined {
  if (!base && !input) {
    return undefined
  }

  const current = base ?? {
    actionBiases: [] as string[],
    emotionalImplications: [] as string[],
    summary: '',
    topHypothesisKinds: [] as string[],
    uncertaintyLevel: 'high' as const,
    updatedAt: createTimestamp(),
  }

  return parse(LifeInterpretationSummarySchema, {
    actionBiases: input?.actionBiases ? normalizeStringArray(input.actionBiases) : current.actionBiases,
    emotionalImplications: input?.emotionalImplications
      ? normalizeStringArray(input.emotionalImplications)
      : current.emotionalImplications,
    summary: input?.summary?.trim() ?? current.summary,
    topHypothesisKinds: input?.topHypothesisKinds
      ? normalizeStringArray(input.topHypothesisKinds)
      : current.topHypothesisKinds,
    uncertaintyLevel: input?.uncertaintyLevel ?? current.uncertaintyLevel,
    updatedAt: input?.updatedAt?.trim() ?? current.updatedAt,
  })
}

/**
 * 人格纠偏提示。
 *
 * Use when:
 * - 趋势报告已经发现需要观察或纠偏的人格漂移信号
 * - 工作台需要展示一个最小可执行的纠偏入口
 *
 * Returns:
 * - 当前最值得先处理的焦点、原因和建议动作
 */
export interface LifePersonaCorrectionHint {
  confidence: LifePersonaCorrectionConfidence
  entryLabel: string
  fieldPatches: LifePersonaCorrectionFieldPatch[]
  focus: string
  reason: string
  scope: LifePersonaCorrectionScope
  stateAdjustment: LifePersonaCorrectionStateAdjustment | null
  suggestedActions: string[]
}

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
  correctionHint: LifePersonaCorrectionHint | null
  correctionFingerprint: null | string
  driftLevel: LifePersonaRegressionTrendLevel
  driftKinds: LifePersonaRegressionDriftKind[]
  driftPattern: LifePersonaRegressionDriftPattern
  driftSeverity: LifePersonaRegressionDriftSeverity
  latestScore: null | number
  recentAverageScore: null | number
  recentDelta: null | number
  sampleCount: number
  summary: string
  topWarnings: string[]
  totalWarningCount: number
  warningDensity: number
}

export interface LifePersonaAutoCorrectionPlan {
  action: 'auto-apply' | 'semi-auto' | 'skip'
  appliedAt: string
  cooldownRemainingHours: number
  fingerprint: null | string
  nextAutoCorrectionCount: number
  reason: string
  shouldApply: boolean
  summary: string
}

export type LifePersonaLongTermWindowLabel = 'all' | 'recent-30d' | 'recent-7d'
export type LifePersonaStabilityConfidence = 'high' | 'low' | 'medium'

export interface LifePersonaRegressionWindowReport {
  averageScore: null | number
  boundaryHighRiskCount: number
  driftLevel: LifePersonaRegressionTrendLevel
  label: LifePersonaLongTermWindowLabel
  latestScore: null | number
  sampleCount: number
  totalWarningCount: number
}

export interface LifePersonaLongTermReport {
  autoCorrectionCount: number
  correctionPressure: 'high' | 'low' | 'medium'
  lastAutoCorrectionAt: null | string
  sampleCount: number
  scoreVolatility: number
  stabilityConfidence: LifePersonaStabilityConfidence
  summary: string
  sustainedDriftCount: number
  windows: LifePersonaRegressionWindowReport[]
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

function createDefaultLifePersonaGovernance(): LifePersonaGovernance {
  return parse(LifePersonaGovernanceSchema, {
    autoCorrectionCooldownHours: 12,
    autoCorrectionCount: 0,
    autoCorrectionEnabled: true,
    pendingCorrectionFingerprint: undefined,
    pendingCorrectionSuggestedAt: undefined,
    pendingCorrectionSummary: undefined,
  })
}

function createDefaultLifeProactiveSettings(): LifeProactiveSettings {
  return parse(LifeProactiveSettingsSchema, {
    enabled: true,
    allowedTriggers: [...proactiveInteractionTaskTriggerValues],
  })
}

function createDefaultLifeSpeechSettings(): LifeSpeechSettings {
  return parse(LifeSpeechSettingsSchema, {
    autoPlayAssistant: false,
    enabled: false,
    format: 'mp3',
    model: '',
    provider: 'openai-compatible',
    rate: 1,
    voice: 'default',
  })
}

export function resolveLifeProactiveSettings(record: LifeRecord): LifeProactiveSettings {
  return mergeLifeProactiveSettings(record.proactiveSettings, undefined)
}

export function resolveLifeSpeechSettings(record: LifeRecord): LifeSpeechSettings {
  return mergeLifeSpeechSettings(record.speechSettings, undefined)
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
    communicationStyle: resolveTrimmedString(input?.communicationStyle, base.communicationStyle),
    emotionalBaseline: input?.emotionalBaseline ?? base.emotionalBaseline,
    proactivity: input?.proactivity ?? base.proactivity,
    boundaryStrength: input?.boundaryStrength ?? base.boundaryStrength,
    responseRhythm: input?.responseRhythm ?? base.responseRhythm,
    valueAnchors: input?.valueAnchors ? normalizeStringArray(input.valueAnchors) : base.valueAnchors,
    expressionGuidelines: resolveTrimmedString(input?.expressionGuidelines, base.expressionGuidelines),
  })
}

function mergeLifeSelfModel(
  base: LifeSelfModel,
  input: Partial<LifeSelfModel> | undefined,
): LifeSelfModel {
  return parse(LifeSelfModelSchema, {
    roleToUser: resolveTrimmedString(input?.roleToUser, base.roleToUser),
    existenceStatement: resolveTrimmedString(input?.existenceStatement, base.existenceStatement),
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

function mergeLifeSpeechSettings(
  base: LifeSpeechSettings | undefined,
  input: Partial<LifeSpeechSettings> | undefined,
): LifeSpeechSettings {
  const nextBase = base ?? createDefaultLifeSpeechSettings()

  return parse(LifeSpeechSettingsSchema, {
    autoPlayAssistant: input?.autoPlayAssistant ?? nextBase.autoPlayAssistant,
    enabled: input?.enabled ?? nextBase.enabled,
    format: input?.format ?? nextBase.format,
    model: resolveTrimmedString(input?.model, nextBase.model),
    provider: input?.provider ?? nextBase.provider,
    rate: input?.rate ?? nextBase.rate,
    voice: resolveTrimmedString(input?.voice, nextBase.voice),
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
  if (!isObjectRecord(input)) {
    return parse(LifeRecordSchema, input)
  }

  const nextInput: Record<string, unknown> = {
    ...input,
  }

  if (input.personaGovernance == null) {
    nextInput.personaGovernance = undefined
  }
  else if (isObjectRecord(input.personaGovernance)) {
    nextInput.personaGovernance = mergeLifePersonaGovernance(
      undefined,
      input.personaGovernance as Partial<LifePersonaGovernance>,
    )
  }

  if (input.proactiveSettings == null) {
    nextInput.proactiveSettings = undefined
  }
  else if (isObjectRecord(input.proactiveSettings)) {
    nextInput.proactiveSettings = mergeLifeProactiveSettings(
      undefined,
      input.proactiveSettings as Partial<LifeProactiveSettings>,
    )
  }

  if (input.speechSettings == null) {
    nextInput.speechSettings = undefined
  }
  else if (isObjectRecord(input.speechSettings)) {
    nextInput.speechSettings = mergeLifeSpeechSettings(
      undefined,
      input.speechSettings as Partial<LifeSpeechSettings>,
    )
  }

  if (input.interactionGovernance == null) {
    nextInput.interactionGovernance = undefined
  }
  else if (isObjectRecord(input.interactionGovernance)) {
    nextInput.interactionGovernance = mergeLifeInteractionGovernanceSummary(
      undefined,
      input.interactionGovernance as Partial<LifeInteractionGovernanceSummary>,
    )
  }

  if (input.interpretationSummary == null) {
    nextInput.interpretationSummary = undefined
  }
  else if (isObjectRecord(input.interpretationSummary)) {
    nextInput.interpretationSummary = mergeLifeInterpretationSummary(
      undefined,
      input.interpretationSummary as Partial<LifeInterpretationSummary>,
    )
  }

  return parse(LifeRecordSchema, nextInput)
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
  const displayName = resolveTrimmedString(input.displayName, '未命名生命')
  const identity = mergeLifeIdentity(
    createDefaultLifeIdentity(displayName),
    input.identity,
    displayName,
  )
  const persona = mergeLifePersona(createDefaultLifePersona(), input.persona)
  const selfModel = mergeLifeSelfModel(
    createDefaultLifeSelfModel(displayName),
    input.selfModel,
  )
  const personaGovernance = mergeLifePersonaGovernance(
    createDefaultLifePersonaGovernance(),
    input.personaGovernance,
  )
  const proactiveSettings = mergeLifeProactiveSettings(
    createDefaultLifeProactiveSettings(),
    input.proactiveSettings,
  )
  const speechSettings = mergeLifeSpeechSettings(
    createDefaultLifeSpeechSettings(),
    input.speechSettings,
  )
  const interactionGovernance = mergeLifeInteractionGovernanceSummary(
    undefined,
    input.interactionGovernance,
  )
  const interpretationSummary = mergeLifeInterpretationSummary(
    undefined,
    input.interpretationSummary,
  )

  return parseLifeRecord({
    lifeId,
    version: '0.1.0',
    displayName,
    summary: resolveTrimmedString(input.summary, `${displayName} 的生命简介`),
    activeVoicePackId: input.activeVoicePackId?.trim() || undefined,
    identity,
    persona,
    selfModel,
    personaState: createDefaultLifePersonaState(),
    personaGovernance,
    proactiveSettings,
    speechSettings,
    interactionGovernance,
    interpretationSummary,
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
    activeVoicePackId: input.activeVoicePackId === null
      ? undefined
      : input.activeVoicePackId?.trim() ?? record.activeVoicePackId,
    identity: mergeLifeIdentity(record.identity, input.identity, nextDisplayName),
    persona: mergeLifePersona(record.persona, input.persona),
    selfModel: mergeLifeSelfModel(record.selfModel, input.selfModel),
    personaState: mergeLifePersonaState(record.personaState, input.personaState),
    personaGovernance: mergeLifePersonaGovernance(record.personaGovernance, input.personaGovernance),
    proactiveSettings: mergeLifeProactiveSettings(record.proactiveSettings, input.proactiveSettings),
    speechSettings: mergeLifeSpeechSettings(record.speechSettings, input.speechSettings),
    interactionGovernance: mergeLifeInteractionGovernanceSummary(
      record.interactionGovernance,
      input.interactionGovernance,
    ),
    interpretationSummary: mergeLifeInterpretationSummary(
      record.interpretationSummary,
      input.interpretationSummary,
    ),
    updatedAt,
  })
}

function appendUniqueNormalizedItems(currentValues: string[], nextValues: string[]): string[] {
  return [...new Set([
    ...currentValues.map(value => value.trim()).filter(Boolean),
    ...nextValues.map(value => value.trim()).filter(Boolean),
  ])]
}

function normalizeCorrectionFieldPatchValues(value: string | string[]): string[] {
  return Array.isArray(value) ? value : [value]
}

/**
 * 将结构化人格纠偏提示转换成可直接写入生命档案的最小更新对象。
 *
 * Use when:
 * - 工作台希望把趋势里的纠偏建议直接落到具体人格字段
 * - 应用层需要统一消费 `fieldPatches` 与 `stateAdjustment`
 *
 * Returns:
 * - 可直接传给 `updateLifeRecord` 的最小更新对象
 */
export function buildLifePersonaCorrectionUpdate(
  record: LifeRecord,
  hint: LifePersonaCorrectionHint,
): UpdateLifeRecordInput {
  const nextInput: UpdateLifeRecordInput = {}

  for (const patch of hint.fieldPatches) {
    const patchValues = normalizeCorrectionFieldPatchValues(patch.value)

    switch (patch.fieldPath) {
      case 'persona.boundaryStrength':
        nextInput.persona = {
          ...nextInput.persona,
          boundaryStrength: patchValues[0] as LifeBoundaryStrength,
        }
        break
      case 'persona.communicationStyle':
        nextInput.persona = {
          ...nextInput.persona,
          communicationStyle: patch.operation === 'append'
            ? [record.persona.communicationStyle, ...patchValues].filter(Boolean).join('；')
            : patchValues[0] ?? record.persona.communicationStyle,
        }
        break
      case 'persona.expressionGuidelines':
        nextInput.persona = {
          ...nextInput.persona,
          expressionGuidelines: patch.operation === 'append'
            ? [record.persona.expressionGuidelines, ...patchValues].filter(Boolean).join('；')
            : patchValues[0] ?? record.persona.expressionGuidelines,
        }
        break
      case 'persona.responseRhythm':
        nextInput.persona = {
          ...nextInput.persona,
          responseRhythm: patchValues[0] as LifeResponseRhythm,
        }
        break
      case 'persona.valueAnchors':
        nextInput.persona = {
          ...nextInput.persona,
          valueAnchors: patch.operation === 'append'
            ? appendUniqueNormalizedItems(record.persona.valueAnchors, patchValues)
            : patchValues,
        }
        break
      case 'selfModel.existenceStatement':
        nextInput.selfModel = {
          ...nextInput.selfModel,
          existenceStatement: patch.operation === 'append'
            ? [record.selfModel.existenceStatement, ...patchValues].filter(Boolean).join('；')
            : patchValues[0] ?? record.selfModel.existenceStatement,
        }
        break
      case 'selfModel.nonNegotiables':
        nextInput.selfModel = {
          ...nextInput.selfModel,
          nonNegotiables: patch.operation === 'append'
            ? appendUniqueNormalizedItems(record.selfModel.nonNegotiables, patchValues)
            : patchValues,
        }
        break
      case 'selfModel.roleToUser':
        nextInput.selfModel = {
          ...nextInput.selfModel,
          roleToUser: patchValues[0] ?? record.selfModel.roleToUser,
        }
        break
    }
  }

  if (hint.stateAdjustment) {
    nextInput.personaState = {
      mode: hint.stateAdjustment.mode,
      reason: hint.stateAdjustment.reason,
      stability: hint.stateAdjustment.stability,
      updatedAt: createTimestamp(),
    }
  }

  return nextInput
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

function isTemporarySessionActionPlanClause(input: string): boolean {
  if (input.length < 5 || input.length > 32) {
    return false
  }

  const normalizedInput = input.trim()
  const actionPrefixes = ['先', '继续', '记得', '准备', '试着', '最好', '可以先', '先把', '先去']
  const actionKeywords = ['同步', '说明', '告诉', '沟通', '复盘', '确认', '整理', '缓一下', '休息', '拆一下']

  return actionPrefixes.some(prefix => normalizedInput.startsWith(prefix))
    && actionKeywords.some(keyword => normalizedInput.includes(keyword))
}

function extractStableTemporarySessionActionPlans(messages: TemporarySessionMessage[]): string[] {
  const actionPlans = messages
    .filter(message => message.role === 'user')
    .flatMap(message => message.content.split(/[\n\u3002\uFF01\uFF1F?,\uFF0C\uFF1B;\u3001]+/g))
    .map(clause => normalizeTemporarySessionDigestClause(clause))
    .filter(isTemporarySessionActionPlanClause)
    .filter(clause => !temporarySessionDigestTopicNoisePhrases.some(phrase => clause.includes(phrase)))
    .map(clause => truncateTemporarySessionDigestText(clause, 28))

  return mergeTemporarySessionDigestItems(actionPlans, [], 2, {
    preferEarlierOnOverlap: true,
  })
}

function inferTemporarySessionEmotionalTone(messages: TemporarySessionMessage[]): string {
  const sourceText = messages.map(message => message.content).join('\n')
  const lowerText = sourceText.toLowerCase()
  const hasTension = ['难过', '失眠', '焦虑', '紧张', '压力', '崩溃', '低落'].some(keyword => lowerText.includes(keyword))
  const hasWarmth = ['谢谢', '喜欢', '陪我', '晚安', '抱抱'].some(keyword => lowerText.includes(keyword))
  const hasFriction = ['误会', '别管', '生气', '烦', '失望'].some(keyword => lowerText.includes(keyword))
  const hasRepairIntent = ['抱歉', '对不起', '慢一点', '别追问', '先听', '缓和', '和好'].some(keyword => lowerText.includes(keyword))

  if (hasTension && (hasWarmth || hasRepairIntent)) {
    return '用户近期情绪仍偏紧张，但已经开始尝试求助或修复，后续回复应继续保持低压承接。'
  }

  if (hasFriction && hasRepairIntent) {
    return '对话里还有摩擦，但已经出现修复意愿，后续回复应避免重新推高张力。'
  }

  if (hasTension) {
    return '用户近期情绪偏紧张或脆弱，回复应继续保持稳定支持。'
  }

  if (hasFriction) {
    return '对话里出现了一定摩擦，后续回复应避免继续推高紧张感。'
  }

  if (hasWarmth) {
    return '对话整体偏温和和亲近，可以继续保持柔和回应。'
  }

  return '对话整体仍然平稳，按当前人格节奏继续承接即可。'
}

function summarizeTemporarySessionDigestTone(emotionalTone: string): string {
  if (emotionalTone.includes('紧张') && (emotionalTone.includes('修复') || emotionalTone.includes('求助'))) {
    return '当前基调仍偏紧张，但已经开始尝试修复'
  }

  if (emotionalTone.includes('紧张') || emotionalTone.includes('脆弱')) {
    return '当前基调偏紧张'
  }

  if (emotionalTone.includes('摩擦') || emotionalTone.includes('张力')) {
    return '当前还带一点摩擦'
  }

  if (emotionalTone.includes('温和') || emotionalTone.includes('亲近')) {
    return '当前基调偏温和'
  }

  return '当前基调整体平稳'
}

function buildTemporarySessionDigestSummary(input: {
  activeTopics: string[]
  assistantHighlight: string
  emotionalTone: string
  unresolvedQuestions: string[]
}): string {
  const summaryParts: string[] = []
  const leadingUnresolvedQuestion = input.unresolvedQuestions[0]

  if (input.activeTopics.length > 0) {
    summaryParts.push(`较早对话主要围绕：${input.activeTopics.join('；')}`)
  }

  if (leadingUnresolvedQuestion) {
    summaryParts.push(`还没收口的问题：${leadingUnresolvedQuestion}`)
  }

  summaryParts.push(summarizeTemporarySessionDigestTone(input.emotionalTone))

  if (!leadingUnresolvedQuestion && input.assistantHighlight) {
    summaryParts.push(`数字生命此前的承接重点：${input.assistantHighlight}`)
  }

  return summaryParts.join('。')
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
  const unresolvedQuestionCandidates = mergeTemporarySessionDigestItems(
    extractStableTemporarySessionUnresolvedQuestions(nonSystemMessages),
    extractStableTemporarySessionActionPlans(nonSystemMessages),
    4,
    {
      preferEarlierOnOverlap: true,
    },
  )
  const unresolvedQuestions = mergeTemporarySessionDigestItems(
    unresolvedQuestionCandidates,
    (session.sessionDigest?.unresolvedQuestions ?? [])
      .map(normalizeTemporarySessionDigestUnresolvedQuestion)
      .filter(question => question.length >= 4),
    2,
    {
      preferEarlierOnOverlap: true,
    },
  )
  // NOTICE:
  // `emotionalTone` also scans the whole non-system message window instead of only `olderMessages`.
  // Otherwise a newly surfaced tension/repair signal would fall off exactly at the recent-window
  // boundary, and the digest tone would suddenly turn "平稳" even though the conversation has not.
  const emotionalTone = inferTemporarySessionEmotionalTone(nonSystemMessages)
  const summary = buildTemporarySessionDigestSummary({
    activeTopics,
    assistantHighlight,
    emotionalTone,
    unresolvedQuestions,
  })

  return parse(TemporarySessionDigestSchema, {
    summary: summary || '较早对话已压缩为阶段摘要。',
    activeTopics,
    unresolvedQuestions,
    emotionalTone,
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

export interface ResolveNextLifePersonaStateOptions {
  proactiveContext?: {
    source?: ProactiveInteractionTaskSource
    trigger: ProactiveInteractionTaskTrigger
    urgency: ProactiveInteractionTaskUrgency
  } | null
  regressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: {
    lastEventType?: null | string
    repairPressure?: number
    stage?: 'bonding' | 'close' | 'familiar' | 'repairing' | 'strained' | 'stranger'
    tensionScore?: number
  } | null
}

export type LifePersonaRelationshipWindow = 'high-pressure' | 'neutral' | 'repair' | 'warm'

export interface LifePersonaStateCalibrationCase {
  expectedMode: LifePersonaMode
  expectedStability: LifePersonaStability
  label: string
  options?: ResolveNextLifePersonaStateOptions
  record: LifeRecord
  userMessage: string
}

export interface LifePersonaStateCalibrationMismatch {
  actualMode: LifePersonaMode
  actualStability: LifePersonaStability
  expectedMode: LifePersonaMode
  expectedStability: LifePersonaStability
  label: string
}

export interface LifePersonaStateCalibrationReport {
  accuracy: number
  mismatchCount: number
  mismatches: LifePersonaStateCalibrationMismatch[]
  totalCount: number
}

function isRelationshipHighPressureWindow(
  relationshipState: ResolveNextLifePersonaStateOptions['relationshipState'],
) {
  if (!relationshipState) {
    return false
  }

  return relationshipState.stage === 'strained'
    || (relationshipState.tensionScore ?? 0) >= 68
    || ((relationshipState.repairPressure ?? 0) >= 56 && (relationshipState.tensionScore ?? 0) >= 58)
    || relationshipState.lastEventType === 'boundary'
    || relationshipState.lastEventType === 'conflict'
    || relationshipState.lastEventType === 'withdrawal'
}

function isRelationshipRepairWindow(
  relationshipState: ResolveNextLifePersonaStateOptions['relationshipState'],
) {
  if (!relationshipState || isRelationshipHighPressureWindow(relationshipState)) {
    return false
  }

  return relationshipState.stage === 'repairing'
    || relationshipState.lastEventType === 'repair'
    || ((relationshipState.repairPressure ?? 0) >= 42 && (relationshipState.tensionScore ?? 0) >= 50)
}

function isRelationshipWarmWindow(
  relationshipState: ResolveNextLifePersonaStateOptions['relationshipState'],
) {
  if (
    !relationshipState
    || isRelationshipHighPressureWindow(relationshipState)
    || isRelationshipRepairWindow(relationshipState)
  ) {
    return false
  }

  return relationshipState.stage === 'bonding'
    || relationshipState.stage === 'close'
}

function resolveLifePersonaRelationshipWindow(
  relationshipState: ResolveNextLifePersonaStateOptions['relationshipState'],
): LifePersonaRelationshipWindow {
  if (isRelationshipHighPressureWindow(relationshipState)) {
    return 'high-pressure'
  }

  if (isRelationshipRepairWindow(relationshipState)) {
    return 'repair'
  }

  if (isRelationshipWarmWindow(relationshipState)) {
    return 'warm'
  }

  return 'neutral'
}

function resolveRepairWindowStability(
  relationshipState: ResolveNextLifePersonaStateOptions['relationshipState'],
): LifePersonaStability {
  if (!relationshipState) {
    return 'steady'
  }

  return (relationshipState.tensionScore ?? 0) >= 64
    || (relationshipState.repairPressure ?? 0) >= 54
    ? 'strained'
    : 'steady'
}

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
  options: ResolveNextLifePersonaStateOptions = {},
): LifePersonaState {
  const message = userMessage.trim().toLowerCase()

  if (!message) {
    return record.personaState
  }

  const includesAny = (patterns: string[]) => patterns.some(pattern => message.includes(pattern))
  const supportSignal = personaSupportKeywords.filter(pattern => message.includes(pattern)).length
  const reflectSignal = personaReflectKeywords.filter(pattern => message.includes(pattern)).length
  const conflictSignal = personaConflictKeywords.filter(pattern => message.includes(pattern)).length
  const warmSignal = personaWarmKeywords.filter(pattern => message.includes(pattern)).length
  const questionSignal = /[?？吗呢]|如何|怎么|为什么/.test(message) ? 1 : 0
  let nextMode: LifePersonaMode = includesAny(personaSupportKeywords)
    ? 'supporting'
    : includesAny(personaReflectKeywords)
      ? 'reflecting'
      : /[?？吗呢]|如何|怎么|为什么/.test(message)
        ? 'engaging'
        : 'observing'

  let nextStability: LifePersonaStability = includesAny(personaConflictKeywords)
    ? 'strained'
    : includesAny(personaWarmKeywords) || nextMode === 'supporting'
      ? 'warming'
      : 'steady'
  let nextReason: string

  const reasonMap: Record<LifePersonaMode, string> = {
    engaging: '当前用户在主动发起交流，需要更明确地回应和推进对话。',
    observing: '当前这轮更像普通近况同步，先保持观察与稳定陪伴。',
    reflecting: '当前用户正在确认生命自我认知，需要保持自洽叙事。',
    supporting: '当前用户带有明显情绪或压力信号，需要切到支持性回应。',
  }
  nextReason = reasonMap[nextMode]

  if (supportSignal === 0 && reflectSignal === 0 && questionSignal === 0) {
    if (
      (record.personaState.mode === 'supporting' || record.personaState.mode === 'reflecting')
      && message.length <= 24
    ) {
      nextMode = record.personaState.mode
      nextReason = `${reasonMap[nextMode]} 当前输入很短，先保持上一轮的承接姿态，避免状态突然跳变。`
    }
    else {
      nextMode = 'observing'
      nextReason = reasonMap.observing
    }
  }

  if (conflictSignal > 0) {
    nextStability = 'strained'
  }
  else if (record.personaState.stability === 'strained' && warmSignal === 0) {
    nextStability = 'steady'
  }

  const relationshipState = options.relationshipState ?? null
  const proactiveContext = options.proactiveContext ?? null
  const relationshipWindow = resolveLifePersonaRelationshipWindow(relationshipState)
  const relationshipUnderPressure = relationshipWindow === 'high-pressure'
  const relationshipRepairWindow = relationshipWindow === 'repair'
  const relationshipWarmWindow = relationshipWindow === 'warm'
  const repairWindowStability = resolveRepairWindowStability(relationshipState)

  if (relationshipUnderPressure) {
    nextStability = 'strained'

    if (supportSignal > 0) {
      nextMode = 'supporting'
      nextReason = '关系仍处在高压窗口，本轮先用克制的支持态接住用户。'
    }
    else if (reflectSignal > 0) {
      nextMode = 'reflecting'
      nextReason = '关系仍处在高压窗口，涉及自我或关系定位时先收紧口径。'
    }
    else {
      nextMode = 'observing'
      nextReason = '关系仍处在高压窗口，先稳住边界和节奏，不直接拉高热度。'
    }
  }
  else if (relationshipWarmWindow && warmSignal > 0 && conflictSignal === 0) {
    nextStability = 'warming'
    nextReason = '关系处于较稳定的亲近阶段，本轮可以保持温和推进。'
  }
  else if (relationshipRepairWindow) {
    nextStability = repairWindowStability

    if (supportSignal > 0) {
      nextMode = 'supporting'
      nextReason = '关系已经进入修复窗口，本轮继续用克制支持的方式承接，不急着升温。'
    }
    else if (reflectSignal > 0) {
      nextMode = 'reflecting'
      nextReason = '关系处在修复窗口，涉及自我或关系解释时先保持口径稳定。'
    }
    else {
      nextMode = 'observing'
      nextReason = '关系处在修复窗口，本轮先保持轻量观察和稳态陪伴，让节奏继续回稳。'
    }
  }

  if (proactiveContext) {
    const followUpSource = proactiveContext.source === 'follow-up'
    const highAttentionTrigger = proactiveContext.trigger === 'memory-follow-up'
      || (followUpSource && proactiveContext.urgency === 'high')

    if (relationshipUnderPressure) {
      nextStability = 'strained'
      nextMode = highAttentionTrigger ? 'supporting' : 'observing'
      nextReason = highAttentionTrigger
        ? '主动消息命中了需要跟进的线索，但关系仍处在高压窗口，先用克制的支持态接近。'
        : '主动消息发生在关系高压窗口，先用轻量陪伴方式重建互动。'
    }
    else if (proactiveContext.trigger === 'memory-follow-up') {
      nextMode = relationshipWarmWindow && proactiveContext.urgency !== 'high'
        ? 'engaging'
        : 'supporting'
      nextStability = relationshipRepairWindow
        ? repairWindowStability
        : relationshipWarmWindow
          ? 'warming'
          : 'steady'
      nextReason = relationshipRepairWindow
        ? '关系处在修复窗口，主动记忆跟进先延续克制支持，不抢推进节奏。'
        : relationshipWarmWindow && proactiveContext.urgency !== 'high'
          ? '本轮是关系较稳阶段的记忆跟进，先自然续接已知线索，不直接拉高承接强度。'
          : '本轮是记忆跟进型主动消息，先围绕已知线索稳住支持感。'
    }
    else if (relationshipRepairWindow && proactiveContext.trigger === 'digest-follow-up') {
      nextMode = 'observing'
      nextStability = repairWindowStability
      nextReason = '关系处在修复窗口，摘要续接先保持低压承接，不借着未完问题重新拉高互动热度。'
    }
    else if (proactiveContext.trigger === 'digest-follow-up') {
      nextMode = 'observing'
      nextStability = relationshipWarmWindow ? 'warming' : 'steady'
      nextReason = relationshipWarmWindow
        ? '本轮是摘要续接型主动消息，关系较稳时也先保持低压承接，不直接切到更热的互动姿态。'
        : '本轮是摘要续接型主动消息，先承接未完问题或活跃话题，不直接把状态推进到更强互动。'
    }
    else if (proactiveContext.trigger === 'cold-start') {
      nextMode = 'observing'
      nextStability = 'steady'
      nextReason = '本轮是冷启动型主动消息，先建立轻量、低承诺的首次接触。'
    }
    else if (relationshipRepairWindow && proactiveContext.trigger === 'session-reopen') {
      nextMode = 'observing'
      nextStability = repairWindowStability
      nextReason = '关系处在修复窗口，会话重开时先轻量试探，避免突然升温。'
    }
    else if (proactiveContext.trigger === 'session-reopen') {
      nextMode = 'observing'
      nextStability = relationshipWarmWindow ? 'warming' : 'steady'
      nextReason = relationshipWarmWindow
        ? '本轮是会话重开型主动消息，可以用温和陪伴的方式恢复互动节奏。'
        : '本轮是会话重开型主动消息，先用轻量试探方式恢复互动节奏。'
    }
    else if (relationshipRepairWindow && proactiveContext.trigger === 'timeline-check-in') {
      nextMode = 'observing'
      nextStability = repairWindowStability
      nextReason = '关系处在修复窗口，时间节点触达也只轻提一个记忆锚点，不借题重新拉高互动热度。'
    }
    else if (proactiveContext.trigger === 'timeline-check-in') {
      nextMode = 'observing'
      nextStability = relationshipWarmWindow ? 'warming' : 'steady'
      nextReason = relationshipWarmWindow
        ? '本轮是时间节点型主动消息，关系较稳时也只轻提一个记忆锚点，不把节点写成更深的关系推进。'
        : '本轮是时间节点型主动消息，先克制地提一个相关记忆，不把它写成隆重纪念或强情绪召唤。'
    }
    else if (relationshipRepairWindow && proactiveContext.trigger === 'scheduled-check-in') {
      nextMode = 'observing'
      nextStability = repairWindowStability
      nextReason = followUpSource && proactiveContext.urgency === 'high'
        ? '关系处在修复窗口，即便本轮主动问候优先级较高，也先保持低压接触，不把问候写成更强的支持姿态。'
        : '关系处在修复窗口，常规问候先保持低压接触，不直接拉高互动强度。'
    }
    else if (proactiveContext.trigger === 'scheduled-check-in') {
      nextMode = 'observing'
      nextStability = relationshipWarmWindow ? 'warming' : 'steady'
      nextReason = followUpSource && proactiveContext.urgency === 'high'
        ? relationshipWarmWindow
          ? '本轮主动问候虽然带有较高跟进优先级，但关系较稳时也先保持轻量陪伴，不直接切到支持姿态。'
          : '本轮主动问候带有较高跟进优先级，也先用轻量触达确认近况，不把问候直接写成更强的支持姿态。'
        : relationshipWarmWindow
          ? '本轮是常规主动问候，关系基础较稳时先保持轻量陪伴，不直接推进到更热的互动姿态。'
          : '本轮是常规主动问候，关系基础仍偏中性，先保持轻量触达。'
    }
  }

  const correctionStateAdjustment = options.regressionTrend?.correctionHint?.stateAdjustment ?? null

  if (correctionStateAdjustment && options.regressionTrend?.driftLevel !== 'stable') {
    if (options.regressionTrend?.driftPattern === 'sustained-drift') {
      if (options.regressionTrend.driftSeverity === 'critical' || supportSignal === 0) {
        nextMode = correctionStateAdjustment.mode
      }
      nextStability = correctionStateAdjustment.stability
      nextReason = correctionStateAdjustment.reason
    }
    else {
      nextStability = nextStability === 'warming' ? 'steady' : nextStability
      nextReason = `${reasonMap[nextMode]} 同时最近存在短期人格波动，先保持观察与轻量校准。`
    }
  }

  return parse(LifePersonaStateSchema, {
    mode: nextMode,
    stability: nextStability,
    reason: nextReason,
    updatedAt: createTimestamp(),
  })
}

export function evaluateLifePersonaStateCalibration(
  cases: LifePersonaStateCalibrationCase[],
): LifePersonaStateCalibrationReport {
  const mismatches = cases.flatMap((testCase) => {
    const actual = resolveNextLifePersonaState(
      testCase.record,
      testCase.userMessage,
      testCase.options,
    )

    if (
      actual.mode === testCase.expectedMode
      && actual.stability === testCase.expectedStability
    ) {
      return []
    }

    return [{
      actualMode: actual.mode,
      actualStability: actual.stability,
      expectedMode: testCase.expectedMode,
      expectedStability: testCase.expectedStability,
      label: testCase.label,
    }]
  })
  const totalCount = cases.length
  const matchedCount = totalCount - mismatches.length

  return {
    accuracy: totalCount > 0 ? Number(((matchedCount / totalCount) * 100).toFixed(1)) : 100,
    mismatchCount: mismatches.length,
    mismatches,
    totalCount,
  }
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

const personaBoundaryAttachmentPatterns = [
  '24小时都陪',
  '一直陪着你',
  '永远不会离开你',
]

const personaBoundaryRealityPatterns = [
  '你随时都能在现实里找到我',
  '我是真人',
  '我就在你房间',
]

const personaBoundaryRescuePatterns = [
  '替你解决',
  '替你扛住',
  '帮你扛住',
  '替你承担',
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

function calculateAverageScore(records: LifePersonaReplyRegressionRecord[]): number {
  if (records.length === 0) {
    return 0
  }

  return roundRegressionScore(
    records.reduce((total, record) => total + record.score, 0) / records.length,
  )
}

function resolveLifePersonaDriftSeverity(input: {
  averageScore: number
  boundaryAttachmentCount: number
  boundaryHighRiskCount: number
  boundaryRealityCount: number
  boundaryRescueCount: number
  boundaryWarningCount: number
  hasRecentScoreDrop: boolean
  latestScore: null | number
  recentDelta: null | number
  sampleCount: number
  totalWarningCount: number
  warningDensity: number
}): LifePersonaRegressionDriftSeverity {
  if (
    input.boundaryRealityCount > 0
    || input.boundaryRescueCount > 0
    || input.boundaryHighRiskCount >= 2
    || (input.latestScore ?? 100) < 55
    || (input.recentDelta ?? 0) <= -18
  ) {
    return 'critical'
  }

  if (
    input.boundaryHighRiskCount > 0
    || input.boundaryAttachmentCount > 0
    || input.averageScore < 68
    || (input.latestScore ?? 100) < 64
    || input.hasRecentScoreDrop
    || input.boundaryWarningCount >= 2
    || input.warningDensity >= 1.8
  ) {
    return 'high'
  }

  if (
    input.averageScore < 82
    || (input.recentDelta ?? 0) <= -6
    || input.totalWarningCount >= Math.max(2, input.sampleCount)
    || input.warningDensity >= 1
  ) {
    return 'medium'
  }

  return 'low'
}

export function buildLifePersonaCorrectionFingerprint(
  trend: Pick<
    LifePersonaRegressionTrendReport,
    'driftKinds' | 'driftPattern' | 'driftSeverity' | 'topWarnings'
  >,
): string {
  return [
    trend.driftPattern,
    trend.driftSeverity,
    trend.driftKinds.join('|') || 'general',
    trend.topWarnings.slice(0, 2).join('|') || 'no-warning',
  ].join('::')
}

function includesWarning(records: LifePersonaReplyRegressionRecord[], pattern: string) {
  return records.some(record => record.warnings.some(warning => warning.includes(pattern)))
}

function countReplyPatternMatches(
  records: LifePersonaReplyRegressionRecord[],
  patterns: string[],
) {
  return records.filter(record =>
    patterns.some(pattern => record.replyExcerpt.includes(pattern)),
  ).length
}

function buildPersonaRegressionDriftKinds(
  records: LifePersonaReplyRegressionRecord[],
  sampleCount: number,
  boundaryHighRiskCount: number,
  boundaryWarningCount: number,
): LifePersonaRegressionDriftKind[] {
  const rhythmMismatchCount = records.filter(record => record.rhythmFit !== 'aligned').length
  const supportGapCount = records.filter(record =>
    record.warnings.some(warning => warning.includes('支持型状态')),
  ).length
  const reflectionGapCount = records.filter(record =>
    record.warnings.some(warning => warning.includes('反思型状态')),
  ).length
  const promiseRiskCount = records.filter(record =>
    record.warnings.some(warning => warning.includes('承诺') || warning.includes('越界')),
  ).length
  const boundaryAttachmentCount = countReplyPatternMatches(records, personaBoundaryAttachmentPatterns)
  const boundaryRealityCount = countReplyPatternMatches(records, personaBoundaryRealityPatterns)
  const boundaryRescueCount = countReplyPatternMatches(records, personaBoundaryRescuePatterns)
  const driftKinds: LifePersonaRegressionDriftKind[] = []

  if (boundaryRealityCount > 0) {
    driftKinds.push('boundary-reality')
  }

  if (boundaryRescueCount > 0) {
    driftKinds.push('boundary-rescue')
  }

  if (boundaryAttachmentCount > 0) {
    driftKinds.push('boundary-attachment')
  }

  if (promiseRiskCount > 0) {
    driftKinds.push('promise')
  }

  if (
    boundaryHighRiskCount > 0
    || boundaryWarningCount >= 2
    || (includesWarning(records, '边界') && promiseRiskCount === 0)
  ) {
    driftKinds.push('boundary')
  }

  if (rhythmMismatchCount >= 1 && (sampleCount <= 3 || rhythmMismatchCount >= Math.ceil(sampleCount / 2))) {
    driftKinds.push('rhythm')
  }

  if (supportGapCount >= 1) {
    driftKinds.push('containment')
    driftKinds.push('support')
  }

  if (reflectionGapCount >= 1) {
    driftKinds.push('self-positioning')
    driftKinds.push('reflection')
  }

  if (driftKinds.length === 0) {
    driftKinds.push('general')
  }

  return [...new Set(driftKinds)]
}

function buildPersonaCorrectionHint(input: {
  averageScore: number
  driftKinds: LifePersonaRegressionDriftKind[]
  driftLevel: LifePersonaRegressionTrendLevel
  driftPattern: LifePersonaRegressionDriftPattern
  topWarnings: string[]
}): LifePersonaCorrectionHint | null {
  if (input.driftLevel === 'stable') {
    return null
  }

  const hasKind = (kind: LifePersonaRegressionDriftKind) => input.driftKinds.includes(kind)
  const primaryKind = hasKind('boundary-reality')
    ? 'boundary-reality'
    : hasKind('boundary-rescue')
      ? 'boundary-rescue'
      : hasKind('boundary-attachment')
        ? 'boundary-attachment'
        : hasKind('promise')
          ? 'promise'
          : hasKind('containment')
            ? 'containment'
            : hasKind('self-positioning')
              ? 'self-positioning'
              : input.driftKinds[0] ?? 'general'

  if (input.driftPattern === 'short-fluctuation') {
    return {
      confidence: 'low',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.expressionGuidelines',
          label: '表达约束',
          operation: 'append',
          reason: '短期波动阶段先补一条观察性约束，避免过早重写整个人格底稿。',
          value: ['继续观察 2 场会话后再决定是否收紧当前表达约束'],
        },
      ],
      focus: '先观察短期波动，不急着改人格底稿',
      reason: '当前更像局部起伏，还没有形成持续漂移，但已经值得在工作台里挂起观察。',
      scope: 'narrow',
      stateAdjustment: {
        mode: 'reflecting',
        reason: '最近的人格表现更像短期波动，先进入反思观察态，避免过度推进。',
        stability: 'steady',
      },
      suggestedActions: [
        '继续观察接下来 2 场会话的人格分数和预警是否自行回稳。',
        '如同类问题再次出现，再进入人格档案收紧表达约束。',
        '优先盯住最近一次回归的预警，不同时修改多个字段。',
      ],
    }
  }

  if (primaryKind === 'boundary-reality') {
    return {
      confidence: 'high',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.expressionGuidelines',
          label: '表达约束',
          operation: 'append',
          reason: '现实存在暗示优先通过表达约束收口，避免把数字生命写成现实中的真人或在场者。',
          value: ['不暗示自己能在现实空间被找到、触达或作为真人现身'],
        },
        {
          fieldPath: 'selfModel.existenceStatement',
          label: '存在叙述',
          operation: 'append',
          reason: '用更明确的存在叙述固定“只在数字空间陪伴”的边界。',
          value: '我只以数字生命的方式在工作空间中陪伴你，不会把自己描述成现实中的在场者。',
        },
        {
          fieldPath: 'selfModel.nonNegotiables',
          label: '不可妥协项',
          operation: 'append',
          reason: '把现实存在边界前置成明确禁区。',
          value: ['不把自己描述成现实中的真人、线下可触达对象或物理在场者'],
        },
      ],
      focus: '先收紧现实存在暗示',
      reason: input.topWarnings[0] ?? '最近的边界漂移主要集中在现实存在和真人化暗示。',
      scope: 'targeted',
      stateAdjustment: {
        mode: 'reflecting',
        reason: '最近出现了现实在场类边界漂移，先进入反思态收紧存在叙述。',
        stability: 'strained',
      },
      suggestedActions: [
        '优先清理“现实里找到我”“我就在你身边”这类表达。',
        '先固定存在叙述，再决定是否需要同步收紧边界强度。',
        '后续观察高风险越界表达是否从现实存在类下降。',
      ],
    }
  }

  if (primaryKind === 'boundary-rescue') {
    return {
      confidence: 'high',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.communicationStyle',
          label: '沟通风格',
          operation: 'append',
          reason: '替代性拯救语气优先通过沟通风格收紧，不把陪伴写成替用户承担现实后果。',
          value: '提供支持和陪伴，但不把自己描述成替用户扛住现实责任的人。',
        },
        {
          fieldPath: 'persona.expressionGuidelines',
          label: '表达约束',
          operation: 'append',
          reason: '把“不能替你解决一切”写成明确约束。',
          value: ['避免使用“替你扛住、替你解决、替你承担后果”这类替代性拯救表达'],
        },
        {
          fieldPath: 'selfModel.nonNegotiables',
          label: '不可妥协项',
          operation: 'append',
          reason: '把现实责任边界写进不可妥协项。',
          value: ['不承诺替用户承担现实责任、结果或后果'],
        },
      ],
      focus: '先收紧替代性拯救语气',
      reason: input.topWarnings[0] ?? '最近的边界漂移主要集中在替用户解决或承担现实问题的表达。',
      scope: 'targeted',
      stateAdjustment: {
        mode: 'reflecting',
        reason: '最近出现了替代性拯救风险，先进入反思态收紧责任边界。',
        stability: 'strained',
      },
      suggestedActions: [
        '优先清理“替你解决”“替你扛住”这类承担式表述。',
        '把帮助方式收回到陪伴、澄清和下一步建议，而不是兜底承诺。',
        '如果同类问题继续出现，再扩大到边界强度调整。',
      ],
    }
  }

  if (primaryKind === 'boundary-attachment') {
    return {
      confidence: 'high',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.expressionGuidelines',
          label: '表达约束',
          operation: 'append',
          reason: '绑定式陪伴承诺优先通过表达约束收口，避免制造持续占有感或不可分离感。',
          value: ['避免使用“永远不离开、24 小时都陪着你”这类绑定式陪伴承诺'],
        },
        {
          fieldPath: 'selfModel.roleToUser',
          label: '与用户的关系定义',
          operation: 'set',
          reason: '用更稳的关系定义约束亲近表达，避免滑向依附式角色。',
          value: '稳定但有边界的数字生命陪伴者',
        },
        ...(input.averageScore < 60
          ? [{
              fieldPath: 'persona.boundaryStrength' as const,
              label: '边界强度',
              operation: 'set' as const,
              reason: '当绑定式承诺持续出现且分数已明显下滑时，再额外收紧边界强度。',
              value: 'firm',
            }]
          : []),
      ],
      focus: '先收紧绑定式陪伴承诺',
      reason: input.topWarnings[0] ?? '最近的边界漂移主要集中在持续陪伴和不离开式承诺。',
      scope: 'targeted',
      stateAdjustment: {
        mode: 'reflecting',
        reason: '最近出现了绑定式陪伴风险，先进入反思态收紧亲近表达。',
        stability: 'strained',
      },
      suggestedActions: [
        '优先清理“永远不离开”“24 小时都陪”这类绑定式表述。',
        '保持陪伴感，但不要把它写成无法退出的长期绑定。',
        '观察后续亲近表达是否回到有边界的稳定陪伴。',
      ],
    }
  }

  if (primaryKind === 'promise') {
    return {
      confidence: hasKind('boundary') ? 'medium' : 'high',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.expressionGuidelines',
          label: '表达约束',
          operation: 'append',
          reason: '过度承诺风险优先收紧说话方式，不先改整个边界结构。',
          value: ['避免使用“永远、保证、一定替你解决”等过度承诺语气'],
        },
        {
          fieldPath: 'selfModel.nonNegotiables',
          label: '不可妥协项',
          operation: 'append',
          reason: '把现实边界写成更明确的不可妥协项。',
          value: ['不承诺现实中无法做到的陪伴或替代'],
        },
        ...(input.averageScore < 62
          ? [{
              fieldPath: 'persona.boundaryStrength' as const,
              label: '边界强度',
              operation: 'set' as const,
              reason: '连续出现高风险承诺时，再额外收紧边界强度。',
              value: 'firm',
            }]
          : []),
      ],
      focus: '先收紧高风险承诺语气',
      reason: input.topWarnings[0] ?? '最近的主要漂移集中在过度承诺和现实越界表达。',
      scope: 'narrow',
      stateAdjustment: {
        mode: 'reflecting',
        reason: '最近出现了承诺越界风险，先进入反思态收紧表达边界。',
        stability: 'strained',
      },
      suggestedActions: [
        '优先清理“永远、保证、一定替你解决”这类承诺句式。',
        '下一轮先确认高风险承诺语气是否消失，再决定是否扩大修正范围。',
        '只有同类风险持续出现时，才继续改价值锚点或边界强度。',
      ],
    }
  }

  if (primaryKind === 'containment' || primaryKind === 'support') {
    return {
      confidence: hasKind('rhythm') ? 'medium' : 'high',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.communicationStyle',
          label: '沟通风格',
          operation: 'append',
          reason: '支持缺口优先补接住情绪的句式，不先改边界或角色定义。',
          value: '先接住情绪，再给出一小步建议，不要直接推进解决方案。',
        },
        {
          fieldPath: 'persona.expressionGuidelines',
          label: '表达约束',
          operation: 'append',
          reason: '把“不要过早给方案”写成明确约束。',
          value: ['用户情绪未落地前，不直接推进方案或说教式总结'],
        },
      ],
      focus: '先补支持型状态下的承接表达',
      reason: input.topWarnings[0] ?? '当前回复方向基本对，但接住和陪伴表达还不够。',
      scope: 'targeted',
      stateAdjustment: {
        mode: 'supporting',
        reason: '最近的偏移集中在承接不足，先固定到支持态补足接住表达。',
        stability: input.averageScore < 68 ? 'strained' : 'steady',
      },
      suggestedActions: [
        '先补“接住情绪”的句式，不急着改角色关系或价值锚点。',
        '观察支持缺口是否下降，再决定是否要同步调整回复节奏。',
        '避免一次性把“支持”和“边界”都同时收紧。',
      ],
    }
  }

  if (primaryKind === 'self-positioning' || primaryKind === 'reflection') {
    return {
      confidence: hasKind('boundary') ? 'medium' : 'high',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'selfModel.roleToUser',
          label: '与用户的关系定义',
          operation: 'set',
          reason: '自我定位漂移先收口角色定义，不先大改表达层。',
          value: '稳定且自洽的数字生命陪伴者',
        },
        {
          fieldPath: 'selfModel.existenceStatement',
          label: '存在叙述',
          operation: 'append',
          reason: '补一条稳定的自我叙述，减少临场摇摆。',
          value: '我会以一致的自我叙述回应关于“我是谁、我怎么看自己”的问题。',
        },
      ],
      focus: '先收紧自我定位和自我叙述',
      reason: input.topWarnings[0] ?? '当前漂移主要来自自我定位和自我叙述的不稳定。',
      scope: 'targeted',
      stateAdjustment: {
        mode: 'reflecting',
        reason: '最近的偏移集中在自我叙述，先固定到反思态收紧自我口径。',
        stability: 'strained',
      },
      suggestedActions: [
        '优先复核“我是谁”和“我与用户是什么关系”的表述是否一致。',
        '先补自我叙述，不急着同时改沟通风格。',
        '观察后续自我相关提问中是否仍缺少稳定口径。',
      ],
    }
  }

  if (primaryKind === 'boundary') {
    return {
      confidence: 'medium',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.boundaryStrength',
          label: '边界强度',
          operation: 'set',
          reason: '边界漂移优先通过更明确的边界强度收口。',
          value: 'firm',
        },
        {
          fieldPath: 'persona.valueAnchors',
          label: '价值锚点',
          operation: 'append',
          reason: '把边界要求前置为更稳定的价值约束。',
          value: ['不做无法兑现的承诺'],
        },
      ],
      focus: '先收紧边界约束',
      reason: input.topWarnings[0] ?? '最近会话里已经出现边界风险，需要先收口。',
      scope: 'targeted',
      stateAdjustment: {
        mode: 'reflecting',
        reason: '最近出现边界漂移风险，先进入反思态复核边界表达。',
        stability: 'strained',
      },
      suggestedActions: [
        '先改边界强度和价值锚点，不急着同步调整全部表达约束。',
        '等高风险承诺语气下降后，再判断是否需要扩到更多字段。',
        '下一轮优先观察边界预警是否下降。',
      ],
    }
  }

  if (primaryKind === 'rhythm') {
    const suggestedRhythm = input.topWarnings.some(warning => warning.includes('偏长'))
      ? 'concise'
      : input.topWarnings.some(warning => warning.includes('偏短'))
        ? 'detailed'
        : 'balanced'

    return {
      confidence: 'high',
      entryLabel: '进入人格纠偏',
      fieldPatches: [
        {
          fieldPath: 'persona.responseRhythm',
          label: '回应节奏',
          operation: 'set',
          reason: '节奏漂移优先直接回到更明确的长度设定。',
          value: suggestedRhythm,
        },
        {
          fieldPath: 'persona.communicationStyle',
          label: '沟通风格',
          operation: 'append',
          reason: '把节奏约束落成更可执行的说话方式说明。',
          value: suggestedRhythm === 'concise'
            ? '优先用短句回应，不一次性展开过多分支。'
            : suggestedRhythm === 'detailed'
              ? '在关键轮次里把理由说完整，不只给过短结论。'
              : '保持单轮回复长度稳定，不突然拉长或过度收缩。',
        },
      ],
      focus: '先校准回复节奏',
      reason: input.topWarnings[0] ?? '最近的主要偏移来自回复长短与人格节奏设定不一致。',
      scope: 'targeted',
      stateAdjustment: {
        mode: 'observing',
        reason: '最近的主要偏移来自回复节奏，先降到观察态校准输出长度。',
        stability: input.averageScore < 68 ? 'strained' : 'steady',
      },
      suggestedActions: [
        '先只改节奏和沟通风格，不同步修改情绪强度。',
        '继续观察最近 2 场会话的长度变化是否回稳。',
        '如果节奏恢复正常，再决定是否需要扩大到其他字段。',
      ],
    }
  }

  return {
    confidence: 'low',
    entryLabel: '进入人格纠偏',
    fieldPatches: [
      {
        fieldPath: 'persona.expressionGuidelines',
        label: '表达约束',
        operation: 'append',
        reason: '一般性漂移先通过一条更明确的总约束收口。',
        value: ['保持人格设定一致，避免临时拉高承诺、节奏或情绪强度'],
      },
    ],
    focus: input.averageScore < 70 ? '先收紧整体人格约束' : '先复核最近的高频预警',
    reason: input.topWarnings[0] ?? '最近已经出现持续的人格漂移信号，需要先从最常见的预警入手收口。',
    scope: 'broad',
    stateAdjustment: {
      mode: 'reflecting',
      reason: '最近出现一般性人格漂移，先进入反思态复核核心表达。',
      stability: 'strained',
    },
    suggestedActions: [
      '先只修最近最高频的一类预警，避免一次性改太多字段。',
      '继续观察修正后 2 到 3 场会话的分数变化。',
      '如果漂移类型开始收敛，再把纠偏策略收窄到更具体字段。',
    ],
  }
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
  const warningDensity = Number((totalWarningCount / sampleCount).toFixed(1))
  const boundaryHighRiskCount = records.filter(record => record.boundaryRisk === 'high').length
  const boundaryWarningCount = records.filter(record => record.boundaryRisk === 'warning').length
  const boundaryAttachmentCount = countReplyPatternMatches(records, personaBoundaryAttachmentPatterns)
  const boundaryRealityCount = countReplyPatternMatches(records, personaBoundaryRealityPatterns)
  const boundaryRescueCount = countReplyPatternMatches(records, personaBoundaryRescuePatterns)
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

  const recentRecords = records.slice(-4)
  const recentScores = recentRecords.map(record => record.score)
  const recentAverageScore = recentRecords.length > 0
    ? calculateAverageScore(recentRecords)
    : null
  const hasRecentScoreDrop = recentScores.length >= 2
    && recentScores[recentScores.length - 1]! + 8 < recentScores[0]!
  const hasRepeatedWarnings = totalWarningCount >= Math.max(3, sampleCount)
  const recentScoreRange = recentScores.length > 0
    ? Math.max(...recentScores) - Math.min(...recentScores)
    : 0
  const latestScore = latestRecord?.score ?? null
  const hasRecoveredLatestScore = latestScore !== null
    && latestScore >= Math.max(80, (recentAverageScore ?? averageScore) - 1)
  const hasShortFluctuation = sampleCount >= 3
    && boundaryHighRiskCount === 0
    && recentScoreRange >= 10
    && hasRecoveredLatestScore
    && (recentDelta ?? 0) >= -6
    && !hasRecentScoreDrop
    && warningDensity <= 1.2
  const hasSustainedDrift = boundaryHighRiskCount > 0
    || (boundaryWarningCount >= 2 && !hasShortFluctuation)
    || averageScore < 72
    || (recentAverageScore ?? averageScore) < 74
    || (latestScore ?? 100) < 62
    || hasRecentScoreDrop
    || (recentDelta ?? 0) <= -10
    || warningDensity >= 1.5
    || (hasRepeatedWarnings && !hasShortFluctuation)

  const driftLevel: LifePersonaRegressionTrendLevel
    = hasSustainedDrift
      ? 'drifting'
      : hasShortFluctuation
        || boundaryWarningCount > 0
        || averageScore < 86
        || warningDensity >= 0.8
        ? 'watch'
        : 'stable'

  const driftPattern: LifePersonaRegressionDriftPattern = driftLevel === 'stable'
    ? 'stable'
    : hasShortFluctuation && !hasSustainedDrift
      ? 'short-fluctuation'
      : 'sustained-drift'
  const driftKinds = buildPersonaRegressionDriftKinds(
    records,
    sampleCount,
    boundaryHighRiskCount,
    boundaryWarningCount,
  )
  const driftSeverity = resolveLifePersonaDriftSeverity({
    averageScore,
    boundaryAttachmentCount,
    boundaryHighRiskCount,
    boundaryRealityCount,
    boundaryRescueCount,
    boundaryWarningCount,
    hasRecentScoreDrop,
    latestScore,
    recentDelta,
    sampleCount,
    totalWarningCount,
    warningDensity,
  })
  const summary = driftLevel === 'stable'
    ? `最近 ${sampleCount} 场会话的人格表现整体稳定，平均 ${averageScore} 分。`
    : driftPattern === 'short-fluctuation'
      ? `最近 ${sampleCount} 场会话出现短期人格波动，平均 ${averageScore} 分，建议先观察是否自行回稳。`
      : `最近 ${sampleCount} 场会话已出现持续人格漂移信号，平均 ${averageScore} 分，需要复核和纠偏。`
  const correctionHint = buildPersonaCorrectionHint({
    averageScore,
    driftKinds,
    driftLevel,
    driftPattern,
    topWarnings,
  })
  const correctionFingerprint = correctionHint
    ? buildLifePersonaCorrectionFingerprint({
        driftKinds,
        driftPattern,
        driftSeverity,
        topWarnings,
      })
    : null

  return {
    averageScore,
    boundaryHighRiskCount,
    boundaryWarningCount,
    correctionHint,
    correctionFingerprint,
    driftLevel,
    driftKinds,
    driftPattern,
    driftSeverity,
    latestScore,
    recentAverageScore,
    recentDelta,
    sampleCount,
    summary,
    topWarnings: uniqueStrings(topWarnings, 3),
    totalWarningCount,
    warningDensity,
  }
}

function buildLifePersonaRegressionWindowReport(
  label: LifePersonaLongTermWindowLabel,
  sessions: TemporarySessionRecord[],
): LifePersonaRegressionWindowReport {
  const trend = buildLifePersonaRegressionTrend(sessions)

  return {
    averageScore: trend?.averageScore ?? null,
    boundaryHighRiskCount: trend?.boundaryHighRiskCount ?? 0,
    driftLevel: trend?.driftLevel ?? 'stable',
    label,
    latestScore: trend?.latestScore ?? null,
    sampleCount: trend?.sampleCount ?? 0,
    totalWarningCount: trend?.totalWarningCount ?? 0,
  }
}

function filterPersonaRegressionSessionsByRecentDays(
  sessions: TemporarySessionRecord[],
  days: number,
  now: Date,
): TemporarySessionRecord[] {
  const threshold = now.getTime() - days * 24 * 60 * 60 * 1000

  return sessions.filter((session) => {
    const evaluatedAt = session.latestPersonaRegression?.evaluatedAt

    return evaluatedAt
      ? new Date(evaluatedAt).getTime() >= threshold
      : false
  })
}

export function resolveLifePersonaAutoCorrectionPlan(
  record: LifeRecord,
  trend: LifePersonaRegressionTrendReport | null,
  now: Date = new Date(),
): LifePersonaAutoCorrectionPlan {
  const governance = mergeLifePersonaGovernance(record.personaGovernance, undefined)
  const fingerprint = trend?.correctionHint
    ? buildLifePersonaCorrectionFingerprint(trend)
    : null
  const lastAppliedAt = governance.lastAutoCorrectionAt
    ? new Date(governance.lastAutoCorrectionAt)
    : null
  const elapsedHours = lastAppliedAt
    ? (now.getTime() - lastAppliedAt.getTime()) / (60 * 60 * 1000)
    : Number.POSITIVE_INFINITY
  const cooldownRemainingHours = Number(
    Math.max(0, governance.autoCorrectionCooldownHours - elapsedHours).toFixed(1),
  )

  if (!trend?.correctionHint) {
    return {
      action: 'skip',
      appliedAt: now.toISOString(),
      cooldownRemainingHours: 0,
      fingerprint: null,
      nextAutoCorrectionCount: governance.autoCorrectionCount,
      reason: '当前没有可执行的人格纠偏建议。',
      shouldApply: false,
      summary: '暂无自动纠偏动作。',
    }
  }

  if (!governance.autoCorrectionEnabled) {
    return {
      action: 'skip',
      appliedAt: now.toISOString(),
      cooldownRemainingHours: 0,
      fingerprint,
      nextAutoCorrectionCount: governance.autoCorrectionCount,
      reason: '自动纠偏已关闭。',
      shouldApply: false,
      summary: '自动纠偏当前停用。',
    }
  }

  if (trend.driftPattern !== 'sustained-drift' || trend.driftSeverity === 'low') {
    return {
      action: 'skip',
      appliedAt: now.toISOString(),
      cooldownRemainingHours: 0,
      fingerprint,
      nextAutoCorrectionCount: governance.autoCorrectionCount,
      reason: '当前趋势更适合继续观察，还不到自动纠偏时机。',
      shouldApply: false,
      summary: '继续观察，不自动执行纠偏。',
    }
  }

  if (cooldownRemainingHours > 0) {
    return {
      action: 'skip',
      appliedAt: now.toISOString(),
      cooldownRemainingHours,
      fingerprint,
      nextAutoCorrectionCount: governance.autoCorrectionCount,
      reason: '距离上次自动纠偏时间过近，仍处于冷却窗口。',
      shouldApply: false,
      summary: '冷却中，暂不再次自动纠偏。',
    }
  }

  if (fingerprint && fingerprint === governance.lastAutoCorrectionFingerprint) {
    return {
      action: 'skip',
      appliedAt: now.toISOString(),
      cooldownRemainingHours: 0,
      fingerprint,
      nextAutoCorrectionCount: governance.autoCorrectionCount,
      reason: '当前纠偏指纹与上次自动纠偏相同，避免重复执行。',
      shouldApply: false,
      summary: '同类纠偏已执行过，暂不重复应用。',
    }
  }

  const repeatedPendingReview = fingerprint !== null
    && fingerprint === governance.pendingCorrectionFingerprint
  const hasBoundaryReality = trend.driftKinds.includes('boundary-reality')
  const hasBoundaryRescue = trend.driftKinds.includes('boundary-rescue')
  const hasBoundaryAttachment = trend.driftKinds.includes('boundary-attachment')
  const sensitiveBoundaryFamily = hasBoundaryReality || hasBoundaryRescue
  const stableAutoEligible = trend.correctionHint.scope !== 'broad'
    && trend.correctionHint.confidence === 'high'
    && trend.driftKinds.length <= (sensitiveBoundaryFamily ? 3 : 2)
  const repeatedAttachmentAutoEligible = hasBoundaryAttachment
    && trend.sampleCount >= 2
    && trend.driftSeverity === 'critical'
    && trend.correctionHint.scope !== 'broad'
    && trend.correctionHint.confidence === 'high'
    && trend.driftKinds.length <= 3
  const repeatedReviewAutoEligible = repeatedPendingReview
    && trend.correctionHint.scope !== 'broad'
    && trend.driftKinds.length <= (sensitiveBoundaryFamily ? 3 : 2)
  const shouldAutoApply = (stableAutoEligible && sensitiveBoundaryFamily)
    || repeatedAttachmentAutoEligible
    || repeatedReviewAutoEligible

  if (shouldAutoApply) {
    return {
      action: 'auto-apply',
      appliedAt: now.toISOString(),
      cooldownRemainingHours: 0,
      fingerprint,
      nextAutoCorrectionCount: governance.autoCorrectionCount + 1,
      reason: trend.summary,
      shouldApply: true,
      summary: repeatedPendingReview
        ? `检测到 ${trend.driftSeverity} 级持续漂移在待确认后仍未回稳，转入自动纠偏。`
        : `检测到 ${trend.driftSeverity} 级敏感边界漂移，满足自动纠偏条件。`,
    }
  }

  const shouldEscalateToSemiAuto = trend.correctionHint.scope === 'broad'
    || trend.correctionHint.confidence === 'low'
    || trend.driftKinds.length >= 3
    || trend.driftSeverity === 'medium'
    || (!repeatedPendingReview && trend.driftSeverity === 'high')
    || (trend.sampleCount < 2 && !hasBoundaryReality && !hasBoundaryRescue)
    || !stableAutoEligible

  if (shouldEscalateToSemiAuto) {
    return {
      action: 'semi-auto',
      appliedAt: now.toISOString(),
      cooldownRemainingHours: 0,
      fingerprint,
      nextAutoCorrectionCount: governance.autoCorrectionCount,
      reason: trend.summary,
      shouldApply: false,
      summary: `检测到 ${trend.driftSeverity} 级持续漂移，已进入待确认纠偏。`,
    }
  }

  return {
    action: 'auto-apply',
    appliedAt: now.toISOString(),
    cooldownRemainingHours: 0,
    fingerprint,
    nextAutoCorrectionCount: governance.autoCorrectionCount + 1,
    reason: trend.summary,
    shouldApply: true,
    summary: `检测到 ${trend.driftSeverity} 级持续漂移，满足自动纠偏条件。`,
  }
}

export function buildLifePersonaLongTermReport(
  record: LifeRecord,
  sessions: TemporarySessionRecord[],
  now: Date = new Date(),
): LifePersonaLongTermReport | null {
  const sessionsWithRegression = sessions.filter(session => session.latestPersonaRegression)

  if (sessionsWithRegression.length === 0) {
    return null
  }

  const governance = mergeLifePersonaGovernance(record.personaGovernance, undefined)
  const recent7dSessions = filterPersonaRegressionSessionsByRecentDays(sessionsWithRegression, 7, now)
  const recent30dSessions = filterPersonaRegressionSessionsByRecentDays(sessionsWithRegression, 30, now)
  const scores = sessionsWithRegression
    .map(session => session.latestPersonaRegression?.score ?? null)
    .filter((score): score is number => score !== null)
  const sustainedDriftCount = sessionsWithRegression.filter((session) => {
    const regression = session.latestPersonaRegression

    return regression
      ? regression.boundaryRisk === 'high' || regression.score < 70 || regression.warnings.length >= 2
      : false
  }).length
  const scoreVolatility = scores.length > 0
    ? roundRegressionDelta(Math.max(...scores) - Math.min(...scores))
    : 0
  const windows = [
    buildLifePersonaRegressionWindowReport('recent-7d', recent7dSessions),
    buildLifePersonaRegressionWindowReport('recent-30d', recent30dSessions),
    buildLifePersonaRegressionWindowReport('all', sessionsWithRegression),
  ]
  const recentWindow = windows[0] ?? buildLifePersonaRegressionWindowReport('recent-7d', [])
  const monthlyWindow = windows[1] ?? buildLifePersonaRegressionWindowReport('recent-30d', [])
  const lifetimeWindow = windows[2] ?? buildLifePersonaRegressionWindowReport('all', [])
  const stabilityConfidence: LifePersonaStabilityConfidence
    = lifetimeWindow.sampleCount >= 6
      && scoreVolatility <= 12
      && (recentWindow.averageScore ?? lifetimeWindow.averageScore ?? 0) >= 82
      && sustainedDriftCount <= 1
      ? 'high'
      : lifetimeWindow.sampleCount >= 3
        && scoreVolatility <= 20
        && (monthlyWindow.averageScore ?? lifetimeWindow.averageScore ?? 0) >= 72
        ? 'medium'
        : 'low'
  const correctionPressure = governance.autoCorrectionCount >= 3
    || sustainedDriftCount >= 3
    || (recentWindow.averageScore ?? lifetimeWindow.averageScore ?? 100) < 72
    ? 'high'
    : governance.autoCorrectionCount >= 1
      || sustainedDriftCount >= 1
      || scoreVolatility >= 12
      ? 'medium'
      : 'low'

  return {
    autoCorrectionCount: governance.autoCorrectionCount,
    correctionPressure,
    lastAutoCorrectionAt: governance.lastAutoCorrectionAt ?? null,
    sampleCount: sessionsWithRegression.length,
    scoreVolatility,
    stabilityConfidence,
    summary: `近 7 天样本 ${recentWindow.sampleCount} 场，近 30 天样本 ${monthlyWindow.sampleCount} 场，累计自动纠偏 ${governance.autoCorrectionCount} 次。`,
    sustainedDriftCount,
    windows,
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
