import type {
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
} from '@digital-life-capsule/life-core'

export interface M1ProactiveSchedulerConfig {
  frequencyWindowMs: number
  idleTriggerWindowMs: number
  lowProactivityDelayMs: number
  memoryFollowUpDelayMs: number
  retryBaseDelayMs: number
  retryMaxDelayMs: number
  scheduledCheckInWindowMs: number
  scheduledCheckInHours: number[]
  strainedRelationshipDelayMs: number
}

export interface QueueSessionReopenTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  now: Date
  sessions: TemporarySessionRecord[]
  sessionId?: null | string
}

export interface QueueMemoryFollowUpTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  memoryEntries: PrivateMemoryEntry[]
  now: Date
  sessionId?: null | string
}

export interface QueueScheduledCheckInTaskInput {
  existingTasks: ProactiveInteractionTaskRecord[]
  life: LifeRecord
  now: Date
  sessions: TemporarySessionRecord[]
  sessionId?: null | string
}

export interface ProactiveTaskDecision {
  decision: 'blocked' | 'cancelled' | 'ready' | 'skip'
  reason: string
  task: ProactiveInteractionTaskRecord
}

export const m1DefaultProactiveSchedulerConfig: M1ProactiveSchedulerConfig = {
  frequencyWindowMs: 12 * 60 * 60 * 1000,
  idleTriggerWindowMs: 6 * 60 * 60 * 1000,
  lowProactivityDelayMs: 12 * 60 * 60 * 1000,
  memoryFollowUpDelayMs: 24 * 60 * 60 * 1000,
  retryBaseDelayMs: 10 * 60 * 1000,
  retryMaxDelayMs: 6 * 60 * 60 * 1000,
  scheduledCheckInWindowMs: 60 * 60 * 1000,
  scheduledCheckInHours: [9, 21],
  strainedRelationshipDelayMs: 12 * 60 * 60 * 1000,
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

export function maybeCreateSessionReopenTask(
  input: QueueSessionReopenTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
  const latestInteractionAt = resolveLatestLifeInteractionAt(input.sessions)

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

  return createProactiveInteractionTask({
    dedupeKey,
    lifeId: input.life.lifeId,
    reason: `页面恢复时检测到已超过 ${Math.floor(config.idleTriggerWindowMs / (60 * 60 * 1000))} 小时未互动。`,
    sessionId: input.sessionId ?? undefined,
    source: 'scheduled',
    trigger: 'session-reopen',
    urgency: input.life.persona.proactivity === 'high' ? 'medium' : 'low',
  })
}

export function maybeCreateMemoryFollowUpTask(
  input: QueueMemoryFollowUpTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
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
    urgency: candidateEntry.importanceScore >= 5 ? 'high' : 'medium',
  })
}

export function maybeCreateScheduledCheckInTask(
  input: QueueScheduledCheckInTaskInput,
  config: M1ProactiveSchedulerConfig = m1DefaultProactiveSchedulerConfig,
): ProactiveInteractionTaskRecord | null {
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

  if (latestInteractionAt && latestInteractionAt.localeCompare(slot.slotStart.toISOString()) >= 0) {
    return null
  }

  return createProactiveInteractionTask({
    dedupeKey: slot.dedupeKey,
    lifeId: input.life.lifeId,
    reason: `固定时段检查：${slot.hour}:00 档位尚未开始新的互动。`,
    sessionId: input.sessionId ?? undefined,
    source: 'scheduled',
    trigger: 'scheduled-check-in',
    urgency: input.life.persona.proactivity === 'high' ? 'medium' : 'low',
  })
}

export function resolveProactiveTriggerLabel(trigger: ProactiveInteractionTaskTrigger): string {
  switch (trigger) {
    case 'cold-start':
      return '冷启动'
    case 'memory-follow-up':
      return '记忆跟进'
    case 'scheduled-check-in':
      return '固定时段'
    case 'session-reopen':
      return '页面恢复'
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
    relationshipState?: RelationshipStateRecord | null
  },
): ProactiveTaskDecision {
  const config = context.config ?? m1DefaultProactiveSchedulerConfig
  const nowIso = toIsoString(context.now)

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

    if (frequencyReleaseAt.getTime() > context.now.getTime()) {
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

  if (context.life.persona.proactivity === 'low' && task.urgency === 'low') {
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

  if (context.relationshipState?.stage === 'strained' && task.urgency !== 'high') {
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
