import {
  createLifeRecord,
  createProactiveInteractionTask,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  updateLifeRecord,
} from '@digital-life-capsule/life-core'
import { createPrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import { describe, expect, it } from 'vitest'

import {
  cancelProactiveTask,
  evaluateDueProactiveTask,
  maybeCreateMemoryFollowUpTask,
  maybeCreateScheduledCheckInTask,
  maybeCreateSessionReopenTask,
  resolveLatestLifeProactiveApprovalAt,
  resolveProactiveTaskFailure,
} from './m1-proactive-scheduler'

describe('m1 proactive scheduler', () => {
  it('creates a session-reopen task after long idle time', () => {
    const life = createLifeRecord({
      displayName: 'Scheduler Life',
      summary: '用于验证主动调度基础层。',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })
    session.messages.push(createTemporarySessionMessage({
      content: '上次互动',
      role: 'user',
    }))
    session.messages[0] = {
      ...session.messages[0]!,
      createdAt: '2026-04-15T00:00:00.000Z',
    }

    const task = maybeCreateSessionReopenTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      sessionId: session.sessionId,
      sessions: [session],
    })

    expect(task).not.toBeNull()
    expect(task?.trigger).toBe('session-reopen')
    expect(task?.status).toBe('queued')
    expect(task?.dedupeKey).toContain('session-reopen')
  })

  it('creates a memory follow-up task for important long-term memory', () => {
    const life = createLifeRecord({
      displayName: 'Scheduler Life',
      summary: '用于验证记忆跟进触发。',
    })
    const memoryEntry = createPrivateMemoryEntry({
      content: '昨天和用户有一次情绪崩溃后的深聊。',
      eventAt: '2026-04-15T09:00:00.000Z',
      importanceScore: 5,
      kind: 'emotion',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户昨天情绪很低',
    })

    const task = maybeCreateMemoryFollowUpTask({
      existingTasks: [],
      life,
      memoryEntries: [memoryEntry],
      now: new Date('2026-04-16T12:00:00.000Z'),
    })

    expect(task).not.toBeNull()
    expect(task?.trigger).toBe('memory-follow-up')
    expect(task?.source).toBe('follow-up')
    expect(task?.dedupeKey).toBe(`memory-follow-up:${memoryEntry.entryId}`)
  })

  it('creates a scheduled check-in task inside the active time slot', () => {
    const life = createLifeRecord({
      displayName: 'Scheduler Life',
      summary: '用于验证固定时段触发。',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })
    session.messages.push(createTemporarySessionMessage({
      content: '昨晚见',
      role: 'user',
    }))
    session.messages[0] = {
      ...session.messages[0]!,
      createdAt: '2026-04-16T20:00:00.000Z',
    }

    const task = maybeCreateScheduledCheckInTask({
      existingTasks: [],
      life,
      now: new Date(2026, 3, 17, 21, 20, 0),
      sessionId: session.sessionId,
      sessions: [session],
    })

    expect(task).not.toBeNull()
    expect(task?.trigger).toBe('scheduled-check-in')
    expect(task?.dedupeKey).toContain('scheduled-check-in:')
  })

  it('requeues a due task when there was a proactive approval in the last 12 hours', () => {
    const life = createLifeRecord({
      displayName: 'Scheduler Life',
      summary: '用于验证频率控制。',
    })
    const latestReadyTask = {
      ...createProactiveInteractionTask({
        lifeId: life.lifeId,
        reason: '最近已经准备过一条主动消息。',
        source: 'scheduled',
        trigger: 'scheduled-check-in',
      }),
      readyAt: '2026-04-16T02:00:00.000Z',
      status: 'ready' as const,
      updatedAt: '2026-04-16T02:00:00.000Z',
    }
    const dueTask = createProactiveInteractionTask({
      lifeId: life.lifeId,
      nextRunAt: '2026-04-16T10:00:00.000Z',
      reason: '再次检查是否可主动触达。',
      source: 'scheduled',
      trigger: 'scheduled-check-in',
    })

    const decision = evaluateDueProactiveTask(dueTask, {
      allLifeTasks: [latestReadyTask, dueTask],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      relationshipState: null,
    })

    expect(resolveLatestLifeProactiveApprovalAt([latestReadyTask, dueTask]))
      .toBe('2026-04-16T02:00:00.000Z')
    expect(decision.decision).toBe('blocked')
    expect(decision.task.status).toBe('queued')
    expect(decision.task.nextRunAt).toBe('2026-04-16T14:00:00.000Z')
  })

  it('marks a due task as ready when frequency and relationship checks pass', () => {
    const life = updateLifeRecord(
      createLifeRecord({
        displayName: 'Scheduler Life',
        summary: '用于验证待投递状态。',
      }),
      {
        persona: {
          proactivity: 'high',
        },
      },
    )
    const dueTask = createProactiveInteractionTask({
      lifeId: life.lifeId,
      nextRunAt: '2026-04-16T10:00:00.000Z',
      reason: '检查是否可以主动发起一条短消息。',
      source: 'scheduled',
      trigger: 'scheduled-check-in',
      urgency: 'medium',
    })

    const decision = evaluateDueProactiveTask(dueTask, {
      allLifeTasks: [dueTask],
      life,
      now: new Date('2026-04-16T10:30:00.000Z'),
      relationshipState: null,
    })

    expect(decision.decision).toBe('ready')
    expect(decision.task.status).toBe('ready')
    expect(decision.task.readyAt).toBe('2026-04-16T10:30:00.000Z')
  })

  it('requeues a failed proactive task before reaching max attempts', () => {
    const life = createLifeRecord({
      displayName: 'Retry Life',
      summary: '用于验证主动任务重试。',
    })
    const runningTask = {
      ...createProactiveInteractionTask({
        lifeId: life.lifeId,
        reason: '尝试主动跟进用户近况。',
        source: 'follow-up',
        trigger: 'memory-follow-up',
      }),
      attempts: 1,
      status: 'running' as const,
      updatedAt: '2026-04-16T10:00:00.000Z',
    }

    const nextTask = resolveProactiveTaskFailure(runningTask, {
      errorMessage: '网络连接中断。',
      now: new Date('2026-04-16T10:05:00.000Z'),
    })

    expect(nextTask.status).toBe('queued')
    expect(nextTask.lastError).toBe('网络连接中断。')
    expect(nextTask.nextRunAt).toBe('2026-04-16T10:15:00.000Z')
    expect(nextTask.lastPolicyDecision).toContain('重试')
  })

  it('marks a proactive task as failed after max attempts are exhausted', () => {
    const life = createLifeRecord({
      displayName: 'Retry Limit Life',
      summary: '用于验证重试终态。',
    })
    const exhaustedTask = {
      ...createProactiveInteractionTask({
        lifeId: life.lifeId,
        maxAttempts: 3,
        reason: '尝试固定时段问候。',
        source: 'scheduled',
        trigger: 'scheduled-check-in',
      }),
      attempts: 3,
      status: 'running' as const,
      updatedAt: '2026-04-16T10:00:00.000Z',
    }

    const nextTask = resolveProactiveTaskFailure(exhaustedTask, {
      errorMessage: '模型网关连续失败。',
      now: new Date('2026-04-16T10:05:00.000Z'),
    })

    expect(nextTask.status).toBe('failed')
    expect(nextTask.lastError).toBe('模型网关连续失败。')
    expect(nextTask.lastPolicyDecision).toContain('最大重试次数')
  })

  it('cancels a queued task when newer user interaction makes it stale', () => {
    const life = createLifeRecord({
      displayName: 'Cancel Life',
      summary: '用于验证过期主动任务撤回。',
    })
    const queuedTask = {
      ...createProactiveInteractionTask({
        lifeId: life.lifeId,
        nextRunAt: '2026-04-16T10:00:00.000Z',
        reason: '准备在固定时段主动问候。',
        source: 'scheduled',
        trigger: 'scheduled-check-in',
      }),
      createdAt: '2026-04-16T09:00:00.000Z',
      updatedAt: '2026-04-16T09:00:00.000Z',
    }

    const decision = evaluateDueProactiveTask(queuedTask, {
      allLifeTasks: [queuedTask],
      latestInteractionAt: '2026-04-16T09:30:00.000Z',
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      relationshipState: null,
    })

    expect(decision.decision).toBe('cancelled')
    expect(decision.task.status).toBe('cancelled')
    expect(decision.task.lastPolicyDecision).toContain('新的互动')
  })

  it('cancels pending proactive tasks with a readable reason', () => {
    const life = createLifeRecord({
      displayName: 'Cancel Reason Life',
      summary: '用于验证撤回原因记录。',
    })
    const queuedTask = createProactiveInteractionTask({
      lifeId: life.lifeId,
      reason: '等待主动投递。',
      source: 'scheduled',
      trigger: 'session-reopen',
    })

    const cancelledTask = cancelProactiveTask(queuedTask, {
      now: new Date('2026-04-16T12:00:00.000Z'),
      reason: '用户已经主动开始新的会话，撤回旧主动任务。',
    })

    expect(cancelledTask.status).toBe('cancelled')
    expect(cancelledTask.lastPolicyDecision).toContain('撤回')
  })
})
