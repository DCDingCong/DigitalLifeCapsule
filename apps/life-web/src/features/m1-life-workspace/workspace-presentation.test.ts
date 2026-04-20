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
  summarizeWorkspaceProactiveDecisionOverview,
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
      activeTopics: ['recent mood'],
      emotionalTone: 'careful',
      summary: 'Earlier messages were compressed into a digest.',
      unresolvedQuestions: ['Should we revisit that topic later?'],
      updatedAt: '2026-04-18T10:00:00.000Z',
    }

    const badges = resolveWorkspaceSessionBadges(session)
    expect(badges).toHaveLength(3)
    expect(badges.map(badge => badge.tone)).toEqual(['success', 'warning', 'info'])
    expect(badges.every(badge => badge.label.length > 0)).toBe(true)
  })

  it('returns readable relationship stage labels', () => {
    expect(resolveWorkspaceRelationshipStageLabel('repairing').length).toBeGreaterThan(0)
    expect(resolveWorkspaceRelationshipStageLabel('strained').length).toBeGreaterThan(0)
    expect(resolveWorkspaceRelationshipStageLabel(null).length).toBeGreaterThan(0)
  })

  it('builds compact overview summaries for life, user and policy sections', () => {
    expect(summarizeWorkspaceLifeOverview({
      lifeSummary: '',
      personaStateLabel: 'steady support',
      workspaceName: 'default',
    })).toContain('default')

    expect(summarizeWorkspaceUserOverview({
      eventCount: 3,
      relationshipStageLabel: 'repairing',
      relationshipSummary: 'The relationship is being repaired with low pressure follow-up.',
    })).toContain('3')

    expect(summarizeWorkspacePolicyOverview({
      governanceSummary: 'Prefer repair-style follow-up first.',
      pendingTaskCount: 2,
      proactiveEnabled: true,
      recallCandidateCount: 4,
    })).toContain('4')
  })

  it('summarizes blocked proactive decisions so the panel can explain why nothing fired', () => {
    const tasks = [
      {
        ...createProactiveInteractionTask({
          lifeId: 'life-1',
          reason: 'digest follow up',
          source: 'follow-up',
          trigger: 'digest-follow-up',
        }),
        lastPolicyCheckAt: '2026-04-20T10:00:00.000Z',
        lastPolicyDecision: 'Low proactivity delayed the low-priority task.',
        status: 'cancelled' as const,
        updatedAt: '2026-04-20T10:00:00.000Z',
      },
      {
        ...createProactiveInteractionTask({
          lifeId: 'life-1',
          reason: 'timeline check in',
          source: 'scheduled',
          trigger: 'timeline-check-in',
        }),
        lastPolicyCheckAt: '2026-04-20T09:00:00.000Z',
        lastPolicyDecision: 'Frequency guard: a proactive touch already happened in the last 12 hours.',
        status: 'cancelled' as const,
        updatedAt: '2026-04-20T09:00:00.000Z',
      },
    ]

    const summary = summarizeWorkspaceProactiveDecisionOverview(tasks)
    expect(summary).toContain('2')
    expect(summary).toContain('Low proactivity')
  })

  it('returns a running summary when tasks have policy notes but no blockers', () => {
    const tasks = [{
      ...createProactiveInteractionTask({
        lifeId: 'life-1',
        reason: 'memory follow up',
        source: 'follow-up',
        trigger: 'memory-follow-up',
      }),
      lastPolicyCheckAt: '2026-04-20T11:00:00.000Z',
      lastPolicyDecision: 'Passed frequency and stage checks.',
      status: 'ready' as const,
      updatedAt: '2026-04-20T11:00:00.000Z',
    }]

    expect(summarizeWorkspaceProactiveDecisionOverview(tasks)).toContain(
      'Passed frequency and stage checks.',
    )
  })
})
