import {
  createProactiveInteractionTask,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import { describe, expect, it } from 'vitest'

import {
  countPendingWorkspaceProactiveTasks,
  resolveWorkspaceRelationshipStageLabel,
  resolveWorkspaceSessionBadges,
  summarizeWorkspaceLifeOverview,
  summarizeWorkspacePolicyOverview,
  summarizeWorkspaceUserOverview,
} from './workspace-presentation'

describe('workspace-presentation', () => {
  it('counts only queued, ready and running proactive tasks as pending', () => {
    const tasks = [
      createProactiveInteractionTask({
        lifeId: 'life-1',
        reason: 'queued',
        source: 'scheduled',
        trigger: 'scheduled-check-in',
      }),
      {
        ...createProactiveInteractionTask({
          lifeId: 'life-1',
          reason: 'ready',
          source: 'scheduled',
          trigger: 'scheduled-check-in',
        }),
        status: 'ready' as const,
      },
      {
        ...createProactiveInteractionTask({
          lifeId: 'life-1',
          reason: 'done',
          source: 'scheduled',
          trigger: 'scheduled-check-in',
        }),
        status: 'completed' as const,
      },
    ]

    expect(countPendingWorkspaceProactiveTasks(tasks)).toBe(2)
  })

  it('builds compact session badges for proactive, interrupted and digested sessions', () => {
    const session = createTemporarySessionRecord({
      lifeId: 'life-1',
      workspaceId: 'workspace-1',
    })
    session.messages.push(createTemporarySessionMessage({
      content: 'follow up',
      deliverySource: 'follow-up',
      role: 'assistant',
      streamStatus: 'interrupted',
    }))
    session.sessionDigest = {
      activeTopics: ['近期情绪'],
      emotionalTone: '谨慎',
      summary: '较早对话已压缩为摘要。',
      unresolvedQuestions: ['要不要继续复盘'],
      updatedAt: '2026-04-18T10:00:00.000Z',
    }

    expect(resolveWorkspaceSessionBadges(session)).toEqual([
      { label: '记忆跟进', tone: 'success' },
      { label: '已中断', tone: 'warning' },
      { label: '已摘要', tone: 'info' },
    ])
  })

  it('returns readable relationship stage labels', () => {
    expect(resolveWorkspaceRelationshipStageLabel('repairing')).toBe('修复中')
    expect(resolveWorkspaceRelationshipStageLabel('strained')).toBe('紧张')
    expect(resolveWorkspaceRelationshipStageLabel(null)).toBe('建立中')
  })

  it('builds compact overview summaries for life, user and policy sections', () => {
    expect(summarizeWorkspaceLifeOverview({
      lifeSummary: '',
      personaStateLabel: '克制支持态',
      workspaceName: '默认空间',
    })).toBe('当前数字生命正在 默认空间 中以克制支持态运行。')

    expect(summarizeWorkspaceUserOverview({
      eventCount: 3,
      relationshipStageLabel: '修复中',
      relationshipSummary: '当前以低压修复为主。',
    })).toBe('当前与用户的关系处于修复中，累计 3 次关系事件。 当前以低压修复为主。')

    expect(summarizeWorkspacePolicyOverview({
      governanceSummary: '治理层要求优先修复型跟进。',
      pendingTaskCount: 2,
      proactiveEnabled: true,
      recallCandidateCount: 4,
    })).toBe('主动策略已启用，当前有 2 条待处理主动任务。治理层要求优先修复型跟进，本轮命中 4 条记忆提示。')
  })
})
