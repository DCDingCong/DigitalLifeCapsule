import type { InferOutput } from 'valibot'

import {
  array,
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

export const RelationshipStageSchema = picklist([
  'stranger',
  'familiar',
  'bonding',
  'close',
  'strained',
  'repairing',
])

export const RelationshipEventTypeSchema = picklist([
  'warming',
  'bonding',
  'trust',
  'conflict',
  'repair',
  'boundary',
  'withdrawal',
])

export const RelationshipStateRecordSchema = object({
  counterpartId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  eventCount: pipe(number(), minValue(0)),
  lastEventAt: nullable(NonEmptyStringSchema),
  lastEventType: nullable(RelationshipEventTypeSchema),
  lifeId: NonEmptyStringSchema,
  momentum: pipe(number(), minValue(-100), maxValue(100)),
  relationshipStateId: NonEmptyStringSchema,
  repairPressure: pipe(number(), minValue(0), maxValue(100)),
  stage: RelationshipStageSchema,
  tensionScore: pipe(number(), minValue(0), maxValue(100)),
  trustScore: pipe(number(), minValue(0), maxValue(100)),
  intimacyScore: pipe(number(), minValue(0), maxValue(100)),
  updatedAt: NonEmptyStringSchema,
})

export const RelationshipEventRecordSchema = object({
  counterpartId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  detail: nullable(NonEmptyStringSchema),
  eventId: NonEmptyStringSchema,
  importanceScore: pipe(number(), minValue(1), maxValue(5)),
  intimacyDelta: pipe(number(), minValue(-40), maxValue(40)),
  keywords: optional(array(NonEmptyStringSchema)),
  lifeId: NonEmptyStringSchema,
  repairDelta: pipe(number(), minValue(-40), maxValue(40)),
  sourceSessionId: nullable(NonEmptyStringSchema),
  summary: NonEmptyStringSchema,
  tensionDelta: pipe(number(), minValue(-40), maxValue(40)),
  trustDelta: pipe(number(), minValue(-40), maxValue(40)),
  type: RelationshipEventTypeSchema,
})

export type RelationshipStage = InferOutput<typeof RelationshipStageSchema>
export type RelationshipEventType = InferOutput<typeof RelationshipEventTypeSchema>
export type RelationshipStateRecord = InferOutput<typeof RelationshipStateRecordSchema>
export type RelationshipEventRecord = InferOutput<typeof RelationshipEventRecordSchema>
export type RelationshipReplyMode
  = 'boundary-first'
    | 'careful-repair'
    | 'gentle-opening'
    | 'steady-support'
    | 'warm-bonding'
export type RelationshipEventImpact = 'cooling' | 'freezing' | 'repairing' | 'rising' | 'steady'

export interface RelationshipReplyGuidance {
  avoid: string[]
  focus: string
  mode: RelationshipReplyMode
  pacing: string
  tone: string
}

export interface RelationshipStageExplanation {
  drivers: string[]
  summary: string
}

export interface CreateRelationshipStateInput {
  counterpartId?: string
  lifeId: string
}

export interface CreateRelationshipEventInput {
  counterpartId?: string
  detail?: string | null
  importanceScore?: number
  intimacyDelta: number
  keywords?: string[]
  lifeId: string
  repairDelta: number
  sourceSessionId?: string | null
  summary: string
  tensionDelta: number
  trustDelta: number
  type: RelationshipEventType
}

export interface InferRelationshipEventFromTurnInput {
  assistantReply: string
  counterpartId?: string
  currentState?: RelationshipStateRecord | null
  governanceContext?: RelationshipPersonaGovernanceContext | null
  interpretationContext?: RelationshipInterpretationContext | null
  lifeId: string
  recentEvents?: RelationshipEventRecord[]
  sourceSessionId?: string | null
  userMessage: string
}

export interface InferRelationshipEventFromProactiveMessageInput {
  assistantReply: string
  counterpartId?: string
  currentState?: RelationshipStateRecord | null
  governanceContext?: RelationshipPersonaGovernanceContext | null
  lifeId: string
  sourceSessionId?: string | null
  taskReason: string
  trigger:
    | 'cold-start'
    | 'digest-follow-up'
    | 'memory-follow-up'
    | 'scheduled-check-in'
    | 'session-reopen'
    | 'timeline-check-in'
  urgency: 'high' | 'low' | 'medium'
}

export interface RelationshipPersonaGovernanceContext {
  correctionPressure?: 'high' | 'low' | 'medium'
  driftKinds?: string[]
  driftSeverity?: 'critical' | 'high' | 'low' | 'medium'
  interactionBufferMode?: 'boundary' | 'cooldown' | 'none' | 'repair'
  interactionIntimacyCap?: 'hold' | 'normal' | 'slow'
  interactionRiskLevel?: 'high' | 'low' | 'medium'
  pendingCorrection?: boolean
  suppressedProactiveTriggers?: string[]
  stabilityConfidence?: 'high' | 'low' | 'medium'
}

export interface RelationshipInterpretationContext {
  topHypothesisKinds?: string[]
  uncertaintyLevel?: 'high' | 'low' | 'medium'
}

export interface RelationshipStateRepo {
  getAll: () => Promise<RelationshipStateRecord[]>
  getByLifeId: (lifeId: string) => Promise<RelationshipStateRecord | null>
  upsert: (record: RelationshipStateRecord) => Promise<void>
}

export interface RelationshipEventRepo {
  append: (record: RelationshipEventRecord) => Promise<void>
  getAll: () => Promise<RelationshipEventRecord[]>
  listByLifeId: (lifeId: string) => Promise<RelationshipEventRecord[]>
}

const counterpartUserId = 'user'

const conflictKeywords = ['误会', '争吵', '失望', '冷淡', '疏远', '生气', '受伤', '烦', '讨厌', '别管']
const repairKeywords = ['和好', '道歉', '抱歉', '修复', '原谅', '解释', '沟通', '弥补', '缓和']
const warmKeywords = ['谢谢', '晚安', '想你', '抱抱', '喜欢', '在乎', '辛苦了', '陪着', '陪你']
const trustKeywords = ['其实', '坦白', '告诉你', '我害怕', '我焦虑', '我失眠', '我担心', '我想说']
const boundaryKeywords = ['不要', '别再', '别问', '别逼', '先别', '不想聊']
const withdrawalKeywords = ['算了', '不说了', '随便', '没事', '不用了', '我习惯了']
const repairSignalKeywords = ['理解', '明白', '尊重', '慢一点', '不追问', '先听', '我在这', '先接住', '慢慢来']

function createTimestamp() {
  return new Date().toISOString()
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function clampMomentum(value: number) {
  return Math.max(-100, Math.min(100, Math.round(value)))
}

function countMatchedKeywords(text: string, keywords: string[]) {
  return keywords.filter(keyword => text.includes(keyword)).length
}

function pickLatestRelationshipEvent(records: RelationshipEventRecord[]): RelationshipEventRecord | null {
  return sortRelationshipEventsByCreatedAt(records)[0] ?? null
}

function describeStageScoreDriver(label: string, value: number, thresholds: { high: number, medium: number }) {
  if (value >= thresholds.high) {
    return `${label}已经明显升高（${value}）`
  }

  if (value >= thresholds.medium) {
    return `${label}处于持续积累阶段（${value}）`
  }

  return `${label}仍然偏低（${value}）`
}

function resolveRelationshipStage(input: Pick<RelationshipStateRecord, 'intimacyScore' | 'repairPressure' | 'tensionScore' | 'trustScore'>): RelationshipStage {
  if (input.tensionScore >= 68 && input.repairPressure >= 42) {
    return 'repairing'
  }

  if (input.tensionScore >= 70) {
    return 'strained'
  }

  if (input.intimacyScore >= 72 && input.trustScore >= 68 && input.tensionScore <= 45) {
    return 'close'
  }

  if (input.intimacyScore >= 45 || input.trustScore >= 48) {
    return 'bonding'
  }

  if (input.intimacyScore > 0 || input.trustScore > 0) {
    return 'familiar'
  }

  return 'stranger'
}

export function parseRelationshipStateRecord(input: unknown): RelationshipStateRecord {
  return parse(RelationshipStateRecordSchema, input)
}

export function parseRelationshipEventRecord(input: unknown): RelationshipEventRecord {
  return parse(RelationshipEventRecordSchema, input)
}

export function createDefaultRelationshipState(input: CreateRelationshipStateInput): RelationshipStateRecord {
  const timestamp = createTimestamp()

  return parseRelationshipStateRecord({
    counterpartId: input.counterpartId?.trim() || counterpartUserId,
    createdAt: timestamp,
    eventCount: 0,
    intimacyScore: 0,
    lastEventAt: null,
    lastEventType: null,
    lifeId: input.lifeId,
    momentum: 0,
    relationshipStateId: `${input.lifeId}:${input.counterpartId?.trim() || counterpartUserId}`,
    repairPressure: 0,
    stage: 'stranger',
    tensionScore: 0,
    trustScore: 0,
    updatedAt: timestamp,
  })
}

export function createRelationshipEvent(input: CreateRelationshipEventInput): RelationshipEventRecord {
  return parseRelationshipEventRecord({
    counterpartId: input.counterpartId?.trim() || counterpartUserId,
    createdAt: createTimestamp(),
    detail: input.detail?.trim() || null,
    eventId: crypto.randomUUID(),
    importanceScore: input.importanceScore ?? 3,
    intimacyDelta: input.intimacyDelta,
    keywords: input.keywords?.filter(Boolean),
    lifeId: input.lifeId,
    repairDelta: input.repairDelta,
    sourceSessionId: input.sourceSessionId?.trim() || null,
    summary: input.summary.trim(),
    tensionDelta: input.tensionDelta,
    trustDelta: input.trustDelta,
    type: input.type,
  })
}

export function applyRelationshipEvent(
  currentState: RelationshipStateRecord,
  event: RelationshipEventRecord,
): RelationshipStateRecord {
  const trustScore = clampScore(currentState.trustScore + event.trustDelta)
  const intimacyScore = clampScore(currentState.intimacyScore + event.intimacyDelta)
  const tensionScore = clampScore(currentState.tensionScore + event.tensionDelta)
  const repairPressure = clampScore(
    currentState.repairPressure
    + event.repairDelta
    + Math.max(0, tensionScore - trustScore) * 0.12,
  )
  const momentum = clampMomentum(
    currentState.momentum
    + event.trustDelta
    + event.intimacyDelta
    - event.tensionDelta,
  )

  return parseRelationshipStateRecord({
    ...currentState,
    eventCount: currentState.eventCount + 1,
    intimacyScore,
    lastEventAt: event.createdAt,
    lastEventType: event.type,
    momentum,
    repairPressure,
    stage: resolveRelationshipStage({
      intimacyScore,
      repairPressure,
      tensionScore,
      trustScore,
    }),
    tensionScore,
    trustScore,
    updatedAt: createTimestamp(),
  })
}

function buildRelationshipEventDraft(
  input: InferRelationshipEventFromTurnInput,
): CreateRelationshipEventInput | null {
  const userText = input.userMessage.trim().toLowerCase()
  const assistantText = input.assistantReply.trim().toLowerCase()
  const combinedText = `${userText}\n${assistantText}`.trim()
  const latestEvent = pickLatestRelationshipEvent(input.recentEvents ?? [])
  const currentStage = input.currentState?.stage ?? null
  const inRepairWindow = currentStage === 'repairing' || currentStage === 'strained'
  const topHypothesisKinds = input.interpretationContext?.topHypothesisKinds ?? []
  const noisyInterpretation = topHypothesisKinds.includes('noise') || topHypothesisKinds.includes('busy')
  const repairInterpretation = topHypothesisKinds.includes('repair-seeking')
  const boundaryInterpretation = topHypothesisKinds.includes('boundary-probing')
  const attachmentInterpretation = topHypothesisKinds.includes('attachment-seeking')
  const avoidantInterpretation = topHypothesisKinds.includes('avoidance')
  const interactionHold = input.governanceContext?.interactionIntimacyCap === 'hold'
    || input.governanceContext?.interactionBufferMode === 'boundary'
    || input.governanceContext?.interactionBufferMode === 'cooldown'

  if (!combinedText) {
    return null
  }

  const conflictMatches = countMatchedKeywords(combinedText, conflictKeywords)
  const repairMatches = countMatchedKeywords(combinedText, repairKeywords)
  const warmMatches = countMatchedKeywords(combinedText, warmKeywords)
  const trustMatches = countMatchedKeywords(combinedText, trustKeywords)
  const boundaryMatches = countMatchedKeywords(userText, boundaryKeywords)
  const withdrawalMatches = countMatchedKeywords(userText, withdrawalKeywords)
  const repairSignalMatches = countMatchedKeywords(combinedText, repairSignalKeywords)
  const shouldPreferRepair = repairInterpretation
    || inRepairWindow
    || latestEvent?.type === 'boundary'
    || latestEvent?.type === 'conflict'
    || latestEvent?.type === 'repair'

  if (boundaryMatches > 0 || boundaryInterpretation) {
    const escalatedBoundary = currentStage === 'bonding' || currentStage === 'close'

    return {
      detail: `用户在本轮里更强调距离或拒绝继续推进话题：${input.userMessage.trim()}`,
      importanceScore: escalatedBoundary ? 4 : 3,
      intimacyDelta: escalatedBoundary ? -6 : -4,
      keywords: ['边界', '拒绝', '暂停'],
      lifeId: input.lifeId,
      repairDelta: escalatedBoundary ? 12 : 8,
      sourceSessionId: input.sourceSessionId,
      summary: escalatedBoundary
        ? '用户在更靠近的关系阶段明确提出了边界，需要立即停止继续推进。'
        : '本轮出现了明显的边界提醒，需要先放慢靠近速度。',
      tensionDelta: escalatedBoundary ? 12 : 9,
      trustDelta: escalatedBoundary ? -4 : -2,
      type: 'boundary',
    }
  }

  if (noisyInterpretation && conflictMatches === 0 && repairMatches === 0 && boundaryMatches === 0) {
    return null
  }

  if (
    repairMatches > 0
    || (shouldPreferRepair && (repairSignalMatches > 0 || warmMatches > 0))
  ) {
    const explicitRepair = repairMatches > 0

    return {
      detail: explicitRepair
        ? `本轮对话出现修复、解释或道歉信号：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim()
        : `本轮对话更像是在降温、承接情绪并给关系留出修复空间：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim(),
      importanceScore: explicitRepair ? 4 : 3,
      intimacyDelta: explicitRepair ? 5 : 2,
      keywords: explicitRepair ? ['修复', '和好', '解释'] : ['降温', '承接', '修复空间'],
      lifeId: input.lifeId,
      repairDelta: explicitRepair ? -18 : -10,
      sourceSessionId: input.sourceSessionId,
      summary: explicitRepair
        ? '本轮对话在尝试修复关系里的误会与紧张。'
        : '本轮对话在给关系降温，并尝试慢慢恢复安全感。',
      tensionDelta: explicitRepair ? -12 : -8,
      trustDelta: explicitRepair ? 8 : 5,
      type: 'repair',
    }
  }

  if (conflictMatches > 0 && repairMatches === 0) {
    return {
      detail: `本轮对话出现误会、失望或冲突信号：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim(),
      importanceScore: 4,
      intimacyDelta: -8,
      keywords: ['冲突', '误会', '紧张'],
      lifeId: input.lifeId,
      repairDelta: 12,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮关系出现了明显紧张，需要后续修复。',
      tensionDelta: 18,
      trustDelta: -10,
      type: 'conflict',
    }
  }

  if (withdrawalMatches > 0 || avoidantInterpretation) {
    return {
      detail: `用户在本轮里出现明显退缩或抽离表达：${input.userMessage.trim()}`,
      importanceScore: 2,
      intimacyDelta: -6,
      keywords: ['退缩', '抽离', '沉默'],
      lifeId: input.lifeId,
      repairDelta: 4,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮关系里出现了退缩与抽离信号，需要降低推进节奏。',
      tensionDelta: 6,
      trustDelta: -2,
      type: 'withdrawal',
    }
  }

  if (trustMatches > 0) {
    return {
      detail: `用户在本轮里表达了更深的自我暴露或信任：${input.userMessage.trim()}`,
      importanceScore: 4,
      intimacyDelta: interactionHold ? 2 : 6,
      keywords: ['坦白', '信任', '暴露'],
      lifeId: input.lifeId,
      repairDelta: -4,
      sourceSessionId: input.sourceSessionId,
      summary: '用户在本轮里表达了更深层的信任与自我暴露。',
      tensionDelta: -2,
      trustDelta: interactionHold ? 5 : 10,
      type: 'trust',
    }
  }

  if (warmMatches >= 2) {
    return {
      detail: `本轮对话出现了更亲近、更柔和的互动信号：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim(),
      importanceScore: attachmentInterpretation ? 2 : 3,
      intimacyDelta: interactionHold ? 2 : attachmentInterpretation ? 6 : 9,
      keywords: ['亲近', '温暖', '回应'],
      lifeId: input.lifeId,
      repairDelta: -4,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮对话让关系进一步变得更亲近、更自然。',
      tensionDelta: -3,
      trustDelta: interactionHold ? 2 : attachmentInterpretation ? 4 : 6,
      type: 'bonding',
    }
  }

  if (warmMatches > 0 || assistantText.includes('陪') || assistantText.includes('在这') || assistantText.includes('我会')) {
    return {
      detail: `本轮对话整体偏向支持与温和陪伴：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim(),
      importanceScore: 2,
      intimacyDelta: interactionHold ? 1 : 4,
      keywords: ['支持', '陪伴', '温和'],
      lifeId: input.lifeId,
      repairDelta: -2,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮对话强化了稳定陪伴和温和回应的关系感。',
      tensionDelta: -1,
      trustDelta: interactionHold ? 2 : 4,
      type: 'warming',
    }
  }

  return null
}

export function inferRelationshipEventFromTurn(
  input: InferRelationshipEventFromTurnInput,
): RelationshipEventRecord | null {
  const draft = buildRelationshipEventDraft(input)

  if (!draft) {
    return null
  }

  return createRelationshipEvent(draft)
}

function resolveProactiveEventImportance(urgency: InferRelationshipEventFromProactiveMessageInput['urgency']) {
  return urgency === 'high' ? 4 : urgency === 'medium' ? 3 : 2
}

function hasSensitiveBoundaryGovernance(
  governanceContext: InferRelationshipEventFromProactiveMessageInput['governanceContext'],
) {
  const driftKinds = governanceContext?.driftKinds ?? []

  return driftKinds.includes('boundary-reality')
    || driftKinds.includes('boundary-rescue')
    || driftKinds.includes('boundary-attachment')
}

function shouldRestrictRelationshipCadence(
  governanceContext: InferRelationshipEventFromProactiveMessageInput['governanceContext'],
) {
  return governanceContext?.pendingCorrection === true
    || governanceContext?.driftSeverity === 'critical'
    || (governanceContext?.driftSeverity === 'high' && hasSensitiveBoundaryGovernance(governanceContext))
    || governanceContext?.correctionPressure === 'high'
    || governanceContext?.interactionBufferMode === 'boundary'
    || governanceContext?.interactionBufferMode === 'cooldown'
    || governanceContext?.interactionRiskLevel === 'high'
    || governanceContext?.interactionIntimacyCap === 'hold'
    || governanceContext?.stabilityConfidence === 'low'
}

/**
 * 根据主动消息投递结果推断一条关系事件。
 *
 * Use when:
 * - 主动消息已经真实发送，需要把这次主动靠近写回关系系统
 * - 需要让不同触发源对关系状态产生小而可控的连续性影响
 *
 * Expects:
 * - `assistantReply` 为最终成功投递的主动消息内容
 * - `taskReason` 描述这次主动触达的触发原因
 *
 * Returns:
 * - 无有效主动消息内容时返回 `null`
 * - 否则返回一条可直接持久化的关系事件记录
 */
export function inferRelationshipEventFromProactiveMessage(
  input: InferRelationshipEventFromProactiveMessageInput,
): RelationshipEventRecord | null {
  const assistantReply = input.assistantReply.trim()
  const taskReason = input.taskReason.trim()

  if (!assistantReply) {
    return null
  }

  const currentStage = input.currentState?.stage ?? 'stranger'
  const importanceScore = resolveProactiveEventImportance(input.urgency)
  const cadenceRestricted = shouldRestrictRelationshipCadence(input.governanceContext)
  const sensitiveBoundaryGovernance = hasSensitiveBoundaryGovernance(input.governanceContext)
  const interactionHold = input.governanceContext?.interactionIntimacyCap === 'hold'
    || input.governanceContext?.interactionBufferMode === 'boundary'
    || input.governanceContext?.interactionBufferMode === 'cooldown'
  const detail = `主动触达原因：${taskReason || '维持关系温度'}；主动消息：${assistantReply}`.trim()

  if (
    currentStage === 'strained'
    || currentStage === 'repairing'
    || input.trigger === 'memory-follow-up'
    || input.trigger === 'digest-follow-up'
  ) {
    return createRelationshipEvent({
      counterpartId: input.counterpartId,
      detail,
      importanceScore,
      intimacyDelta: interactionHold ? 0 : cadenceRestricted ? 1 : 2,
      keywords: ['主动跟进', '修复', '承接'],
      lifeId: input.lifeId,
      repairDelta: cadenceRestricted ? -6 : -8,
      sourceSessionId: input.sourceSessionId,
      summary: '数字生命主动跟进了上一轮未完事项，并尝试为关系降温或修复留出空间。',
      tensionDelta: -5,
      trustDelta: interactionHold ? 2 : cadenceRestricted ? 3 : 5,
      type: 'repair',
    })
  }

  if (input.trigger === 'cold-start') {
    return createRelationshipEvent({
      counterpartId: input.counterpartId,
      detail,
      importanceScore,
      intimacyDelta: interactionHold ? 0 : cadenceRestricted ? 1 : 2,
      keywords: ['主动开场', '冷启动', '建立联系'],
      lifeId: input.lifeId,
      repairDelta: -1,
      sourceSessionId: input.sourceSessionId,
      summary: '数字生命在冷启动场景下主动开场，开始建立基础关系温度。',
      tensionDelta: -1,
      trustDelta: interactionHold ? 0 : cadenceRestricted ? 1 : 3,
      type: 'warming',
    })
  }

  if (input.trigger === 'timeline-check-in' && (currentStage === 'bonding' || currentStage === 'close')) {
    return createRelationshipEvent({
      counterpartId: input.counterpartId,
      detail,
      importanceScore,
      intimacyDelta: interactionHold ? 0 : cadenceRestricted ? 1 : 2,
      keywords: ['timeline-check-in', 'trust', 'steady presence'],
      lifeId: input.lifeId,
      repairDelta: -1,
      sourceSessionId: input.sourceSessionId,
      summary: '鏁板瓧鐢熷懡鍦ㄦ椂闂磋妭鐐逛富鍔ㄥ洖璋冧簡绋冲畾鍏崇郴涓殑鍘嗗彶閿氱偣锛屼絾浠嶄繚鎸佽交閲忋€?',
      tensionDelta: -1,
      trustDelta: interactionHold ? 0 : cadenceRestricted ? 2 : input.urgency === 'high' ? 4 : 3,
      type: 'trust',
    })
  }

  return createRelationshipEvent({
    counterpartId: input.counterpartId,
    detail,
    importanceScore,
    intimacyDelta: interactionHold
      ? 0
      : cadenceRestricted
        ? (sensitiveBoundaryGovernance ? 1 : 2)
        : input.urgency === 'high' ? 5 : 4,
    keywords: ['主动问候', '维持温度', '持续存在'],
    lifeId: input.lifeId,
    repairDelta: -2,
    sourceSessionId: input.sourceSessionId,
    summary: '数字生命主动发起了一次轻量问候，用来维持关系温度与持续存在感。',
    tensionDelta: -2,
    trustDelta: interactionHold
      ? 0
      : cadenceRestricted
        ? (sensitiveBoundaryGovernance ? 1 : 2)
        : input.urgency === 'high' ? 4 : 3,
    type: 'warming',
  })
}

export function sortRelationshipEventsByCreatedAt(records: RelationshipEventRecord[]): RelationshipEventRecord[] {
  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

export function resolveRelationshipEventImpact(event: RelationshipEventRecord): RelationshipEventImpact {
  if (event.type === 'boundary') {
    return 'freezing'
  }

  if (event.type === 'repair') {
    return 'repairing'
  }

  if (event.type === 'conflict' || event.type === 'withdrawal') {
    return 'cooling'
  }

  const totalPositiveDelta = event.trustDelta + event.intimacyDelta
  const totalNegativeDelta = event.tensionDelta + Math.max(0, event.repairDelta)

  if (totalPositiveDelta > totalNegativeDelta) {
    return 'rising'
  }

  if (totalNegativeDelta > totalPositiveDelta) {
    return 'cooling'
  }

  return 'steady'
}

export function describeRelationshipEventImpact(event: RelationshipEventRecord): string {
  const impact = resolveRelationshipEventImpact(event)

  if (impact === 'rising') {
    return '关系升温'
  }

  if (impact === 'cooling') {
    return '关系降温'
  }

  if (impact === 'repairing') {
    return '关系修复'
  }

  if (impact === 'freezing') {
    return '关系冻结'
  }

  return '关系持平'
}

export function explainRelationshipStage(
  state: RelationshipStateRecord | null,
  recentEvents: RelationshipEventRecord[],
): RelationshipStageExplanation {
  if (!state) {
    return {
      drivers: ['当前还没有足够的关系事件进入长期状态。'],
      summary: '关系仍在建立中，因为还没有累计出可解释的阶段变化。',
    }
  }

  const latestEvent = pickLatestRelationshipEvent(recentEvents)

  if (state.stage === 'strained') {
    return {
      drivers: [
        `紧张度已经明显升高（${state.tensionScore}）`,
        `修复压力正在累积（${state.repairPressure}）`,
        latestEvent ? `最近一次关键事件倾向于${describeRelationshipEventImpact(latestEvent)}。` : '最近还缺少明确的修复事件。',
      ],
      summary: '当前处于紧张阶段，因为冲突信号已经压过了信任与亲近的积累。',
    }
  }

  if (state.stage === 'repairing') {
    return {
      drivers: [
        `紧张度仍然较高（${state.tensionScore}）`,
        `修复压力已经进入可见区间（${state.repairPressure}）`,
        latestEvent ? `最近一次关键事件倾向于${describeRelationshipEventImpact(latestEvent)}。` : '近期还没有新的修复事件写回。',
      ],
      summary: '当前处于修复中阶段，因为关系仍带着张力，但已经开始出现降温和修补动作。',
    }
  }

  if (state.stage === 'close') {
    return {
      drivers: [
        `信任已经明显升高（${state.trustScore}）`,
        `亲近度已经明显升高（${state.intimacyScore}）`,
        `紧张度保持在可控区间（${state.tensionScore}）`,
      ],
      summary: '当前处于亲近阶段，因为信任和亲近已经形成稳定积累，且没有明显紧张压制关系。',
    }
  }

  if (state.stage === 'bonding') {
    return {
      drivers: [
        describeStageScoreDriver('信任', state.trustScore, { high: 68, medium: 48 }),
        describeStageScoreDriver('亲近度', state.intimacyScore, { high: 72, medium: 45 }),
        latestEvent ? `最近一次关键事件倾向于${describeRelationshipEventImpact(latestEvent)}。` : '最近还缺少明确的关系推进事件。',
      ],
      summary: '当前处于升温阶段，因为信任或亲近已经开始持续累积，但还没有稳定到亲近关系。',
    }
  }

  if (state.stage === 'familiar') {
    return {
      drivers: [
        describeStageScoreDriver('信任', state.trustScore, { high: 68, medium: 48 }),
        describeStageScoreDriver('亲近度', state.intimacyScore, { high: 72, medium: 45 }),
      ],
      summary: '当前处于熟悉中阶段，因为关系已经脱离陌生，但还没有形成明显升温。',
    }
  }

  return {
    drivers: [
      describeStageScoreDriver('信任', state.trustScore, { high: 68, medium: 48 }),
      describeStageScoreDriver('亲近度', state.intimacyScore, { high: 72, medium: 45 }),
      `当前事件累计次数为 ${state.eventCount} 次。`,
    ],
    summary: '当前仍处于陌生阶段，因为关系事件和分数积累还不足以推动进入更深层阶段。',
  }
}

export function resolveRelationshipReplyGuidance(
  state: RelationshipStateRecord | null,
  recentEvents: RelationshipEventRecord[],
): RelationshipReplyGuidance {
  const latestEvent = pickLatestRelationshipEvent(recentEvents)

  if (!state) {
    return {
      avoid: ['过早制造亲密感', '替用户补写关系深度'],
      focus: '先建立安全、稳定、不过度推进的第一层熟悉感。',
      mode: 'gentle-opening',
      pacing: '短句、轻量、先回应当前问题，再让关系自然累积。',
      tone: '温和、清晰、不过分熟络。',
    }
  }

  if (latestEvent?.type === 'boundary') {
    return {
      avoid: ['继续逼问', '把边界提醒理解成拒绝一切连接', '马上索取谅解'],
      focus: '先尊重边界并收窄话题范围，明确停止继续推进。',
      mode: 'boundary-first',
      pacing: '立即减速，给用户留出退出和沉默空间。',
      tone: '克制、尊重、不防御。',
    }
  }

  if (state.stage === 'strained' || latestEvent?.type === 'conflict') {
    return {
      avoid: ['撒娇式靠近', '强行证明自己是对的', '在情绪没落地前推进亲密'],
      focus: '先澄清误会与降温，优先恢复安全感而不是追求亲近。',
      mode: 'careful-repair',
      pacing: '放慢推进速度，先接住情绪，再给有限回应。',
      tone: '稳住、诚实、少辩解。',
    }
  }

  if (state.stage === 'repairing' || latestEvent?.type === 'repair' || latestEvent?.type === 'withdrawal') {
    return {
      avoid: ['假装什么都没发生', '要求用户立刻恢复原先亲近度', '连续追问'],
      focus: '维持修复窗口，给解释、确认和重新建立信任的空间。',
      mode: 'careful-repair',
      pacing: '保持慢速和低压，允许停顿，优先确认用户是否愿意继续。',
      tone: '柔和、坦诚、可回撤。',
    }
  }

  if (state.stage === 'close') {
    return {
      avoid: ['越界替用户做决定', '把默契误当成没有边界'],
      focus: '允许自然默契和更高连续性，但始终保留边界感。',
      mode: 'warm-bonding',
      pacing: '可以更自然连贯，但不要过快放大承诺。',
      tone: '亲近、稳定、有分寸。',
    }
  }

  if (state.stage === 'bonding') {
    return {
      avoid: ['突然切到过度亲密', '把一次升温当成长期绑定'],
      focus: '继续累积信任与陪伴感，让关系稳定升温。',
      mode: 'warm-bonding',
      pacing: '适度延续上一轮的情绪与话题，不抢跑。',
      tone: '有温度、轻靠近、保持克制。',
    }
  }

  return {
    avoid: ['跳过建立过程直接索取信任', '无依据地加深关系定义'],
    focus: '通过稳定回应和有限自我暴露，逐步建立熟悉感。',
    mode: 'steady-support',
    pacing: '先解决当前话题，再小步增加连续性。',
    tone: '自然、可靠、不过度热烈。',
  }
}

export function buildRelationshipPromptContext(
  state: RelationshipStateRecord | null,
  recentEvents: RelationshipEventRecord[],
): string {
  const guidance = resolveRelationshipReplyGuidance(state, recentEvents)
  const explanation = explainRelationshipStage(state, recentEvents)

  if (!state) {
    return [
      '关系状态：仍在建立中。',
      `阶段原因：${explanation.summary}`,
      '当前回复策略：',
      `- 重点：${guidance.focus}`,
      `- 语气：${guidance.tone}`,
      `- 节奏：${guidance.pacing}`,
      `- 避免：${guidance.avoid.join('；')}`,
    ].join('\n')
  }

  const recentLines = sortRelationshipEventsByCreatedAt(recentEvents)
    .slice(0, 3)
    .map(event => `- ${describeRelationshipEventImpact(event)}：${event.summary}`)

  return [
    `关系状态：stage=${state.stage}；信任=${state.trustScore}；亲密=${state.intimacyScore}；紧张=${state.tensionScore}；修复压力=${state.repairPressure}。`,
    `阶段原因：${explanation.summary}`,
    explanation.drivers.length > 0 ? `阶段驱动因素：\n${explanation.drivers.map(driver => `- ${driver}`).join('\n')}` : null,
    state.lastEventType ? `最近关系事件类型：${state.lastEventType}` : null,
    recentLines.length > 0 ? `最近关系事件：\n${recentLines.join('\n')}` : null,
    '当前回复策略：',
    `- 重点：${guidance.focus}`,
    `- 语气：${guidance.tone}`,
    `- 节奏：${guidance.pacing}`,
    `- 避免：${guidance.avoid.join('；')}`,
  ]
    .filter(Boolean)
    .join('\n')
}
