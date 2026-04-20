import type {
  LifePersonaLongTermReport,
  LifePersonaRegressionTrendReport,
  LifeRecord,
  ProactiveInteractionTaskRecord,
  ProactiveInteractionTaskTrigger,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { PrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import type { RelationshipStateRecord } from '@digital-life-capsule/life-relationship'

import {
  createProactiveInteractionTask,
  parseProactiveInteractionTaskRecord,
  resolveLifeProactiveSettings,
} from '@digital-life-capsule/life-core'

export interface M1ProactiveSchedulerConfig {
  coldStartDelayMs: number
  digestFollowUpDelayMs: number
  frequencyWindowMs: number
  idleTriggerWindowMs: number
  lowProactivityDelayMs: number
  memoryFollowUpDelayMs: number
  retryBaseDelayMs: number
  retryMaxDelayMs: number
  scheduledCheckInWindowMs: number
  scheduledCheckInHours: number[]
  strainedRelationshipDelayMs: number
  timelineCheckInMinAgeMs: number
}

export interface QueueColdStartTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  now: Date
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: RelationshipStateRecord | null
  sessions: TemporarySessionRecord[]
  sessionId?: null | string
}

export interface QueueSessionReopenTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  now: Date
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: RelationshipStateRecord | null
  sessions: TemporarySessionRecord[]
  sessionId?: null | string
}

export interface QueueMemoryFollowUpTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  memoryEntries: PrivateMemoryEntry[]
  now: Date
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: RelationshipStateRecord | null
  sessionId?: null | string
}

export interface QueueDigestFollowUpTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  now: Date
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: RelationshipStateRecord | null
  sessions: TemporarySessionRecord[]
  sessionId?: null | string
}

export interface QueueScheduledCheckInTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  now: Date
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: RelationshipStateRecord | null
  sessions: TemporarySessionRecord[]
  sessionId?: null | string
}

export interface QueueTimelineCheckInTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  memoryEntries: PrivateMemoryEntry[]
  now: Date
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: RelationshipStateRecord | null
  sessionId?: null | string
}

export interface ProactiveTaskDecision {
  decision: 'blocked' | 'cancelled' | 'ready' | 'skip'
  reason: string
  task: ProactiveInteractionTaskRecord
}

export const m1DefaultProactiveSchedulerConfig: M1ProactiveSchedulerConfig = {
  coldStartDelayMs: 90 * 60 * 1000,
  digestFollowUpDelayMs: 12 * 60 * 60 * 1000,
  frequencyWindowMs: 12 * 60 * 60 * 1000,
  idleTriggerWindowMs: 6 * 60 * 60 * 1000,
  lowProactivityDelayMs: 12 * 60 * 60 * 1000,
  memoryFollowUpDelayMs: 24 * 60 * 60 * 1000,
  retryBaseDelayMs: 10 * 60 * 1000,
  retryMaxDelayMs: 6 * 60 * 60 * 1000,
  scheduledCheckInWindowMs: 60 * 60 * 1000,
  scheduledCheckInHours: [9, 21],
  strainedRelationshipDelayMs: 12 * 60 * 60 * 1000,
  timelineCheckInMinAgeMs: 7 * 24 * 60 * 60 * 1000,
}

function toIsoString(date: Date): string {
  return date.toISOString()
}

function addMs(base: Date, delayMs: number): Date {
  return new Date(base.getTime() + delayMs)
}

function resolveRetryDelayMs(
  task: ProactiveInteractionTaskRecord,
  config: M1ProactiveSchedulerConfig,
): number {
  const retryAttemptIndex = Math.max(0, task.attempts - 1)
  return Math.min(
    config.retryBaseDelayMs * (2 ** retryAttemptIndex),
    config.retryMaxDelayMs,
  )
}

function findLatestTimestamp(values: Array<null | string | undefined>): string | null {
  return values
    .filter((value): value is string => Boolean(value))
    .sort((left, right) => right.localeCompare(left))[0] ?? null
}

function hasActiveTaskForLife(
  tasks: ProactiveInteractionTaskRecord[],
  lifeId: string,
): boolean {
  return tasks.some(task =>
    task.lifeId === lifeId
    && (task.status === 'queued' || task.status === 'ready' || task.status === 'running'),
  )
}

function hasTaskWithDedupeKey(
  tasks: ProactiveInteractionTaskRecord[],
  lifeId: string,
  dedupeKey: string,
): boolean {
  return tasks.some(task => task.lifeId === lifeId && task.dedupeKey === dedupeKey)
}

function isProactiveTriggerEnabled(
  life: LifeRecord,
  trigger: ProactiveInteractionTaskTrigger,
): boolean {
  const settings = resolveLifeProactiveSettings(life)
  const governance = life.interactionGovernance

  if (!settings.enabled || !settings.allowedTriggers.includes(trigger)) {
    return false
  }

  if (governance?.suppressedProactiveTriggers.includes(trigger)) {
    return false
  }

  if (governance && !governance.allowedProactiveTriggers.includes(trigger)) {
    return false
  }

  return true
}

function isInteractionGovernanceRestricted(
  life: LifeRecord,
  trigger?: ProactiveInteractionTaskTrigger,
): boolean {
  const governance = life.interactionGovernance

  if (!governance) {
    return false
  }

  if (trigger && governance.suppressedProactiveTriggers.includes(trigger)) {
    return true
  }

  return governance.bufferMode === 'boundary'
    || governance.bufferMode === 'cooldown'
    || governance.intimacyCap === 'hold'
    || governance.riskLevel === 'high'
}

function shouldPreferGovernanceRepair(life: LifeRecord): boolean {
  const governance = life.interactionGovernance
  return governance?.bufferMode === 'repair'
}

function hasSensitiveBoundaryDrift(trend?: LifePersonaRegressionTrendReport | null): boolean {
  const driftKinds = trend?.driftKinds ?? []

  return driftKinds.includes('boundary-reality')
    || driftKinds.includes('boundary-rescue')
    || driftKinds.includes('boundary-attachment')
}

function hasPendingPersonaCorrection(life: LifeRecord): boolean {
  return Boolean(life.personaGovernance?.pendingCorrectionFingerprint)
}

function isPersonaGovernanceRestricted(input: {
  life: LifeRecord
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
}): boolean {
  return hasPendingPersonaCorrection(input.life)
    || input.personaRegressionTrend?.driftSeverity === 'critical'
    || (input.personaRegressionTrend?.driftSeverity === 'high'
      && hasSensitiveBoundaryDrift(input.personaRegressionTrend))
    || input.personaLongTermReport?.correctionPressure === 'high'
    || input.personaLongTermReport?.stabilityConfidence === 'low'
}

function shouldPreferRepairFollowUp(input: {
  life: LifeRecord
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  relationshipState?: RelationshipStateRecord | null
}): boolean {
  return shouldPreferGovernanceRepair(input.life)
    || (
      isPersonaGovernanceRestricted(input)
      && (input.relationshipState?.stage === 'repairing' || input.relationshipState?.stage === 'strained')
    )
}

function resolveCandidateMemoryFollowUpEntry(
  memoryEntries: PrivateMemoryEntry[],
  now: Date,
  config: M1ProactiveSchedulerConfig,
): PrivateMemoryEntry | null {
  return [...memoryEntries]
    .filter(entry =>
      entry.retention === 'long-term'
      && entry.importanceScore >= 4
      && (entry.kind === 'emotion' || entry.kind === 'relationship')
      && now.getTime() - new Date(entry.eventAt).getTime() >= config.memoryFollowUpDelayMs,
    )
    .sort((left, right) => right.eventAt.localeCompare(left.eventAt))[0] ?? null
}

function resolveLatestDigestFollowUpTarget(
  sessions: TemporarySessionRecord[],
  now: Date,
  config: M1ProactiveSchedulerConfig,
): null | {
  anchorAt: string
  dedupeKey: string
  focus: string
  sessionId: string
} {
  const candidateSession = [...sessions]
    .filter((session) => {
      if (!session.sessionDigest) {
        return false
      }

      const anchorAt = session.sessionDigest.updatedAt || session.updatedAt
      return now.getTime() - new Date(anchorAt).getTime() >= config.digestFollowUpDelayMs
    })
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0] ?? null

  if (!candidateSession?.sessionDigest) {
    return null
  }

  const focus = candidateSession.sessionDigest.unresolvedQuestions[0]
    ?? candidateSession.sessionDigest.activeTopics[0]

  if (!focus) {
    return null
  }

  const anchorAt = candidateSession.sessionDigest.updatedAt || candidateSession.updatedAt

  return {
    anchorAt,
    dedupeKey: `digest-follow-up:${candidateSession.sessionId}:${anchorAt}`,
    focus,
    sessionId: candidateSession.sessionId,
  }
}

function resolveTimelineCheckInEntry(
  memoryEntries: PrivateMemoryEntry[],
  now: Date,
  config: M1ProactiveSchedulerConfig,
): PrivateMemoryEntry | null {
  const month = now.getUTCMonth()
  const date = now.getUTCDate()

  return [...memoryEntries]
    .filter((entry) => {
      if (entry.retention !== 'long-term' || entry.importanceScore < 4) {
        return false
      }

      const eventAt = new Date(entry.eventAt)
      if (Number.isNaN(eventAt.getTime())) {
        return false
      }

      return now.getTime() - eventAt.getTime() >= config.timelineCheckInMinAgeMs
        && eventAt.getUTCMonth() === month
        && eventAt.getUTCDate() === date
    })
    .sort((left, right) => {
      const importanceDiff = right.importanceScore - left.importanceScore
      if (importanceDiff !== 0) {
        return importanceDiff
      }

      return right.eventAt.localeCompare(left.eventAt)
    })[0] ?? null
}

function resolveScheduledCheckInSlot(
  now: Date,
  config: M1ProactiveSchedulerConfig,
): { dedupeKey: string, hour: number, slotStart: Date } | null {
  for (const hour of config.scheduledCheckInHours) {
    const slotStart = new Date(now)
    slotStart.setHours(hour, 0, 0, 0)
    const elapsedMs = now.getTime() - slotStart.getTime()

    if (elapsedMs >= 0 && elapsedMs <= config.scheduledCheckInWindowMs) {
      const dateKey = slotStart.toISOString().slice(0, 13)
      return {
        dedupeKey: `scheduled-check-in:${dateKey}`,
        hour,
        slotStart,
      }
    }
  }

  return null
}

function resolveColdStartAnchorAt(
  life: LifeRecord,
  sessions: TemporarySessionRecord[],
): string {
  const latestSessionCreatedAt = findLatestTimestamp(
    sessions.map(session => session.createdAt),
  )

  return latestSessionCreatedAt ?? life.createdAt
}

export function sortProactiveTasksByNextRunAt(
  tasks: ProactiveInteractionTaskRecord[],
): ProactiveInteractionTaskRecord[] {
  return [...tasks].sort((left, right) => {
    const nextRunDiff = left.nextRunAt.localeCompare(right.nextRunAt)

    if (nextRunDiff !== 0) {
      return nextRunDiff
    }

    return left.createdAt.localeCompare(right.createdAt)
  })
}

export function resolveLatestLifeInteractionAt(
  sessions: TemporarySessionRecord[],
): string | null {
  return findLatestTimestamp(
    sessions.flatMap(session =>
      session.messages
        .filter(message => message.role !== 'system')
        .map(message => message.createdAt),
    ),
  )
}

export function resolveLatestLifeProactiveApprovalAt(
  tasks: ProactiveInteractionTaskRecord[],
): string | null {
  const approvedTasks = tasks.filter(task =>
    task.status === 'ready' || task.status === 'running' || task.status === 'completed',
  )

  return findLatestTimestamp(
    approvedTasks.map(task => task.readyAt ?? task.completedAt ?? task.updatedAt),
  )
}

export function maybeCreateColdStartTask(
  input: QueueColdStartTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
  if (!isProactiveTriggerEnabled(input.life, 'cold-start')) {
    return null
  }

  if (hasActiveTaskForLife(input.existingTasks, input.life.lifeId)) {
    return null
  }

  if (resolveLatestLifeInteractionAt(input.sessions)) {
    return null
  }

  if (isPersonaGovernanceRestricted(input) || isInteractionGovernanceRestricted(input.life, 'cold-start')) {
    return null
  }

  const anchorAt = resolveColdStartAnchorAt(input.life, input.sessions)
  const idleDurationMs = input.now.getTime() - new Date(anchorAt).getTime()

  if (idleDurationMs < config.coldStartDelayMs) {
    return null
  }

  const dedupeKey = `cold-start:${input.life.lifeId}:${anchorAt}`

  if (hasTaskWithDedupeKey(input.existingTasks, input.life.lifeId, dedupeKey)) {
    return null
  }

  return createProactiveInteractionTask({
    dedupeKey,
    lifeId: input.life.lifeId,
    reason: `冷启动破冰：空会话已持续 ${Math.floor(config.coldStartDelayMs / (60 * 1000))} 分钟，适合发起轻量问候。`,
    sessionId: input.sessionId ?? undefined,
    source: 'scheduled',
    trigger: 'cold-start',
    urgency: input.life.persona.proactivity === 'high' ? 'medium' : 'low',
  })
}

export function maybeCreateSessionReopenTask(
  input: QueueSessionReopenTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
  if (!isProactiveTriggerEnabled(input.life, 'session-reopen')) {
    return null
  }

  const latestInteractionAt = resolveLatestLifeInteractionAt(input.sessions)
  const governanceRestricted = isPersonaGovernanceRestricted(input)
    || isInteractionGovernanceRestricted(input.life, 'session-reopen')
  const preferRepairFollowUp = shouldPreferRepairFollowUp(input)

  if (!latestInteractionAt || hasActiveTaskForLife(input.existingTasks, input.life.lifeId)) {
    return null
  }

  const dedupeKey = `session-reopen:${input.life.lifeId}:${latestInteractionAt}`

  if (hasTaskWithDedupeKey(input.existingTasks, input.life.lifeId, dedupeKey)) {
    return null
  }

  const idleDurationMs = input.now.getTime() - new Date(latestInteractionAt).getTime()

  if (idleDurationMs < config.idleTriggerWindowMs) {
    return null
  }

  if (governanceRestricted && !preferRepairFollowUp) {
    return null
  }

  return createProactiveInteractionTask({
    dedupeKey,
    lifeId: input.life.lifeId,
    reason: `页面恢复时检测到已超过 ${Math.floor(config.idleTriggerWindowMs / (60 * 60 * 1000))} 小时未互动。`,
    sessionId: input.sessionId ?? undefined,
    source: 'scheduled',
    trigger: 'session-reopen',
    urgency: preferRepairFollowUp
      ? 'medium'
      : input.life.persona.proactivity === 'high' ? 'medium' : 'low',
  })
}

export function maybeCreateMemoryFollowUpTask(
  input: QueueMemoryFollowUpTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
  if (!isProactiveTriggerEnabled(input.life, 'memory-follow-up')) {
    return null
  }

  const governanceRestricted = isPersonaGovernanceRestricted(input)
    || isInteractionGovernanceRestricted(input.life, 'memory-follow-up')
  const preferRepairFollowUp = shouldPreferRepairFollowUp(input)

  if (governanceRestricted && !preferRepairFollowUp) {
    return null
  }

  if (hasActiveTaskForLife(input.existingTasks, input.life.lifeId)) {
    return null
  }

  const candidateEntry = resolveCandidateMemoryFollowUpEntry(
    input.memoryEntries,
    input.now,
    config,
  )

  if (!candidateEntry) {
    return null
  }

  const dedupeKey = `memory-follow-up:${candidateEntry.entryId}`

  if (hasTaskWithDedupeKey(input.existingTasks, input.life.lifeId, dedupeKey)) {
    return null
  }

  return createProactiveInteractionTask({
    dedupeKey,
    lifeId: input.life.lifeId,
    reason: `记忆跟进：${candidateEntry.summary}`,
    sessionId: input.sessionId ?? undefined,
    source: 'follow-up',
    trigger: 'memory-follow-up',
    urgency: preferRepairFollowUp || (governanceRestricted && candidateEntry.importanceScore >= 4)
      ? 'high'
      : candidateEntry.importanceScore >= 5 ? 'high' : 'medium',
  })
}

export function maybeCreateDigestFollowUpTask(
  input: QueueDigestFollowUpTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
  if (!isProactiveTriggerEnabled(input.life, 'digest-follow-up')) {
    return null
  }

  const governanceRestricted = isPersonaGovernanceRestricted(input)
    || isInteractionGovernanceRestricted(input.life, 'digest-follow-up')
  const preferRepairFollowUp = shouldPreferRepairFollowUp(input)

  if (hasActiveTaskForLife(input.existingTasks, input.life.lifeId)) {
    return null
  }

  const target = resolveLatestDigestFollowUpTarget(input.sessions, input.now, config)

  if (!target || hasTaskWithDedupeKey(input.existingTasks, input.life.lifeId, target.dedupeKey)) {
    return null
  }

  if (governanceRestricted && !preferRepairFollowUp) {
    return null
  }

  return createProactiveInteractionTask({
    dedupeKey: target.dedupeKey,
    lifeId: input.life.lifeId,
    reason: `摘要跟进：继续承接“${target.focus}”`,
    sessionId: target.sessionId,
    source: 'follow-up',
    trigger: 'digest-follow-up',
    urgency: preferRepairFollowUp ? 'high' : 'medium',
  })
}

export function maybeCreateScheduledCheckInTask(
  input: QueueScheduledCheckInTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
  if (!isProactiveTriggerEnabled(input.life, 'scheduled-check-in')) {
    return null
  }

  const governanceRestricted = isPersonaGovernanceRestricted(input)
    || isInteractionGovernanceRestricted(input.life, 'scheduled-check-in')
  const preferRepairFollowUp = shouldPreferRepairFollowUp(input)

  if (hasActiveTaskForLife(input.existingTasks, input.life.lifeId)) {
    return null
  }

  const slot = resolveScheduledCheckInSlot(input.now, config)

  if (!slot) {
    return null
  }

  if (hasTaskWithDedupeKey(input.existingTasks, input.life.lifeId, slot.dedupeKey)) {
    return null
  }

  const latestInteractionAt = resolveLatestLifeInteractionAt(input.sessions)

  if (latestInteractionAt) {
    const latestInteractionTime = new Date(latestInteractionAt)

    if (latestInteractionAt.localeCompare(slot.slotStart.toISOString()) >= 0) {
      return null
    }

    if (
      !Number.isNaN(latestInteractionTime.getTime())
      && input.now.getTime() - latestInteractionTime.getTime() < config.scheduledCheckInWindowMs
    ) {
      return null
    }
  }

  if (governanceRestricted && !preferRepairFollowUp) {
    return null
  }

  return createProactiveInteractionTask({
    dedupeKey: slot.dedupeKey,
    lifeId: input.life.lifeId,
    reason: `固定时段检查：${slot.hour}:00 档位尚未开始新的互动。`,
    sessionId: input.sessionId ?? undefined,
    source: 'scheduled',
    trigger: 'scheduled-check-in',
    urgency: preferRepairFollowUp
      ? 'medium'
      : input.life.persona.proactivity === 'high' ? 'medium' : 'low',
  })
}

export function maybeCreateTimelineCheckInTask(
  input: QueueTimelineCheckInTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
  if (!isProactiveTriggerEnabled(input.life, 'timeline-check-in')) {
    return null
  }

  const governanceRestricted = isPersonaGovernanceRestricted(input)
    || isInteractionGovernanceRestricted(input.life, 'timeline-check-in')
  const preferRepairFollowUp = shouldPreferRepairFollowUp(input)

  if (hasActiveTaskForLife(input.existingTasks, input.life.lifeId)) {
    return null
  }

  const candidateEntry = resolveTimelineCheckInEntry(input.memoryEntries, input.now, config)

  if (!candidateEntry) {
    return null
  }

  const dateKey = input.now.toISOString().slice(0, 10)
  const dedupeKey = `timeline-check-in:${candidateEntry.entryId}:${dateKey}`

  if (hasTaskWithDedupeKey(input.existingTasks, input.life.lifeId, dedupeKey)) {
    return null
  }

  if (governanceRestricted && !preferRepairFollowUp) {
    return null
  }

  return createProactiveInteractionTask({
    dedupeKey,
    lifeId: input.life.lifeId,
    reason: `时间节点跟进：今天适合轻提“${candidateEntry.summary}”`,
    sessionId: input.sessionId ?? undefined,
    source: 'scheduled',
    trigger: 'timeline-check-in',
    urgency: preferRepairFollowUp || candidateEntry.kind === 'relationship' ? 'medium' : 'low',
  })
}

export function resolveProactiveTriggerLabel(trigger: ProactiveInteractionTaskTrigger): string {
  switch (trigger) {
    case 'cold-start':
      return '冷启动'
    case 'digest-follow-up':
      return '摘要跟进'
    case 'memory-follow-up':
      return '记忆跟进'
    case 'scheduled-check-in':
      return '固定时段'
    case 'session-reopen':
      return '页面恢复'
    case 'timeline-check-in':
      return '时间节点'
  }
}

export function resolveProactiveTaskStatusLabel(
  status: ProactiveInteractionTaskRecord['status'],
): string {
  switch (status) {
    case 'cancelled':
      return '已取消'
    case 'completed':
      return '已完成'
    case 'failed':
      return '失败'
    case 'queued':
      return '排队中'
    case 'ready':
      return '待投递'
    case 'running':
      return '发送中'
  }
}

export function cancelProactiveTask(
  task: ProactiveInteractionTaskRecord,
  context: {
    now: Date
    reason: string
  },
): ProactiveInteractionTaskRecord {
  const nowIso = toIsoString(context.now)

  return parseProactiveInteractionTaskRecord({
    ...task,
    lastPolicyCheckAt: nowIso,
    lastPolicyDecision: context.reason,
    status: 'cancelled',
    updatedAt: nowIso,
  })
}

export function resolveProactiveTaskFailure(
  task: ProactiveInteractionTaskRecord,
  context: {
    config?: M1ProactiveSchedulerConfig
    errorMessage: string
    now: Date
  },
): ProactiveInteractionTaskRecord {
  const config = context.config ?? m1DefaultProactiveSchedulerConfig
  const nowIso = toIsoString(context.now)

  if (task.attempts >= task.maxAttempts) {
    return parseProactiveInteractionTaskRecord({
      ...task,
      lastError: context.errorMessage,
      lastPolicyCheckAt: nowIso,
      lastPolicyDecision: '已达到最大重试次数，停止继续投递。',
      status: 'failed',
      updatedAt: nowIso,
    })
  }

  const retryDelayMs = resolveRetryDelayMs(task, config)
  const nextRunAt = toIsoString(addMs(context.now, retryDelayMs))
  const retryMinutes = Math.max(1, Math.round(retryDelayMs / (60 * 1000)))

  return parseProactiveInteractionTaskRecord({
    ...task,
    lastError: context.errorMessage,
    lastPolicyCheckAt: nowIso,
    lastPolicyDecision: `投递失败，将在约 ${retryMinutes} 分钟后重试。`,
    nextRunAt,
    status: 'queued',
    updatedAt: nowIso,
  })
}

export function evaluateDueProactiveTask(
  task: ProactiveInteractionTaskRecord,
  context: {
    allLifeTasks: ProactiveInteractionTaskRecord[]
    config?: M1ProactiveSchedulerConfig
    life: LifeRecord
    latestInteractionAt?: null | string
    now: Date
    personaLongTermReport?: LifePersonaLongTermReport | null
    personaRegressionTrend?: LifePersonaRegressionTrendReport | null
    relationshipState?: RelationshipStateRecord | null
  },
): ProactiveTaskDecision {
  const config = context.config ?? m1DefaultProactiveSchedulerConfig
  const nowIso = toIsoString(context.now)
  const governanceRestricted = isPersonaGovernanceRestricted(context)
    || isInteractionGovernanceRestricted(context.life, task.trigger)
  const preferRepairFollowUp = shouldPreferRepairFollowUp(context)
  const isRepairFollowUpTask = task.trigger === 'memory-follow-up' || task.trigger === 'digest-follow-up'

  if (task.status !== 'queued') {
    return {
      decision: 'skip',
      reason: '任务当前不在排队状态。',
      task,
    }
  }

  if (task.nextRunAt.localeCompare(nowIso) > 0) {
    return {
      decision: 'skip',
      reason: '任务尚未到达执行时间。',
      task,
    }
  }

  if (!isProactiveTriggerEnabled(context.life, task.trigger)) {
    return {
      decision: 'cancelled',
      reason: '当前主动触达设置已关闭该触发源。',
      task: cancelProactiveTask(task, {
        now: context.now,
        reason: '主动触达设置已关闭该触发源，取消现有任务。',
      }),
    }
  }

  if (context.latestInteractionAt && context.latestInteractionAt.localeCompare(task.createdAt) > 0) {
    return {
      decision: 'cancelled',
      reason: '任务创建后用户已经发起了新的互动，当前主动消息已失去时效性。',
      task: cancelProactiveTask(task, {
        now: context.now,
        reason: '任务创建后用户已经开始新的互动，取消旧主动触达。',
      }),
    }
  }

  const latestProactiveApprovalAt = resolveLatestLifeProactiveApprovalAt(context.allLifeTasks)

  if (latestProactiveApprovalAt) {
    const frequencyReleaseAt = addMs(
      new Date(latestProactiveApprovalAt),
      config.frequencyWindowMs,
    )

    if (frequencyReleaseAt.getTime() > context.now.getTime() && (!isRepairFollowUpTask || !preferRepairFollowUp)) {
      return {
        decision: 'blocked',
        reason: '最近 12 小时内已经存在主动触达，延后再次检查。',
        task: parseProactiveInteractionTaskRecord({
          ...task,
          lastPolicyCheckAt: nowIso,
          lastPolicyDecision: '频率控制：最近 12 小时内已有主动触达。',
          nextRunAt: toIsoString(frequencyReleaseAt),
          updatedAt: nowIso,
        }),
      }
    }
  }

  if (context.life.persona.proactivity === 'low' && task.urgency === 'low' && (!isRepairFollowUpTask || !preferRepairFollowUp)) {
    return {
      decision: 'blocked',
      reason: '当前人格主动性偏低，低优先级任务继续延后。',
      task: parseProactiveInteractionTaskRecord({
        ...task,
        lastPolicyCheckAt: nowIso,
        lastPolicyDecision: '人格主动性偏低，低优先级任务延后。',
        nextRunAt: toIsoString(addMs(context.now, config.lowProactivityDelayMs)),
        updatedAt: nowIso,
      }),
    }
  }

  if (governanceRestricted && !isRepairFollowUpTask) {
    return {
      decision: 'blocked',
      reason: '当前人格治理处于收紧期，通用型主动触达继续延后，优先等待更稳的修复或跟进场景。',
      task: parseProactiveInteractionTaskRecord({
        ...task,
        lastPolicyCheckAt: nowIso,
        lastPolicyDecision: '人格治理收紧：通用主动触达继续观察，优先保留低压修复型跟进。',
        nextRunAt: toIsoString(addMs(context.now, config.strainedRelationshipDelayMs)),
        updatedAt: nowIso,
      }),
    }
  }

  if (context.relationshipState?.stage === 'strained' && task.urgency !== 'high' && (!isRepairFollowUpTask || !preferRepairFollowUp)) {
    return {
      decision: 'blocked',
      reason: '当前关系处于紧张阶段，非高优先级主动消息延后。',
      task: parseProactiveInteractionTaskRecord({
        ...task,
        lastPolicyCheckAt: nowIso,
        lastPolicyDecision: '关系紧张，主动消息继续观察。',
        nextRunAt: toIsoString(addMs(context.now, config.strainedRelationshipDelayMs)),
        updatedAt: nowIso,
      }),
    }
  }

  return {
    decision: 'ready',
    reason: '通过频率与关系阶段检查，进入待投递状态。',
    task: parseProactiveInteractionTaskRecord({
      ...task,
      lastPolicyCheckAt: nowIso,
      lastPolicyDecision: '已通过频率与阶段检查。',
      readyAt: nowIso,
      status: 'ready',
      updatedAt: nowIso,
    }),
  }
}
