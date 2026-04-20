import {
  createLifeRecord,
  createProactiveInteractionTask,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  updateLifeRecord,
} from '@digital-life-capsule/life-core'
import { createPrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import { createDefaultRelationshipState } from '@digital-life-capsule/life-relationship'
import { describe, expect, it } from 'vitest'
import {
  attachLongWindowPersonaState,
  createLongWindowCalibrationSample,
} from './m1-long-window-sample-fixtures'

import {
  cancelProactiveTask,
  evaluateDueProactiveTask,
  maybeCreateColdStartTask,
  maybeCreateDigestFollowUpTask,
  maybeCreateMemoryFollowUpTask,
  maybeCreateScheduledCheckInTask,
  maybeCreateSessionReopenTask,
  maybeCreateTimelineCheckInTask,
  resolveLatestLifeProactiveApprovalAt,
  resolveProactiveTaskFailure,
} from './m1-proactive-scheduler'

describe('m1 proactive scheduler', () => {
  it('creates a cold-start task for a new empty session after the delay window', () => {
    const life = createLifeRecord({
      displayName: 'Cold Start Life',
      summary: '用于验证冷启动破冰触发。',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })
    const delayedSession = {
      ...session,
      createdAt: '2026-04-16T08:00:00.000Z',
      updatedAt: '2026-04-16T08:00:00.000Z',
    }

    const task = maybeCreateColdStartTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      sessionId: delayedSession.sessionId,
      sessions: [delayedSession],
    })

    expect(task).not.toBeNull()
    expect(task?.trigger).toBe('cold-start')
    expect(task?.dedupeKey).toContain('cold-start')
  })

  it('does not create a cold-start task after the user has already interacted', () => {
    const life = createLifeRecord({
      displayName: 'Active Life',
      summary: '用于验证已有互动时不会重复冷启动。',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })
    session.messages.push(createTemporarySessionMessage({
      content: '我先来打个招呼',
      role: 'user',
    }))
    session.messages[0] = {
      ...session.messages[0]!,
      createdAt: '2026-04-16T08:10:00.000Z',
    }

    const task = maybeCreateColdStartTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      sessionId: session.sessionId,
      sessions: [session],
    })

    expect(task).toBeNull()
  })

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

  it('suppresses generic memory follow-up when interaction governance enters a boundary buffer', () => {
    const life = updateLifeRecord(
      createLifeRecord({
        displayName: 'Boundary Governed Life',
        summary: '用于验证边界缓冲会压制泛化记忆跟进。',
      }),
      {
        interactionGovernance: {
          allowedProactiveTriggers: ['memory-follow-up'],
          bufferMode: 'boundary',
          eventTypes: ['boundary-test'],
          inertiaHours: 24,
          intimacyCap: 'hold',
          irreversibleTraceWeight: 0.9,
          refusalMode: 'firm',
          riskLevel: 'high',
          summary: '边界缓冲中。',
          suppressedProactiveTriggers: [],
          updatedAt: '2026-04-20T10:00:00.000Z',
        },
      },
    )
    const memoryEntry = createPrivateMemoryEntry({
      content: '上次对话提到用户最近对周会持续焦虑。',
      eventAt: '2026-04-18T09:00:00.000Z',
      importanceScore: 5,
      kind: 'emotion',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户最近对周会持续焦虑',
    })

    const task = maybeCreateMemoryFollowUpTask({
      existingTasks: [],
      life,
      memoryEntries: [memoryEntry],
      now: new Date('2026-04-20T12:00:00.000Z'),
      relationshipState: {
        ...createDefaultRelationshipState({
          lifeId: life.lifeId,
        }),
        stage: 'familiar',
        tensionScore: 22,
        updatedAt: '2026-04-20T10:00:00.000Z',
      },
    })

    expect(task).toBeNull()
  })

  it('still allows repair-oriented memory follow-up when governance prefers repair pacing', () => {
    const life = updateLifeRecord(
      createLifeRecord({
        displayName: 'Repair Governed Life',
        summary: '用于验证修复窗口仍会保留低压记忆跟进。',
      }),
      {
        interactionGovernance: {
          allowedProactiveTriggers: ['memory-follow-up'],
          bufferMode: 'repair',
          eventTypes: ['repair-bid'],
          inertiaHours: 12,
          intimacyCap: 'slow',
          irreversibleTraceWeight: 0.3,
          refusalMode: 'soft',
          riskLevel: 'medium',
          summary: '修复缓冲中。',
          suppressedProactiveTriggers: [],
          updatedAt: '2026-04-20T10:00:00.000Z',
        },
      },
    )
    const memoryEntry = createPrivateMemoryEntry({
      content: '上一轮关系处在修复窗口，需要继续低压承接。',
      eventAt: '2026-04-18T09:00:00.000Z',
      importanceScore: 4,
      kind: 'relationship',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '关系仍需要继续低压修复',
    })

    const task = maybeCreateMemoryFollowUpTask({
      existingTasks: [],
      life,
      memoryEntries: [memoryEntry],
      now: new Date('2026-04-20T12:00:00.000Z'),
      relationshipState: {
        ...createDefaultRelationshipState({
          lifeId: life.lifeId,
        }),
        repairPressure: 48,
        stage: 'repairing',
        tensionScore: 62,
        updatedAt: '2026-04-20T10:00:00.000Z',
      },
    })

    expect(task).not.toBeNull()
    expect(task?.trigger).toBe('memory-follow-up')
    expect(task?.urgency).toBe('high')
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
  it('skips generic scheduled check-ins when persona governance is tightened', () => {
    const life = createLifeRecord({
      displayName: 'Governed Scheduler Life',
      summary: '用于校验人格治理收紧时的主动问候抑制。',
    })

    const task = maybeCreateScheduledCheckInTask({
      existingTasks: [],
      life,
      now: new Date(2026, 3, 17, 21, 20, 0),
      personaLongTermReport: {
        autoCorrectionCount: 2,
        correctionPressure: 'high',
        lastAutoCorrectionAt: '2026-04-16T09:00:00.000Z',
        sampleCount: 5,
        scoreVolatility: 18,
        stabilityConfidence: 'low',
        summary: '治理收紧中',
        sustainedDriftCount: 2,
        windows: [],
      },
      personaRegressionTrend: {
        averageScore: 66,
        boundaryHighRiskCount: 1,
        boundaryWarningCount: 2,
        correctionFingerprint: 'boundary-reality|high',
        correctionHint: null,
        driftKinds: ['boundary-reality'],
        driftLevel: 'drifting',
        driftPattern: 'sustained-drift',
        driftSeverity: 'high',
        latestScore: 60,
        recentAverageScore: 65,
        recentDelta: -10,
        sampleCount: 3,
        summary: '敏感边界漂移仍在持续',
        topWarnings: ['边界'],
        totalWarningCount: 4,
        warningDensity: 1.3,
      },
      relationshipState: null,
      sessions: [],
    })

    expect(task).toBeNull()
  })

  it('lets repair-oriented memory follow-up bypass the normal frequency window when governance is tightened', () => {
    const life = createLifeRecord({
      displayName: 'Governed Repair Life',
      summary: '用于校验修复型跟进不会被通用节流吞掉。',
    })
    const latestReadyTask = {
      ...createProactiveInteractionTask({
        lifeId: life.lifeId,
        reason: '之前已有一次普通主动问候。',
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
      reason: '继续低压修复跟进',
      source: 'follow-up',
      trigger: 'memory-follow-up',
      urgency: 'high',
    })

    const decision = evaluateDueProactiveTask(dueTask, {
      allLifeTasks: [latestReadyTask, dueTask],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      personaLongTermReport: {
        autoCorrectionCount: 2,
        correctionPressure: 'high',
        lastAutoCorrectionAt: '2026-04-16T01:00:00.000Z',
        sampleCount: 4,
        scoreVolatility: 14,
        stabilityConfidence: 'low',
        summary: '治理收紧中',
        sustainedDriftCount: 2,
        windows: [],
      },
      personaRegressionTrend: {
        averageScore: 65,
        boundaryHighRiskCount: 1,
        boundaryWarningCount: 2,
        correctionFingerprint: 'boundary-attachment|high',
        correctionHint: null,
        driftKinds: ['boundary-attachment'],
        driftLevel: 'drifting',
        driftPattern: 'sustained-drift',
        driftSeverity: 'high',
        latestScore: 62,
        recentAverageScore: 66,
        recentDelta: -9,
        sampleCount: 3,
        summary: '边界漂移持续',
        topWarnings: ['边界'],
        totalWarningCount: 4,
        warningDensity: 1.3,
      },
      relationshipState: {
        ...createDefaultRelationshipState({
          lifeId: life.lifeId,
        }),
        repairPressure: 46,
        stage: 'repairing',
        tensionScore: 70,
        trustScore: 32,
        updatedAt: '2026-04-16T09:50:00.000Z',
      },
    })

    expect(decision.decision).toBe('ready')
    expect(decision.task.status).toBe('ready')
  })

  it('requeues generic scheduled touch when persona governance is tightened at due time', () => {
    const life = createLifeRecord({
      displayName: 'Governed Delay Life',
      summary: '用于校验治理收紧时会延后泛化主动触达。',
    })
    const dueTask = createProactiveInteractionTask({
      lifeId: life.lifeId,
      nextRunAt: '2026-04-16T10:00:00.000Z',
      reason: '固定时段问候',
      source: 'scheduled',
      trigger: 'scheduled-check-in',
      urgency: 'medium',
    })

    const decision = evaluateDueProactiveTask(dueTask, {
      allLifeTasks: [dueTask],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      personaLongTermReport: {
        autoCorrectionCount: 3,
        correctionPressure: 'high',
        lastAutoCorrectionAt: '2026-04-15T22:00:00.000Z',
        sampleCount: 6,
        scoreVolatility: 19,
        stabilityConfidence: 'low',
        summary: '治理收紧中',
        sustainedDriftCount: 3,
        windows: [],
      },
      personaRegressionTrend: {
        averageScore: 63,
        boundaryHighRiskCount: 1,
        boundaryWarningCount: 2,
        correctionFingerprint: 'boundary-rescue|high',
        correctionHint: null,
        driftKinds: ['boundary-rescue'],
        driftLevel: 'drifting',
        driftPattern: 'sustained-drift',
        driftSeverity: 'high',
        latestScore: 58,
        recentAverageScore: 62,
        recentDelta: -11,
        sampleCount: 4,
        summary: '敏感边界漂移仍在持续',
        topWarnings: ['边界'],
        totalWarningCount: 5,
        warningDensity: 1.4,
      },
      relationshipState: null,
    })

    expect(decision.decision).toBe('blocked')
    expect(decision.task.status).toBe('queued')
    expect(decision.task.lastPolicyDecision).toContain('人格治理收紧')
  })
  it('blocks cold-start tasks when persona governance is restricted', () => {
    const life = createLifeRecord({
      displayName: 'Restricted Cold Start Life',
      summary: '用于验证治理收紧时不触发冷启动。',
    })
    const session = {
      ...createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      createdAt: '2026-04-16T08:00:00.000Z',
      updatedAt: '2026-04-16T08:00:00.000Z',
    }

    const task = maybeCreateColdStartTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      personaLongTermReport: {
        autoCorrectionCount: 2,
        correctionPressure: 'high',
        lastAutoCorrectionAt: '2026-04-16T07:30:00.000Z',
        sampleCount: 5,
        scoreVolatility: 16,
        stabilityConfidence: 'low',
        summary: '治理收紧中',
        sustainedDriftCount: 2,
        windows: [],
      },
      sessionId: session.sessionId,
      sessions: [session],
    })

    expect(task).toBeNull()
  })

  it('creates a digest follow-up task from unresolved session digest questions', () => {
    const life = createLifeRecord({
      displayName: 'Digest Life',
      summary: '用于验证摘要续接触发。',
    })
    const session = {
      ...createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      sessionDigest: {
        activeTopics: ['周会'],
        emotionalTone: '谨慎',
        summary: '上次主要在讨论周会压力。',
        unresolvedQuestions: ['周会前要不要先和主管同步'],
        updatedAt: '2026-04-16T00:00:00.000Z',
      },
      updatedAt: '2026-04-16T00:00:00.000Z',
    }

    const task = maybeCreateDigestFollowUpTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-16T14:00:00.000Z'),
      relationshipState: null,
      sessions: [session],
    })

    expect(task?.trigger).toBe('digest-follow-up')
    expect(task?.reason).toContain('周会前要不要先和主管同步')
    expect(task?.sessionId).toBe(session.sessionId)
  })

  it('does not create a digest follow-up task from summary-only digests', () => {
    const life = createLifeRecord({
      displayName: 'Digest Summary Only Life',
      summary: '用于验证纯摘要不会误触发摘要跟进。',
    })
    const session = {
      ...createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      sessionDigest: {
        activeTopics: [],
        emotionalTone: '平稳',
        summary: '上次只是做了一个阶段性收束，没有留下未完问题。',
        unresolvedQuestions: [],
        updatedAt: '2026-04-16T00:00:00.000Z',
      },
      updatedAt: '2026-04-16T00:00:00.000Z',
    }

    const task = maybeCreateDigestFollowUpTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-16T14:00:00.000Z'),
      relationshipState: null,
      sessions: [session],
    })

    expect(task).toBeNull()
  })

  it('creates a timeline check-in task for an important anniversary memory', () => {
    const life = createLifeRecord({
      displayName: 'Timeline Life',
      summary: '用于验证时间节点触发。',
    })
    const memoryEntry = createPrivateMemoryEntry({
      content: '去年的今天，用户说终于把简历投出去了。',
      eventAt: '2025-04-18T09:00:00.000Z',
      importanceScore: 5,
      kind: 'self',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户去年今天投出了简历',
    })

    const task = maybeCreateTimelineCheckInTask({
      existingTasks: [],
      life,
      memoryEntries: [memoryEntry],
      now: new Date('2026-04-18T10:00:00.000Z'),
      relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
      sessionId: null,
    })

    expect(task?.trigger).toBe('timeline-check-in')
    expect(task?.dedupeKey).toContain(memoryEntry.entryId)
  })

  it('skips scheduled check-in when there was a recent interaction shortly before the slot', () => {
    const life = createLifeRecord({
      displayName: 'Recent Slot Interaction Life',
      summary: '用于验证固定时段前不久的真实互动会抑制泛化问候。',
    })
    const session = createLongWindowCalibrationSample({
      lifeId: life.lifeId,
      messages: [
        {
          content: '我 20 分钟前刚刚回复过。',
          createdAt: '2026-04-19T08:40:00.000Z',
          role: 'user',
        },
      ],
      proactiveTasks: [],
      timelineLabel: 'scheduled-check-in-skips-after-recent-pre-slot-interaction',
    }).session

    const task = maybeCreateScheduledCheckInTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-19T09:20:00.000Z'),
      sessions: [session],
    })

    expect(task).toBeNull()
  })

  it('skips proactive task creation when proactive settings disable the trigger', () => {
    const life = updateLifeRecord(
      createLifeRecord({
        displayName: 'Disabled Proactive Life',
        summary: '用于验证主动触达设置拦截。',
      }),
      {
        proactiveSettings: {
          enabled: true,
          allowedTriggers: ['memory-follow-up'],
        },
      },
    )
    const session = {
      ...createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      createdAt: '2026-04-16T08:00:00.000Z',
      updatedAt: '2026-04-16T08:00:00.000Z',
    }

    const coldStartTask = maybeCreateColdStartTask({
      existingTasks: [],
      life,
      now: new Date('2026-04-16T10:00:00.000Z'),
      sessionId: session.sessionId,
      sessions: [session],
    })

    expect(coldStartTask).toBeNull()
  })

  it('cancels due queued tasks when the trigger is no longer allowed', () => {
    const life = updateLifeRecord(
      createLifeRecord({
        displayName: 'Settings Changed Life',
        summary: '用于验证设置变化后取消待执行任务。',
      }),
      {
        proactiveSettings: {
          enabled: true,
          allowedTriggers: ['memory-follow-up'],
        },
      },
    )
    const queuedTask = createProactiveInteractionTask({
      lifeId: life.lifeId,
      nextRunAt: '2026-04-18T09:00:00.000Z',
      reason: '固定时段问候',
      source: 'scheduled',
      trigger: 'scheduled-check-in',
    })

    const decision = evaluateDueProactiveTask(queuedTask, {
      allLifeTasks: [queuedTask],
      life,
      now: new Date('2026-04-18T10:00:00.000Z'),
      relationshipState: null,
    })

    expect(decision.decision).toBe('cancelled')
    expect(decision.task.lastPolicyDecision).toContain('主动触达设置')
  })

  it('suppresses session reopen when interaction governance enters boundary buffer mode', () => {
    const life = updateLifeRecord(
      createLifeRecord({
        displayName: 'Interaction Governed Life',
        summary: '用于验证交互治理会压制泛化主动触达。',
      }),
      {
        interactionGovernance: {
          allowedProactiveTriggers: ['memory-follow-up', 'digest-follow-up', 'timeline-check-in'],
          bufferMode: 'boundary',
          eventTypes: ['boundary-test'],
          inertiaHours: 24,
          intimacyCap: 'hold',
          irreversibleTraceWeight: 0.9,
          refusalMode: 'firm',
          riskLevel: 'high',
          summary: '边界缓冲中。',
          suppressedProactiveTriggers: ['cold-start', 'scheduled-check-in', 'session-reopen'],
          updatedAt: '2026-04-18T10:00:00.000Z',
        },
      },
    )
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
      now: new Date('2026-04-18T10:00:00.000Z'),
      sessionId: session.sessionId,
      sessions: [session],
    })

    expect(task).toBeNull()
  })

  it('keeps long-window trigger calibration stable across cross-day and cross-week samples', () => {
    const now = new Date('2026-04-19T10:30:00.000Z')

    const life = updateLifeRecord(
      createLifeRecord({
        displayName: 'Long Window Calibration Life',
        summary: '用于验证主动调度在跨天、跨周样本下的稳定性。',
      }),
      {
        proactiveSettings: {
          enabled: true,
          allowedTriggers: [
            'cold-start',
            'digest-follow-up',
            'memory-follow-up',
            'scheduled-check-in',
            'session-reopen',
            'timeline-check-in',
          ],
        },
      },
    )

    const memoryFollowUpEntry = createPrivateMemoryEntry({
      content: '上周用户在深夜提到自己又开始反复想离职。',
      eventAt: '2026-04-17T00:00:00.000Z',
      importanceScore: 5,
      kind: 'emotion',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户最近再次提到离职焦虑。',
    })
    const timelineEntry = createPrivateMemoryEntry({
      content: '去年的今天，用户说自己终于从一次长期冲突里缓过来了。',
      eventAt: '2025-04-19T08:00:00.000Z',
      importanceScore: 5,
      kind: 'relationship',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户去年今天提到自己从长期冲突里缓过来。',
    })
    const latestReadyTask = {
      ...createProactiveInteractionTask({
        lifeId: life.lifeId,
        reason: '昨天夜里已经有一条主动问候进入 ready。',
        source: 'scheduled',
        trigger: 'scheduled-check-in',
      }),
      readyAt: '2026-04-18T23:30:00.000Z',
      status: 'ready' as const,
      updatedAt: '2026-04-18T23:30:00.000Z',
    }

    const samples = [
      {
        evaluate: () => maybeCreateColdStartTask({
          existingTasks: [],
          life: attachLongWindowPersonaState(life, createLongWindowCalibrationSample({
            lifeId: life.lifeId,
            messages: [],
            personaState: {
              mode: 'observing',
              reason: '刚创建后还没有开始真正对话。',
              stability: 'steady',
              updatedAt: '2026-04-16T06:00:00.000Z',
            },
            proactiveTasks: [],
            sessionCreatedAt: '2026-04-16T06:00:00.000Z',
            timelineLabel: 'cold-start-empty-session-after-three-days',
          })),
          now,
          sessionId: 'cold-start-session',
          sessions: [createLongWindowCalibrationSample({
            lifeId: life.lifeId,
            messages: [],
            personaState: {
              mode: 'observing',
              reason: '刚创建后还没有开始真正对话。',
              stability: 'steady',
              updatedAt: '2026-04-16T06:00:00.000Z',
            },
            proactiveTasks: [],
            sessionCreatedAt: '2026-04-16T06:00:00.000Z',
            sessionId: 'cold-start-session',
            timelineLabel: 'cold-start-empty-session-after-three-days',
          }).session],
        })?.trigger ?? null,
        expected: 'cold-start',
        label: 'cold-start-empty-session-after-three-days',
      },
      {
        evaluate: () => maybeCreateSessionReopenTask({
          existingTasks: [],
          life,
          now,
          sessionId: 'session-reopen-sample',
          sessions: [createLongWindowCalibrationSample({
            lifeId: life.lifeId,
            messages: [
              {
                content: '上周最后一次停在这里。',
                createdAt: '2026-04-10T09:00:00.000Z',
                role: 'user',
              },
            ],
            proactiveTasks: [],
            sessionId: 'session-reopen-sample',
            timelineLabel: 'session-reopen-after-nine-days-idle',
          }).session],
        })?.trigger ?? null,
        expected: 'session-reopen',
        label: 'session-reopen-after-nine-days-idle',
      },
      {
        evaluate: () => maybeCreateMemoryFollowUpTask({
          existingTasks: [],
          life,
          memoryEntries: [memoryFollowUpEntry],
          now,
          sessionId: 'memory-follow-up-sample',
        })?.trigger ?? null,
        expected: 'memory-follow-up',
        label: 'memory-follow-up-after-two-days-with-important-emotion-memory',
      },
      {
        evaluate: () => maybeCreateDigestFollowUpTask({
          existingTasks: [],
          life,
          now,
          relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
          sessions: [createLongWindowCalibrationSample({
            lifeId: life.lifeId,
            messages: [
              {
                content: '我还没想好周会前要不要先和主管同步。',
                createdAt: '2026-04-18T00:00:00.000Z',
                role: 'user',
              },
            ],
            proactiveTasks: [],
            sessionDigest: {
              activeTopics: ['周会'],
              emotionalTone: '紧绷',
              summary: '上次主要在讨论周会压力和预期管理。',
              unresolvedQuestions: ['周会前要不要先和主管同步'],
              updatedAt: '2026-04-18T22:00:00.000Z',
            },
            timelineLabel: 'digest-follow-up-after-twelve-hours-with-unresolved-question',
          }).session],
        })?.trigger ?? null,
        expected: 'digest-follow-up',
        label: 'digest-follow-up-after-twelve-hours-with-unresolved-question',
      },
      {
        evaluate: () => maybeCreateScheduledCheckInTask({
          existingTasks: [],
          life,
          now: new Date('2026-04-19T09:20:00.000Z'),
          sessions: [createLongWindowCalibrationSample({
            lifeId: life.lifeId,
            messages: [
              {
                content: '今天上午已经聊过了。',
                createdAt: '2026-04-19T09:05:00.000Z',
                role: 'user',
              },
            ],
            proactiveTasks: [],
            timelineLabel: 'scheduled-check-in-skips-after-same-slot-user-reply',
          }).session],
        })?.trigger ?? null,
        expected: null,
        label: 'scheduled-check-in-skips-after-same-slot-user-reply',
      },
      {
        evaluate: () => {
          const session = createLongWindowCalibrationSample({
            lifeId: life.lifeId,
            messages: [
              {
                content: '我 20 分钟前刚说完这件事。',
                createdAt: '2026-04-19T08:40:00.000Z',
                role: 'user',
              },
            ],
            proactiveTasks: [],
            timelineLabel: 'scheduled-check-in-skips-after-recent-pre-slot-interaction',
          }).session

          return maybeCreateScheduledCheckInTask({
            existingTasks: [],
            life,
            now: new Date('2026-04-19T09:20:00.000Z'),
            sessions: [session],
          })?.trigger ?? null
        },
        expected: null,
        label: 'scheduled-check-in-skips-after-recent-pre-slot-interaction',
      },
      {
        evaluate: () => maybeCreateTimelineCheckInTask({
          existingTasks: [],
          life,
          memoryEntries: [timelineEntry],
          now,
          relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
          sessionId: null,
        })?.trigger ?? null,
        expected: 'timeline-check-in',
        label: 'timeline-check-in-anniversary-after-one-year',
      },
      {
        evaluate: () => evaluateDueProactiveTask(createProactiveInteractionTask({
          lifeId: life.lifeId,
          nextRunAt: '2026-04-19T09:00:00.000Z',
          reason: '继续检查是否可以做普通时段问候。',
          source: 'scheduled',
          trigger: 'scheduled-check-in',
        }), {
          allLifeTasks: [latestReadyTask],
          life,
          now,
          relationshipState: null,
        }).decision,
        expected: 'blocked',
        label: 'frequency-window-blocks-second-generic-touch-in-less-than-twelve-hours',
      },
      {
        evaluate: () => evaluateDueProactiveTask({
          ...createProactiveInteractionTask({
            lifeId: life.lifeId,
            nextRunAt: '2026-04-19T09:00:00.000Z',
            reason: '昨天排队的一次会话重开。',
            source: 'scheduled',
            trigger: 'session-reopen',
          }),
          createdAt: '2026-04-18T18:00:00.000Z',
          updatedAt: '2026-04-18T18:00:00.000Z',
        }, {
          allLifeTasks: [],
          latestInteractionAt: '2026-04-19T08:40:00.000Z',
          life,
          now,
          relationshipState: null,
        }).decision,
        expected: 'cancelled',
        label: 'new-user-interaction-cancels-stale-reopen-task',
      },
      {
        evaluate: () => {
          const session = createLongWindowCalibrationSample({
            lifeId: life.lifeId,
            messages: [
              {
                content: '上一次互动已经过去两天了。',
                createdAt: '2026-04-17T08:00:00.000Z',
                role: 'user',
              },
            ],
            proactiveTasks: [],
            sessionId: 'reopen-priority-session',
            timelineLabel: 'session-reopen-precedes-generic-slot-touch-after-long-idle',
          }).session

          const sessionReopenTask = maybeCreateSessionReopenTask({
            existingTasks: [],
            life,
            now: new Date('2026-04-19T09:20:00.000Z'),
            sessionId: session.sessionId,
            sessions: [session],
          })
          const scheduledCheckInTask = maybeCreateScheduledCheckInTask({
            existingTasks: sessionReopenTask ? [sessionReopenTask] : [],
            life,
            now: new Date('2026-04-19T09:20:00.000Z'),
            sessionId: session.sessionId,
            sessions: [session],
          })

          return `${sessionReopenTask?.trigger ?? 'none'}|${scheduledCheckInTask?.trigger ?? 'none'}`
        },
        expected: 'session-reopen|none',
        label: 'session-reopen-precedes-generic-slot-touch-after-long-idle',
      },
    ] as const

    for (const sample of samples) {
      expect(sample.evaluate(), sample.label).toBe(sample.expected)
    }
  })
})
