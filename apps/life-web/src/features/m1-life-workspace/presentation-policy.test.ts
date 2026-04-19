import { createLifeRecord } from '@digital-life-capsule/life-core'
import { createDefaultRelationshipState } from '@digital-life-capsule/life-relationship'
import { describe, expect, it } from 'vitest'

import {
  buildPresentationPolicyPromptGuidance,
  resolveLifePresentationPolicy,
  resolveLifeSpeechAutoPlayDecision,
  splitAssistantReplyWithPresentationPolicy,
} from './presentation-policy'

describe('presentation policy', () => {
  it('keeps repair windows in a softer pacing mode', () => {
    const life = createLifeRecord({
      displayName: 'Policy Life',
      summary: '用于验证表现策略。',
    })
    const policy = resolveLifePresentationPolicy({
      interactionGovernance: {
        allowedProactiveTriggers: ['memory-follow-up'],
        bufferMode: 'repair',
        eventTypes: ['repair-bid'],
        inertiaHours: 12,
        intimacyCap: 'slow',
        irreversibleTraceWeight: 0.3,
        refusalMode: 'soft',
        riskLevel: 'medium',
        summary: '修复窗口中。',
        suppressedProactiveTriggers: ['scheduled-check-in'],
        updatedAt: '2026-04-18T10:00:00.000Z',
      },
      life,
      relationshipState: {
        ...createDefaultRelationshipState({
          lifeId: life.lifeId,
        }),
        stage: 'repairing',
      },
    })

    expect(policy.pacingMode).toBe('repair-soft')
    expect(buildPresentationPolicyPromptGuidance(policy)[0]).toContain('低压承接')
  })

  it('splits hesitant replies into lighter segments', () => {
    const life = createLifeRecord({
      displayName: 'Split Life',
      summary: '用于验证流式分段策略。',
    })
    const policy = resolveLifePresentationPolicy({
      interactionGovernance: {
        allowedProactiveTriggers: ['memory-follow-up'],
        bufferMode: 'boundary',
        eventTypes: ['boundary-test'],
        inertiaHours: 24,
        intimacyCap: 'hold',
        irreversibleTraceWeight: 0.9,
        refusalMode: 'firm',
        riskLevel: 'high',
        summary: '边界窗口中。',
        suppressedProactiveTriggers: ['session-reopen'],
        updatedAt: '2026-04-18T10:00:00.000Z',
      },
      life,
    })

    const slices = splitAssistantReplyWithPresentationPolicy('我在。我们先停在这里，如果你愿意，晚一点再接。', policy)

    expect(policy.pacingMode).toBe('hesitant')
    expect(slices.length).toBeGreaterThan(1)
  })

  it('keeps auto play off by default and suppresses guarded windows', () => {
    const life = createLifeRecord({
      displayName: 'Speech Policy Life',
      summary: '用于验证自动播报策略。',
    })

    const disabledDecision = resolveLifeSpeechAutoPlayDecision({
      autoPlayEnabled: false,
      life,
      selectedLifeActive: true,
      source: 'reply',
    })

    const guardedDecision = resolveLifeSpeechAutoPlayDecision({
      autoPlayEnabled: true,
      interpretationSummary: {
        actionBiases: ['wait-for-user'],
        emotionalImplications: ['guarded'],
        summary: '用户当前更像在忙，且边界感偏高。',
        topHypothesisKinds: ['busy', 'boundary-probing'],
        uncertaintyLevel: 'medium',
        updatedAt: '2026-04-19T10:00:00.000Z',
      },
      life,
      selectedLifeActive: true,
      source: 'reply',
    })

    expect(disabledDecision.shouldAutoPlay).toBe(false)
    expect(disabledDecision.reason).toBe('disabled')
    expect(guardedDecision.shouldAutoPlay).toBe(false)
    expect(guardedDecision.reason).toBe('busy')
  })

  it('allows auto play only for active steady lives and keeps light-delay proactive messages silent', () => {
    const life = createLifeRecord({
      displayName: 'Speech Policy Active Life',
      summary: '用于验证主动消息播报策略。',
    })

    const replyDecision = resolveLifeSpeechAutoPlayDecision({
      autoPlayEnabled: true,
      life,
      selectedLifeActive: true,
      source: 'reply',
    })

    const proactiveDecision = resolveLifeSpeechAutoPlayDecision({
      autoPlayEnabled: true,
      life,
      selectedLifeActive: true,
      source: 'proactive',
      task: {
        attempts: 0,
        createdAt: '2026-04-19T10:00:00.000Z',
        lifeId: life.lifeId,
        maxAttempts: 3,
        nextRunAt: '2026-04-19T10:00:00.000Z',
        reason: '冷启动问候',
        source: 'scheduled',
        status: 'ready',
        taskId: 'task-1',
        trigger: 'cold-start',
        updatedAt: '2026-04-19T10:00:00.000Z',
        urgency: 'low',
      },
    })

    expect(replyDecision.shouldAutoPlay).toBe(true)
    expect(replyDecision.reason).toBe('ok')
    expect(proactiveDecision.shouldAutoPlay).toBe(false)
    expect(proactiveDecision.reason).toBe('light-delay')
  })
})
