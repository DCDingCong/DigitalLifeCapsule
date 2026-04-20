import type { InferOutput } from 'valibot'

import {
  array,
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

export const InterpretationHypothesisKindSchema = picklist([
  'attachment-seeking',
  'avoidance',
  'boundary-probing',
  'busy',
  'noise',
  'repair-seeking',
  'topic-fatigue',
])
export const InterpretationUncertaintyLevelSchema = picklist(['low', 'medium', 'high'])
export const InterpretationSourceSchema = picklist(['proactive', 'reply'])

export const InterpretationHypothesisSchema = object({
  confidence: pipe(number(), minValue(0), maxValue(1)),
  evidenceScore: pipe(number(), minValue(0), maxValue(1)),
  kind: InterpretationHypothesisKindSchema,
  lastUpdatedAt: NonEmptyStringSchema,
  prior: pipe(number(), minValue(0), maxValue(1)),
  supportingSignals: array(NonEmptyStringSchema),
})

export const UserInteractionBaselineSchema = object({
  activeHourBuckets: array(pipe(number(), integer(), minValue(0), maxValue(23))),
  averageReplyDelayHours: pipe(number(), minValue(0)),
  boundaryProbeFrequency: pipe(number(), minValue(0), maxValue(1)),
  lifeId: NonEmptyStringSchema,
  repairBidSensitivity: pipe(number(), minValue(0), maxValue(1)),
  sampleCount: pipe(number(), integer(), minValue(0)),
  unreadThenReplyRate: pipe(number(), minValue(0), maxValue(1)),
  updatedAt: NonEmptyStringSchema,
})

export const InterpretationResultSchema = object({
  actionBiases: array(NonEmptyStringSchema),
  emotionalImplications: array(NonEmptyStringSchema),
  summary: string(),
  topHypotheses: array(InterpretationHypothesisSchema),
  uncertaintyLevel: InterpretationUncertaintyLevelSchema,
  updatedAt: NonEmptyStringSchema,
})

export const InterpretationAuditRecordSchema = object({
  auditId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  result: InterpretationResultSchema,
  source: InterpretationSourceSchema,
  sourceSessionId: optional(nullable(NonEmptyStringSchema)),
})

export type InterpretationHypothesisKind = InferOutput<typeof InterpretationHypothesisKindSchema>
export type InterpretationUncertaintyLevel = InferOutput<typeof InterpretationUncertaintyLevelSchema>
export type InterpretationSource = InferOutput<typeof InterpretationSourceSchema>
export type InterpretationHypothesis = InferOutput<typeof InterpretationHypothesisSchema>
export type UserInteractionBaseline = InferOutput<typeof UserInteractionBaselineSchema>
export type InterpretationResult = InferOutput<typeof InterpretationResultSchema>
export type InterpretationAuditRecord = InferOutput<typeof InterpretationAuditRecordSchema>

export interface BuildInterpretationResultInput {
  baseline?: UserInteractionBaseline | null
  latestText: string
  lifeId: string
  proactiveTrigger?: null | string
  recentRelationshipEventTypes?: string[]
  relationshipStage?: null | string
}

export interface UpdateUserInteractionBaselineInput {
  activeHour?: number
  boundaryProbe?: boolean
  now?: Date
  repairBid?: boolean
  replyDelayHours?: null | number
  unreadThenReply?: boolean
}

export interface ApplyInterpretationCounterEvidenceInput {
  contradictorySignals: string[]
  result: InterpretationResult
}

const attachmentKeywords = ['别走', '只有你', '一直陪我', '你别离开', '只想和你说']
const avoidanceKeywords = ['算了', '以后再说', '先这样', '不说了', '没事']
const boundaryKeywords = ['不要再', '别再', '别问', '别逼', '先别', '不想聊']
const busyKeywords = ['在忙', '晚点', '等会', '之后再回', '先去处理', '忙完', '开会', '赶项目', '赶工', '先处理工作']
const repairKeywords = ['对不起', '抱歉', '慢一点', '和好', '解释', '修复']
const topicFatigueKeywords = ['聊不动', '有点累', '先停一下', '这个话题先不聊']

function createTimestamp() {
  return new Date().toISOString()
}

function normalizeText(value: string) {
  return value.trim().toLowerCase()
}

function hasKeyword(text: string, keywords: string[]) {
  return keywords.some(keyword => text.includes(keyword))
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, Number(value.toFixed(3))))
}

function createHypothesis(
  kind: InterpretationHypothesisKind,
  prior: number,
  evidenceScore: number,
  supportingSignals: string[],
): InterpretationHypothesis {
  return parse(InterpretationHypothesisSchema, {
    confidence: clamp01((prior + evidenceScore) / 2),
    evidenceScore: clamp01(evidenceScore),
    kind,
    lastUpdatedAt: createTimestamp(),
    prior: clamp01(prior),
    supportingSignals,
  })
}

function deriveActionBiases(topKinds: InterpretationHypothesisKind[]): string[] {
  const nextBiases = new Set<string>()

  if (topKinds.includes('repair-seeking')) {
    nextBiases.add('offer-repair')
    nextBiases.add('avoid-escalation')
  }

  if (topKinds.includes('boundary-probing')) {
    nextBiases.add('hold-boundary')
    nextBiases.add('avoid-escalation')
  }

  if (topKinds.includes('busy') || topKinds.includes('avoidance') || topKinds.includes('topic-fatigue')) {
    nextBiases.add('wait-softly')
  }

  if (topKinds.includes('attachment-seeking')) {
    nextBiases.add('slow-intimacy')
  }

  if (topKinds.length === 0 || topKinds.includes('noise')) {
    nextBiases.add('observe-first')
  }

  return [...nextBiases]
}

function deriveEmotionalImplications(topKinds: InterpretationHypothesisKind[]): string[] {
  const nextImplications = new Set<string>()

  if (topKinds.includes('repair-seeking')) {
    nextImplications.add('关系修复意愿上升')
  }

  if (topKinds.includes('boundary-probing')) {
    nextImplications.add('边界压力升高')
  }

  if (topKinds.includes('attachment-seeking')) {
    nextImplications.add('依附期待升高')
  }

  if (topKinds.includes('busy')) {
    nextImplications.add('外部占用较高')
  }

  if (topKinds.includes('avoidance') || topKinds.includes('topic-fatigue')) {
    nextImplications.add('继续推进风险升高')
  }

  if (topKinds.length === 0 || topKinds.includes('noise')) {
    nextImplications.add('当前线索仍偏弱')
  }

  return [...nextImplications]
}

function deriveSummary(topKinds: InterpretationHypothesisKind[], uncertaintyLevel: InterpretationUncertaintyLevel): string {
  if (topKinds.length === 0) {
    return '当前缺少足够线索，建议先以观察为主。'
  }

  return `当前主要解释为 ${topKinds.join('、')}，不确定性为 ${uncertaintyLevel}。`
}

export function parseInterpretationResult(input: unknown): InterpretationResult {
  return parse(InterpretationResultSchema, input)
}

export function parseInterpretationAuditRecord(input: unknown): InterpretationAuditRecord {
  return parse(InterpretationAuditRecordSchema, input)
}

export function parseUserInteractionBaseline(input: unknown): UserInteractionBaseline {
  return parse(UserInteractionBaselineSchema, input)
}

export function createDefaultUserInteractionBaseline(lifeId: string): UserInteractionBaseline {
  return parseUserInteractionBaseline({
    activeHourBuckets: [],
    averageReplyDelayHours: 0,
    boundaryProbeFrequency: 0,
    lifeId,
    repairBidSensitivity: 0,
    sampleCount: 0,
    unreadThenReplyRate: 0,
    updatedAt: createTimestamp(),
  })
}

export function buildInterpretationResult(input: BuildInterpretationResultInput): InterpretationResult {
  const text = normalizeText(input.latestText)
  const baseline = input.baseline ?? createDefaultUserInteractionBaseline(input.lifeId)
  const hypotheses: InterpretationHypothesis[] = []
  const hasRepairKeyword = hasKeyword(text, repairKeywords)
  const hasBoundaryKeyword = hasKeyword(text, boundaryKeywords)
  const hasBusyKeyword = hasKeyword(text, busyKeywords)
  const hasAvoidanceKeyword = hasKeyword(text, avoidanceKeywords)
  const hasWithdrawalSignal = input.recentRelationshipEventTypes?.includes('withdrawal') ?? false
  const busyDominantContext = hasBusyKeyword && !hasRepairKeyword && !hasBoundaryKeyword
  const busyPrior = 0.25
    + Math.min(0.15, baseline.averageReplyDelayHours / 24)
    + Math.min(0.08, baseline.unreadThenReplyRate * 0.12)

  if (hasRepairKeyword || input.relationshipStage === 'repairing') {
    const repairPrior = hasBusyKeyword && !hasRepairKeyword
      ? 0.28 + baseline.repairBidSensitivity * 0.12
      : 0.45 + baseline.repairBidSensitivity * 0.2
    const repairEvidenceScore = hasBusyKeyword && !hasRepairKeyword
      ? 0.58
      : 0.92
    hypotheses.push(
      createHypothesis(
        'repair-seeking',
        repairPrior,
        repairEvidenceScore,
        [hasBusyKeyword && !hasRepairKeyword ? 'repair-window-with-busy-delay' : 'repair-keyword-or-window'],
      ),
    )
  }

  if (hasBoundaryKeyword) {
    hypotheses.push(
      createHypothesis(
        'boundary-probing',
        0.35 + baseline.boundaryProbeFrequency * 0.15 + (hasBusyKeyword ? 0.03 : 0),
        hasBusyKeyword ? 0.94 : 0.9,
        [hasBusyKeyword ? 'boundary-keyword-with-busy-context' : 'boundary-keyword'],
      ),
    )
  }

  if (hasKeyword(text, attachmentKeywords)) {
    hypotheses.push(createHypothesis('attachment-seeking', 0.3, 0.84, ['attachment-keyword']))
  }

  if (hasBusyKeyword) {
    hypotheses.push(
      createHypothesis(
        'busy',
        busyPrior,
        busyDominantContext ? 0.84 : 0.78,
        [busyDominantContext ? 'busy-keyword-dominant-context' : 'busy-keyword'],
      ),
    )
  }

  if (hasKeyword(text, topicFatigueKeywords)) {
    hypotheses.push(createHypothesis('topic-fatigue', 0.25, 0.74, ['topic-fatigue-keyword']))
  }

  if (hasAvoidanceKeyword || hasWithdrawalSignal) {
    hypotheses.push(
      createHypothesis(
        'avoidance',
        hasBusyKeyword && !hasBoundaryKeyword && !hasWithdrawalSignal ? 0.18 : 0.25,
        hasBusyKeyword && !hasBoundaryKeyword && !hasWithdrawalSignal ? 0.56 : 0.71,
        [hasWithdrawalSignal ? 'avoidance-event' : 'avoidance-keyword-or-event'],
      ),
    )
  }

  if (hypotheses.length === 0) {
    hypotheses.push(createHypothesis('noise', 0.4, 0.32, ['low-signal']))
    hypotheses.push(createHypothesis('busy', 0.2, 0.2, ['default-busy-fallback']))
  }

  const topHypotheses = [...hypotheses]
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, 3)
  const topKinds = topHypotheses.map(hypothesis => hypothesis.kind)
  const highestConfidence = topHypotheses[0]?.confidence ?? 0
  const uncertaintyLevel: InterpretationUncertaintyLevel = highestConfidence >= 0.75
    ? 'low'
    : highestConfidence >= 0.5
      ? 'medium'
      : 'high'

  return parseInterpretationResult({
    actionBiases: deriveActionBiases(topKinds),
    emotionalImplications: deriveEmotionalImplications(topKinds),
    summary: deriveSummary(topKinds, uncertaintyLevel),
    topHypotheses,
    uncertaintyLevel,
    updatedAt: createTimestamp(),
  })
}

export function createInterpretationAuditRecord(input: {
  lifeId: string
  result: InterpretationResult
  source: InterpretationSource
  sourceSessionId?: null | string
}): InterpretationAuditRecord {
  return parseInterpretationAuditRecord({
    auditId: crypto.randomUUID(),
    createdAt: createTimestamp(),
    lifeId: input.lifeId,
    result: input.result,
    source: input.source,
    sourceSessionId: input.sourceSessionId ?? null,
  })
}

export function updateUserInteractionBaseline(
  baseline: UserInteractionBaseline,
  input: UpdateUserInteractionBaselineInput,
): UserInteractionBaseline {
  const nextSampleCount = baseline.sampleCount + 1
  const activeHourBuckets = input.activeHour === undefined
    ? baseline.activeHourBuckets
    : [...new Set([...baseline.activeHourBuckets, input.activeHour])]

  const nextAverageReplyDelayHours = input.replyDelayHours == null
    ? baseline.averageReplyDelayHours
    : ((baseline.averageReplyDelayHours * baseline.sampleCount) + input.replyDelayHours) / nextSampleCount
  const nextUnreadThenReplyRate = input.unreadThenReply === undefined
    ? baseline.unreadThenReplyRate
    : ((baseline.unreadThenReplyRate * baseline.sampleCount) + (input.unreadThenReply ? 1 : 0)) / nextSampleCount
  const nextRepairBidSensitivity = input.repairBid === undefined
    ? baseline.repairBidSensitivity
    : ((baseline.repairBidSensitivity * baseline.sampleCount) + (input.repairBid ? 1 : 0)) / nextSampleCount
  const nextBoundaryProbeFrequency = input.boundaryProbe === undefined
    ? baseline.boundaryProbeFrequency
    : ((baseline.boundaryProbeFrequency * baseline.sampleCount) + (input.boundaryProbe ? 1 : 0)) / nextSampleCount

  return parseUserInteractionBaseline({
    activeHourBuckets,
    averageReplyDelayHours: Math.max(0, Number(nextAverageReplyDelayHours.toFixed(3))),
    boundaryProbeFrequency: clamp01(nextBoundaryProbeFrequency),
    lifeId: baseline.lifeId,
    repairBidSensitivity: clamp01(nextRepairBidSensitivity),
    sampleCount: nextSampleCount,
    unreadThenReplyRate: clamp01(nextUnreadThenReplyRate),
    updatedAt: (input.now ?? new Date()).toISOString(),
  })
}

export function applyInterpretationDecay(
  result: InterpretationResult,
  hoursElapsed: number,
): InterpretationResult {
  const decayFactor = Math.max(0.45, 1 - Math.max(0, hoursElapsed) / 48)
  const topHypotheses = result.topHypotheses.map(hypothesis => ({
    ...hypothesis,
    confidence: clamp01(hypothesis.confidence * decayFactor),
    evidenceScore: clamp01(hypothesis.evidenceScore * decayFactor),
    lastUpdatedAt: createTimestamp(),
  }))
  const highestConfidence = topHypotheses[0]?.confidence ?? 0
  const uncertaintyLevel: InterpretationUncertaintyLevel = highestConfidence >= 0.75
    ? 'low'
    : highestConfidence >= 0.5
      ? 'medium'
      : 'high'

  return parseInterpretationResult({
    ...result,
    summary: deriveSummary(topHypotheses.map(hypothesis => hypothesis.kind), uncertaintyLevel),
    topHypotheses,
    uncertaintyLevel,
    updatedAt: createTimestamp(),
  })
}

export function applyInterpretationCounterEvidence(
  input: ApplyInterpretationCounterEvidenceInput,
): InterpretationResult {
  const weakenedKinds = new Set<InterpretationHypothesisKind>()

  for (const signal of input.contradictorySignals) {
    if (signal === 'user-replied-warmly-after-delay') {
      weakenedKinds.add('avoidance')
      weakenedKinds.add('topic-fatigue')
    }

    if (signal === 'explicit-repair') {
      weakenedKinds.add('boundary-probing')
      weakenedKinds.add('avoidance')
    }

    if (signal === 'explicit-boundary') {
      weakenedKinds.add('repair-seeking')
      weakenedKinds.add('attachment-seeking')
    }
  }

  const topHypotheses = input.result.topHypotheses.map((hypothesis) => {
    if (!weakenedKinds.has(hypothesis.kind)) {
      return hypothesis
    }

    return {
      ...hypothesis,
      confidence: clamp01(hypothesis.confidence * 0.65),
      evidenceScore: clamp01(hypothesis.evidenceScore * 0.7),
      lastUpdatedAt: createTimestamp(),
      supportingSignals: [...hypothesis.supportingSignals, 'counter-evidence'],
    }
  }).sort((left, right) => right.confidence - left.confidence)

  const highestConfidence = topHypotheses[0]?.confidence ?? 0
  const uncertaintyLevel: InterpretationUncertaintyLevel = highestConfidence >= 0.75
    ? 'low'
    : highestConfidence >= 0.5
      ? 'medium'
      : 'high'

  return parseInterpretationResult({
    ...input.result,
    summary: deriveSummary(topHypotheses.map(hypothesis => hypothesis.kind), uncertaintyLevel),
    topHypotheses,
    uncertaintyLevel,
    updatedAt: createTimestamp(),
  })
}
