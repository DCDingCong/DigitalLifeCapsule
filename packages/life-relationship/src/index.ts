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
  lifeId: string
  sourceSessionId?: string | null
  userMessage: string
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

  if (!combinedText) {
    return null
  }

  const conflictMatches = countMatchedKeywords(combinedText, conflictKeywords)
  const repairMatches = countMatchedKeywords(combinedText, repairKeywords)
  const warmMatches = countMatchedKeywords(combinedText, warmKeywords)
  const trustMatches = countMatchedKeywords(combinedText, trustKeywords)
  const boundaryMatches = countMatchedKeywords(userText, boundaryKeywords)
  const withdrawalMatches = countMatchedKeywords(userText, withdrawalKeywords)

  if (boundaryMatches > 0) {
    return {
      detail: `用户在本轮里更强调距离或拒绝继续推进话题：${input.userMessage.trim()}`,
      importanceScore: 3,
      intimacyDelta: -4,
      keywords: ['边界', '拒绝', '暂停'],
      lifeId: input.lifeId,
      repairDelta: 8,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮出现了明显的边界提醒，需要先放慢靠近速度。',
      tensionDelta: 9,
      trustDelta: -2,
      type: 'boundary',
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

  if (repairMatches > 0) {
    return {
      detail: `本轮对话出现修复、解释或道歉信号：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim(),
      importanceScore: 4,
      intimacyDelta: 5,
      keywords: ['修复', '和好', '解释'],
      lifeId: input.lifeId,
      repairDelta: -18,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮对话在尝试修复关系里的误会与紧张。',
      tensionDelta: -12,
      trustDelta: 8,
      type: 'repair',
    }
  }

  if (withdrawalMatches > 0) {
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
      intimacyDelta: 6,
      keywords: ['坦白', '信任', '暴露'],
      lifeId: input.lifeId,
      repairDelta: -4,
      sourceSessionId: input.sourceSessionId,
      summary: '用户在本轮里表达了更深层的信任与自我暴露。',
      tensionDelta: -2,
      trustDelta: 10,
      type: 'trust',
    }
  }

  if (warmMatches >= 2) {
    return {
      detail: `本轮对话出现了更亲近、更柔和的互动信号：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim(),
      importanceScore: 3,
      intimacyDelta: 9,
      keywords: ['亲近', '温暖', '回应'],
      lifeId: input.lifeId,
      repairDelta: -4,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮对话让关系进一步变得更亲近、更自然。',
      tensionDelta: -3,
      trustDelta: 6,
      type: 'bonding',
    }
  }

  if (warmMatches > 0 || assistantText.includes('陪') || assistantText.includes('在这') || assistantText.includes('我会')) {
    return {
      detail: `本轮对话整体偏向支持与温和陪伴：${input.userMessage.trim()} / ${input.assistantReply.trim()}`.trim(),
      importanceScore: 2,
      intimacyDelta: 4,
      keywords: ['支持', '陪伴', '温和'],
      lifeId: input.lifeId,
      repairDelta: -2,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮对话强化了稳定陪伴和温和回应的关系感。',
      tensionDelta: -1,
      trustDelta: 4,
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

export function sortRelationshipEventsByCreatedAt(records: RelationshipEventRecord[]): RelationshipEventRecord[] {
  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

export function buildRelationshipPromptContext(
  state: RelationshipStateRecord | null,
  recentEvents: RelationshipEventRecord[],
): string {
  if (!state) {
    return '关系状态：仍在建立中。'
  }

  const recentLines = sortRelationshipEventsByCreatedAt(recentEvents)
    .slice(0, 3)
    .map(event => `- ${event.summary}`)

  return [
    `关系状态：stage=${state.stage}；信任=${state.trustScore}；亲密=${state.intimacyScore}；紧张=${state.tensionScore}；修复压力=${state.repairPressure}。`,
    state.lastEventType ? `最近关系事件类型：${state.lastEventType}` : null,
    recentLines.length > 0 ? `最近关系事件：\n${recentLines.join('\n')}` : null,
    state.stage === 'strained' ? '当前关系提示：避免过度推进，优先澄清与降温。' : null,
    state.stage === 'repairing' ? '当前关系提示：优先修复误会，给解释和缓和空间。' : null,
    state.stage === 'close' ? '当前关系提示：允许更自然、更默契，但不要越过边界。' : null,
  ]
    .filter(Boolean)
    .join('\n')
}
