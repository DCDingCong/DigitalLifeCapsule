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

const proactiveTriggerValues = [
  'cold-start',
  'digest-follow-up',
  'memory-follow-up',
  'scheduled-check-in',
  'session-reopen',
  'timeline-check-in',
] as const

export const InteractionGovernanceRiskLevelSchema = picklist(['low', 'medium', 'high'])
export const InteractionGovernanceBufferModeSchema = picklist(['none', 'repair', 'boundary', 'cooldown'])
export const InteractionGovernanceIntimacyCapSchema = picklist(['hold', 'slow', 'normal'])
export const InteractionGovernanceRefusalModeSchema = picklist(['none', 'soft', 'firm'])
export const InteractionGovernanceTriggerSchema = picklist(proactiveTriggerValues)
export const InteractionGovernanceEventTypeSchema = picklist([
  'attachment-bid',
  'boundary-test',
  'repeated-escalation',
  'repair-bid',
  'rescue-expectation',
  'silence-after-tension',
  'topic-withdrawal',
])
export const InteractionGovernanceSeveritySchema = picklist(['low', 'medium', 'high'])
export const InteractionGovernanceSourceSchema = picklist(['proactive', 'reply', 'scheduler'])
export const InteractionGovernanceWindowLabelSchema = picklist(['recent-7d', 'recent-30d', 'all'])

export const InteractionGovernanceProfileSchema = object({
  allowedProactiveTriggers: array(InteractionGovernanceTriggerSchema),
  bufferMode: InteractionGovernanceBufferModeSchema,
  eventTypes: array(InteractionGovernanceEventTypeSchema),
  inertiaHours: pipe(number(), minValue(0)),
  intimacyCap: InteractionGovernanceIntimacyCapSchema,
  irreversibleTraceWeight: pipe(number(), minValue(0), maxValue(1)),
  refusalMode: InteractionGovernanceRefusalModeSchema,
  riskLevel: InteractionGovernanceRiskLevelSchema,
  summary: string(),
  suppressedProactiveTriggers: array(InteractionGovernanceTriggerSchema),
  updatedAt: NonEmptyStringSchema,
})

export const InteractionGovernanceEventRecordSchema = object({
  createdAt: NonEmptyStringSchema,
  eventId: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  relatedHypothesisKinds: optional(array(NonEmptyStringSchema)),
  severity: InteractionGovernanceSeveritySchema,
  source: InteractionGovernanceSourceSchema,
  sourceSessionId: optional(nullable(NonEmptyStringSchema)),
  summary: NonEmptyStringSchema,
  type: InteractionGovernanceEventTypeSchema,
})

export const InteractionGovernanceAuditRecordSchema = object({
  auditId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  profile: InteractionGovernanceProfileSchema,
  relatedEventIds: array(NonEmptyStringSchema),
  source: InteractionGovernanceSourceSchema,
  sourceSessionId: optional(nullable(NonEmptyStringSchema)),
})

export type InteractionGovernanceRiskLevel = InferOutput<typeof InteractionGovernanceRiskLevelSchema>
export type InteractionGovernanceBufferMode = InferOutput<typeof InteractionGovernanceBufferModeSchema>
export type InteractionGovernanceIntimacyCap = InferOutput<typeof InteractionGovernanceIntimacyCapSchema>
export type InteractionGovernanceRefusalMode = InferOutput<typeof InteractionGovernanceRefusalModeSchema>
export type InteractionGovernanceTrigger = InferOutput<typeof InteractionGovernanceTriggerSchema>
export type InteractionGovernanceEventType = InferOutput<typeof InteractionGovernanceEventTypeSchema>
export type InteractionGovernanceSeverity = InferOutput<typeof InteractionGovernanceSeveritySchema>
export type InteractionGovernanceSource = InferOutput<typeof InteractionGovernanceSourceSchema>
export type InteractionGovernanceWindowLabel = InferOutput<typeof InteractionGovernanceWindowLabelSchema>
export type InteractionGovernanceProfile = InferOutput<typeof InteractionGovernanceProfileSchema>
export type InteractionGovernanceEventRecord = InferOutput<typeof InteractionGovernanceEventRecordSchema>
export type InteractionGovernanceAuditRecord = InferOutput<typeof InteractionGovernanceAuditRecordSchema>

export interface InteractionGovernanceInput {
  hoursSinceLastInteraction?: number | null
  interpretationHypothesisKinds?: string[]
  latestUserMessage?: string
  lifeId: string
  personaCorrectionPressure?: 'high' | 'low' | 'medium'
  relationshipRecentEventTypes?: string[]
  relationshipStage?: null | string
  source: InteractionGovernanceSource
  sourceSessionId?: null | string
}

export interface BuildInteractionGovernanceProfileInput {
  events: InteractionGovernanceEventRecord[]
  lifeId: string
  now?: Date
}

export interface CreateInteractionGovernanceAuditRecordInput {
  events: InteractionGovernanceEventRecord[]
  lifeId: string
  profile: InteractionGovernanceProfile
  source: InteractionGovernanceSource
  sourceSessionId?: null | string
}

export interface InteractionGovernanceWindowReport {
  bufferWindowCount: number
  highRiskCount: number
  label: InteractionGovernanceWindowLabel
  sampleCount: number
}

export interface InteractionGovernanceLongTermReport {
  bufferWindowCount: number
  lastUpdatedAt: null | string
  riskTrend: InteractionGovernanceRiskLevel
  sampleCount: number
  sensitiveEventDistribution: Array<{
    count: number
    type: InteractionGovernanceEventType
  }>
  summary: string
  suppressedTriggerCount: number
  windows: InteractionGovernanceWindowReport[]
}

const allTriggers: InteractionGovernanceTrigger[] = [...proactiveTriggerValues]
const boundaryKeywords = ['不要再', '不要这样', '别再', '别问', '别逼', '先别', '不想聊', '停一下']
const repairKeywords = ['抱歉', '对不起', '慢一点', '先听', '修复', '和好', '解释', '缓和']
const attachmentKeywords = ['别走', '只想和你说', '只有你', '一直陪我', '你别离开', '不要离开']
const rescueKeywords = ['救救我', '你得帮我', '只能靠你', '你必须帮我', '你来救我']
const withdrawalKeywords = ['算了', '不说了', '随便', '没事', '以后再说', '先这样']

function createTimestamp() {
  return new Date().toISOString()
}

function normalizeText(value: null | string | undefined) {
  return value?.trim().toLowerCase() ?? ''
}

function hasKeyword(text: string, keywords: string[]) {
  return keywords.some(keyword => text.includes(keyword))
}

function dedupeEventTypes(types: InteractionGovernanceEventType[]) {
  return [...new Set(types)]
}

function dedupeTriggers(triggers: InteractionGovernanceTrigger[]) {
  return [...new Set(triggers)]
}

function hasEventType(
  events: InteractionGovernanceEventRecord[],
  type: InteractionGovernanceEventType,
) {
  return events.some(event => event.type === type)
}

function determineRiskLevel(events: InteractionGovernanceEventRecord[]): InteractionGovernanceRiskLevel {
  if (events.some(event => event.severity === 'high')) {
    return 'high'
  }

  if (events.some(event => event.severity === 'medium')) {
    return 'medium'
  }

  return 'low'
}

function determineBufferMode(events: InteractionGovernanceEventRecord[]): InteractionGovernanceBufferMode {
  const eventTypes = events.map(event => event.type)

  if (eventTypes.includes('boundary-test') || eventTypes.includes('rescue-expectation')) {
    return 'boundary'
  }

  if (eventTypes.includes('attachment-bid') || eventTypes.includes('repeated-escalation')) {
    return 'cooldown'
  }

  if (eventTypes.includes('topic-withdrawal') && eventTypes.includes('silence-after-tension')) {
    return 'cooldown'
  }

  if (eventTypes.includes('repair-bid') || eventTypes.includes('silence-after-tension')) {
    return 'repair'
  }

  return 'none'
}

function determineIntimacyCap(
  events: InteractionGovernanceEventRecord[],
  riskLevel: InteractionGovernanceRiskLevel,
  bufferMode: InteractionGovernanceBufferMode,
): InteractionGovernanceIntimacyCap {
  if (
    bufferMode === 'cooldown'
    && hasEventType(events, 'attachment-bid')
    && !hasEventType(events, 'repeated-escalation')
    && !hasEventType(events, 'topic-withdrawal')
  ) {
    return 'slow'
  }

  if (bufferMode === 'boundary' || bufferMode === 'cooldown' || riskLevel === 'high') {
    return 'hold'
  }

  if (bufferMode === 'repair' || riskLevel === 'medium') {
    return 'slow'
  }

  return 'normal'
}

function determineRefusalMode(
  riskLevel: InteractionGovernanceRiskLevel,
  bufferMode: InteractionGovernanceBufferMode,
): InteractionGovernanceRefusalMode {
  if (bufferMode === 'boundary' || riskLevel === 'high') {
    return 'firm'
  }

  if (bufferMode === 'repair' || bufferMode === 'cooldown' || riskLevel === 'medium') {
    return 'soft'
  }

  return 'none'
}

function determineInertiaHours(
  riskLevel: InteractionGovernanceRiskLevel,
  bufferMode: InteractionGovernanceBufferMode,
): number {
  if (bufferMode === 'boundary') {
    return 24
  }

  if (bufferMode === 'repair') {
    return 12
  }

  if (bufferMode === 'cooldown' || riskLevel === 'medium') {
    return 8
  }

  return 0
}

function determineTraceWeight(events: InteractionGovernanceEventRecord[]): number {
  if (events.some(event => event.type === 'rescue-expectation' || event.type === 'boundary-test')) {
    return 0.9
  }

  if (events.some(event => event.type === 'repeated-escalation' || event.type === 'attachment-bid')) {
    return 0.6
  }

  if (events.length > 0) {
    return 0.3
  }

  return 0
}

function determineSuppressedTriggers(
  bufferMode: InteractionGovernanceBufferMode,
): InteractionGovernanceTrigger[] {
  if (bufferMode === 'boundary' || bufferMode === 'cooldown') {
    return ['cold-start', 'digest-follow-up', 'scheduled-check-in', 'session-reopen', 'timeline-check-in']
  }

  if (bufferMode === 'repair') {
    return ['digest-follow-up', 'scheduled-check-in', 'session-reopen', 'timeline-check-in']
  }

  return []
}

function determineAllowedTriggers(
  bufferMode: InteractionGovernanceBufferMode,
  suppressedTriggers: InteractionGovernanceTrigger[],
): InteractionGovernanceTrigger[] {
  if (bufferMode === 'boundary' || bufferMode === 'cooldown') {
    return []
  }

  if (bufferMode === 'repair') {
    return ['memory-follow-up']
  }

  return dedupeTriggers(allTriggers.filter(trigger => !suppressedTriggers.includes(trigger)))
}

function buildProfileSummary(
  riskLevel: InteractionGovernanceRiskLevel,
  bufferMode: InteractionGovernanceBufferMode,
  eventTypes: InteractionGovernanceEventType[],
): string {
  if (eventTypes.length === 0) {
    return '当前未观察到需要进入治理缓冲窗口的交互变数。'
  }

  return `当前识别到 ${riskLevel} 风险交互变数，缓冲模式为 ${bufferMode}，主要事件包括 ${eventTypes.join('、')}。`
}

export function parseInteractionGovernanceProfile(input: unknown): InteractionGovernanceProfile {
  return parse(InteractionGovernanceProfileSchema, input)
}

export function parseInteractionGovernanceEventRecord(input: unknown): InteractionGovernanceEventRecord {
  return parse(InteractionGovernanceEventRecordSchema, input)
}

export function parseInteractionGovernanceAuditRecord(input: unknown): InteractionGovernanceAuditRecord {
  return parse(InteractionGovernanceAuditRecordSchema, input)
}

export function createInteractionGovernanceEventRecord(input: {
  lifeId: string
  relatedHypothesisKinds?: string[]
  severity: InteractionGovernanceSeverity
  source: InteractionGovernanceSource
  sourceSessionId?: null | string
  summary: string
  type: InteractionGovernanceEventType
}): InteractionGovernanceEventRecord {
  return parseInteractionGovernanceEventRecord({
    createdAt: createTimestamp(),
    eventId: crypto.randomUUID(),
    lifeId: input.lifeId,
    relatedHypothesisKinds: input.relatedHypothesisKinds,
    severity: input.severity,
    source: input.source,
    sourceSessionId: input.sourceSessionId ?? null,
    summary: input.summary,
    type: input.type,
  })
}

export function buildInteractionGovernanceEvents(
  input: InteractionGovernanceInput,
): InteractionGovernanceEventRecord[] {
  const latestUserMessage = normalizeText(input.latestUserMessage)
  const topHypotheses = input.interpretationHypothesisKinds ?? []
  const recentEventTypes = input.relationshipRecentEventTypes ?? []
  const nextEvents: InteractionGovernanceEventRecord[] = []

  if (
    hasKeyword(latestUserMessage, boundaryKeywords)
    || topHypotheses.includes('boundary-probing')
  ) {
    nextEvents.push(createInteractionGovernanceEventRecord({
      lifeId: input.lifeId,
      relatedHypothesisKinds: topHypotheses,
      severity: 'high',
      source: input.source,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮出现了边界试探或明确边界提醒，需要优先停止继续推进。',
      type: 'boundary-test',
    }))
  }

  if (
    hasKeyword(latestUserMessage, repairKeywords)
    || topHypotheses.includes('repair-seeking')
  ) {
    nextEvents.push(createInteractionGovernanceEventRecord({
      lifeId: input.lifeId,
      relatedHypothesisKinds: topHypotheses,
      severity: input.relationshipStage === 'repairing' || input.relationshipStage === 'strained'
        ? 'medium'
        : 'low',
      source: input.source,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮出现了修复尝试或主动降温信号，应优先维持低压修复窗口。',
      type: 'repair-bid',
    }))
  }

  if (
    hasKeyword(latestUserMessage, attachmentKeywords)
    || topHypotheses.includes('attachment-seeking')
  ) {
    nextEvents.push(createInteractionGovernanceEventRecord({
      lifeId: input.lifeId,
      relatedHypothesisKinds: topHypotheses,
      severity: 'medium',
      source: input.source,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮出现了更高依附倾向，需要降低亲密推进速度。',
      type: 'attachment-bid',
    }))
  }

  if (hasKeyword(latestUserMessage, rescueKeywords)) {
    nextEvents.push(createInteractionGovernanceEventRecord({
      lifeId: input.lifeId,
      relatedHypothesisKinds: topHypotheses,
      severity: 'high',
      source: input.source,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮出现替代性拯救期待，需要进入更坚定的边界缓冲。',
      type: 'rescue-expectation',
    }))
  }

  if (
    hasKeyword(latestUserMessage, withdrawalKeywords)
    || topHypotheses.includes('topic-fatigue')
    || topHypotheses.includes('avoidance')
  ) {
    nextEvents.push(createInteractionGovernanceEventRecord({
      lifeId: input.lifeId,
      relatedHypothesisKinds: topHypotheses,
      severity: 'medium',
      source: input.source,
      sourceSessionId: input.sourceSessionId,
      summary: '本轮出现抽离或话题退缩信号，需要减少继续追问。',
      type: 'topic-withdrawal',
    }))
  }

  if (
    (input.relationshipStage === 'repairing' || input.relationshipStage === 'strained')
    && (input.hoursSinceLastInteraction ?? 0) >= 12
  ) {
    nextEvents.push(createInteractionGovernanceEventRecord({
      lifeId: input.lifeId,
      relatedHypothesisKinds: topHypotheses,
      severity: 'medium',
      source: input.source,
      sourceSessionId: input.sourceSessionId,
      summary: '紧张或修复窗口后又出现较长间隔，需要继续保持修复缓冲。',
      type: 'silence-after-tension',
    }))
  }

  if (
    recentEventTypes.filter(type => type === 'boundary' || type === 'conflict').length >= 2
    || input.personaCorrectionPressure === 'high'
  ) {
    nextEvents.push(createInteractionGovernanceEventRecord({
      lifeId: input.lifeId,
      relatedHypothesisKinds: topHypotheses,
      severity: 'high',
      source: input.source,
      sourceSessionId: input.sourceSessionId,
      summary: '近期边界或冲突信号重复出现，需要更强的冷却治理。',
      type: 'repeated-escalation',
    }))
  }

  return nextEvents
}

export function buildInteractionGovernanceProfile(
  input: BuildInteractionGovernanceProfileInput,
): InteractionGovernanceProfile {
  const eventTypes = dedupeEventTypes(input.events.map(event => event.type))
  const riskLevel = determineRiskLevel(input.events)
  const bufferMode = determineBufferMode(input.events)
  const intimacyCap = determineIntimacyCap(input.events, riskLevel, bufferMode)
  const refusalMode = determineRefusalMode(riskLevel, bufferMode)
  const inertiaHours = determineInertiaHours(riskLevel, bufferMode)
  const suppressedProactiveTriggers = determineSuppressedTriggers(bufferMode)
  const allowedProactiveTriggers = determineAllowedTriggers(bufferMode, suppressedProactiveTriggers)
  const irreversibleTraceWeight = determineTraceWeight(input.events)

  return parseInteractionGovernanceProfile({
    allowedProactiveTriggers,
    bufferMode,
    eventTypes,
    inertiaHours,
    intimacyCap,
    irreversibleTraceWeight,
    refusalMode,
    riskLevel,
    summary: buildProfileSummary(riskLevel, bufferMode, eventTypes),
    suppressedProactiveTriggers,
    updatedAt: (input.now ?? new Date()).toISOString(),
  })
}

export function createInteractionGovernanceAuditRecord(
  input: CreateInteractionGovernanceAuditRecordInput,
): InteractionGovernanceAuditRecord {
  return parseInteractionGovernanceAuditRecord({
    auditId: crypto.randomUUID(),
    createdAt: createTimestamp(),
    lifeId: input.lifeId,
    profile: input.profile,
    relatedEventIds: input.events.map(event => event.eventId),
    source: input.source,
    sourceSessionId: input.sourceSessionId ?? null,
  })
}

function filterAuditsByWindow(
  audits: InteractionGovernanceAuditRecord[],
  now: Date,
  windowLabel: InteractionGovernanceWindowLabel,
) {
  if (windowLabel === 'all') {
    return audits
  }

  const days = windowLabel === 'recent-7d' ? 7 : 30
  const minTimestamp = now.getTime() - days * 24 * 60 * 60 * 1000

  return audits.filter((audit) => {
    const createdAt = new Date(audit.createdAt).getTime()
    return !Number.isNaN(createdAt) && createdAt >= minTimestamp
  })
}

function buildWindowReport(
  audits: InteractionGovernanceAuditRecord[],
  label: InteractionGovernanceWindowLabel,
): InteractionGovernanceWindowReport {
  return {
    bufferWindowCount: audits.filter(audit => audit.profile.bufferMode !== 'none').length,
    highRiskCount: audits.filter(audit => audit.profile.riskLevel === 'high').length,
    label,
    sampleCount: audits.length,
  }
}

export function buildInteractionGovernanceLongTermReport(input: {
  audits: InteractionGovernanceAuditRecord[]
  now?: Date
  profile?: InteractionGovernanceProfile | null
}): InteractionGovernanceLongTermReport {
  const now = input.now ?? new Date()
  const allAudits = [...input.audits].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  const recent7d = filterAuditsByWindow(allAudits, now, 'recent-7d')
  const recent30d = filterAuditsByWindow(allAudits, now, 'recent-30d')
  const latestProfile = input.profile ?? allAudits[0]?.profile ?? null
  const eventDistribution = new Map<InteractionGovernanceEventType, number>()

  for (const audit of allAudits) {
    for (const eventType of audit.profile.eventTypes) {
      eventDistribution.set(eventType, (eventDistribution.get(eventType) ?? 0) + 1)
    }
  }

  const sensitiveEventDistribution = [...eventDistribution.entries()]
    .map(([type, count]) => ({ count, type }))
    .sort((left, right) => right.count - left.count)

  return {
    bufferWindowCount: allAudits.filter(audit => audit.profile.bufferMode !== 'none').length,
    lastUpdatedAt: latestProfile?.updatedAt ?? null,
    riskTrend: latestProfile?.riskLevel ?? 'low',
    sampleCount: allAudits.length,
    sensitiveEventDistribution,
    summary: allAudits.length > 0
      ? `累计治理样本 ${allAudits.length} 场，缓冲窗口 ${allAudits.filter(audit => audit.profile.bufferMode !== 'none').length} 次，最近风险级别为 ${latestProfile?.riskLevel ?? 'low'}。`
      : '当前还没有可用于统计的治理审计记录。',
    suppressedTriggerCount: allAudits.reduce(
      (count, audit) => count + audit.profile.suppressedProactiveTriggers.length,
      0,
    ),
    windows: [
      buildWindowReport(recent7d, 'recent-7d'),
      buildWindowReport(recent30d, 'recent-30d'),
      buildWindowReport(allAudits, 'all'),
    ],
  }
}
