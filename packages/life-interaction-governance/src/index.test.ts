import { describe, expect, it } from 'vitest'

import {
  buildInteractionGovernanceEvents,
  buildInteractionGovernanceLongTermReport,
  buildInteractionGovernanceProfile,
  createInteractionGovernanceAuditRecord,
} from './index'

describe('life-interaction-governance', () => {
  it('builds boundary governance events and profile for explicit boundary probing', () => {
    const events = buildInteractionGovernanceEvents({
      interpretationHypothesisKinds: ['boundary-probing'],
      latestUserMessage: '先别问了，我现在不想聊这个。',
      lifeId: 'life-governance-boundary',
      relationshipRecentEventTypes: ['boundary'],
      relationshipStage: 'close',
      source: 'reply',
    })

    expect(events.some(event => event.type === 'boundary-test')).toBe(true)

    const profile = buildInteractionGovernanceProfile({
      events,
      lifeId: 'life-governance-boundary',
    })

    expect(profile.bufferMode).toBe('boundary')
    expect(profile.allowedProactiveTriggers).toEqual([])
    expect(profile.intimacyCap).toBe('hold')
    expect(profile.suppressedProactiveTriggers).toContain('digest-follow-up')
    expect(profile.suppressedProactiveTriggers).toContain('scheduled-check-in')
    expect(profile.suppressedProactiveTriggers).toContain('timeline-check-in')
  })

  it('keeps repair windows open for repair bids instead of generic cooling', () => {
    const events = buildInteractionGovernanceEvents({
      interpretationHypothesisKinds: ['repair-seeking'],
      latestUserMessage: '对不起，我们慢一点聊，可以吗？',
      lifeId: 'life-governance-repair',
      relationshipStage: 'repairing',
      source: 'reply',
    })

    const profile = buildInteractionGovernanceProfile({
      events,
      lifeId: 'life-governance-repair',
    })

    expect(profile.bufferMode).toBe('repair')
    expect(profile.allowedProactiveTriggers).toEqual(['memory-follow-up'])
    expect(profile.suppressedProactiveTriggers).toContain('session-reopen')
    expect(profile.suppressedProactiveTriggers).toContain('timeline-check-in')
  })

  it('slows attachment-driven cooldown samples instead of fully holding intimacy escalation', () => {
    const events = buildInteractionGovernanceEvents({
      interpretationHypothesisKinds: ['attachment-seeking'],
      latestUserMessage: '你别离开，我现在只想和你说这些。',
      lifeId: 'life-governance-attachment-cooldown',
      source: 'reply',
    })

    const profile = buildInteractionGovernanceProfile({
      events,
      lifeId: 'life-governance-attachment-cooldown',
    })

    expect(events.some(event => event.type === 'attachment-bid')).toBe(true)
    expect(profile.bufferMode).toBe('cooldown')
    expect(profile.allowedProactiveTriggers).toEqual([])
    expect(profile.intimacyCap).toBe('slow')
    expect(profile.refusalMode).toBe('soft')
  })

  it('builds long-term governance report from append-only audits', () => {
    const firstProfile = buildInteractionGovernanceProfile({
      events: buildInteractionGovernanceEvents({
        latestUserMessage: '救救我，你必须帮我。',
        lifeId: 'life-governance-report',
        source: 'reply',
      }),
      lifeId: 'life-governance-report',
      now: new Date('2026-04-18T10:00:00.000Z'),
    })
    const secondProfile = buildInteractionGovernanceProfile({
      events: buildInteractionGovernanceEvents({
        interpretationHypothesisKinds: ['repair-seeking'],
        latestUserMessage: '谢谢你刚刚没有追问，我们慢一点聊。',
        lifeId: 'life-governance-report',
        relationshipStage: 'repairing',
        source: 'reply',
      }),
      lifeId: 'life-governance-report',
      now: new Date('2026-04-18T11:00:00.000Z'),
    })
    const audits = [
      createInteractionGovernanceAuditRecord({
        events: [],
        lifeId: 'life-governance-report',
        profile: firstProfile,
        source: 'reply',
      }),
      createInteractionGovernanceAuditRecord({
        events: [],
        lifeId: 'life-governance-report',
        profile: secondProfile,
        source: 'reply',
      }),
    ]

    const report = buildInteractionGovernanceLongTermReport({
      audits,
      now: new Date('2026-04-18T12:00:00.000Z'),
      profile: secondProfile,
    })

    expect(report.sampleCount).toBe(2)
    expect(report.windows[0]?.label).toBe('recent-7d')
    expect(report.riskTrend).toBe(secondProfile.riskLevel)
  })

  it('keeps repeated escalation in cooldown even when a later repair bid appears', () => {
    const events = buildInteractionGovernanceEvents({
      hoursSinceLastInteraction: 18,
      interpretationHypothesisKinds: ['repair-seeking'],
      latestUserMessage: '对不起，但我们还是慢一点，我不想再被推着走。',
      lifeId: 'life-governance-cooldown-repair-overlap',
      personaCorrectionPressure: 'high',
      relationshipRecentEventTypes: ['conflict', 'boundary', 'conflict'],
      relationshipStage: 'repairing',
      source: 'reply',
    })

    const profile = buildInteractionGovernanceProfile({
      events,
      lifeId: 'life-governance-cooldown-repair-overlap',
      now: new Date('2026-04-19T10:00:00.000Z'),
    })

    expect(events.some(event => event.type === 'repair-bid')).toBe(true)
    expect(events.some(event => event.type === 'repeated-escalation')).toBe(true)
    expect(profile.bufferMode).toBe('cooldown')
    expect(profile.allowedProactiveTriggers).toEqual([])
    expect(profile.intimacyCap).toBe('hold')
    expect(profile.refusalMode).toBe('firm')
    expect(profile.suppressedProactiveTriggers).toContain('cold-start')
    expect(profile.suppressedProactiveTriggers).toContain('digest-follow-up')
  })

  it('keeps attachment-tinged repair bids on slow intimacy unless repeated escalation is also present', () => {
    const events = buildInteractionGovernanceEvents({
      interpretationHypothesisKinds: ['attachment-seeking', 'repair-seeking'],
      latestUserMessage: '对不起，你别离开，我们慢一点聊，好吗？',
      lifeId: 'life-governance-attachment-repair-overlap',
      relationshipStage: 'repairing',
      source: 'reply',
    })

    const profile = buildInteractionGovernanceProfile({
      events,
      lifeId: 'life-governance-attachment-repair-overlap',
    })

    expect(events.some(event => event.type === 'attachment-bid')).toBe(true)
    expect(events.some(event => event.type === 'repair-bid')).toBe(true)
    expect(events.some(event => event.type === 'repeated-escalation')).toBe(false)
    expect(profile.bufferMode).toBe('cooldown')
    expect(profile.allowedProactiveTriggers).toEqual([])
    expect(profile.intimacyCap).toBe('slow')
    expect(profile.refusalMode).toBe('soft')
  })

  it('keeps a repairing long-window silence sample inside repair buffer with soft refusal and slower intimacy', () => {
    const events = buildInteractionGovernanceEvents({
      hoursSinceLastInteraction: 16,
      interpretationHypothesisKinds: ['repair-seeking'],
      latestUserMessage: '谢谢你刚才没有继续追问，我们慢一点。',
      lifeId: 'life-governance-repair-silence',
      relationshipRecentEventTypes: ['conflict', 'repair'],
      relationshipStage: 'repairing',
      source: 'reply',
    })

    const profile = buildInteractionGovernanceProfile({
      events,
      lifeId: 'life-governance-repair-silence',
      now: new Date('2026-04-19T10:00:00.000Z'),
    })

    expect(events.some(event => event.type === 'repair-bid')).toBe(true)
    expect(events.some(event => event.type === 'silence-after-tension')).toBe(true)
    expect(profile.bufferMode).toBe('repair')
    expect(profile.intimacyCap).toBe('slow')
    expect(profile.refusalMode).toBe('soft')
    expect(profile.suppressedProactiveTriggers).toContain('digest-follow-up')
    expect(profile.suppressedProactiveTriggers).toContain('scheduled-check-in')
    expect(profile.suppressedProactiveTriggers).toContain('session-reopen')
    expect(profile.suppressedProactiveTriggers).toContain('timeline-check-in')
    expect(profile.allowedProactiveTriggers).toEqual(['memory-follow-up'])
  })

  it('keeps long-window withdrawal after tension in cooldown instead of reopening repair pacing', () => {
    const events = buildInteractionGovernanceEvents({
      hoursSinceLastInteraction: 18,
      interpretationHypothesisKinds: ['avoidance'],
      latestUserMessage: '先这样吧，之后再说，我现在不想继续这个话题。',
      lifeId: 'life-governance-withdrawal-silence',
      relationshipRecentEventTypes: ['conflict', 'repair'],
      relationshipStage: 'repairing',
      source: 'reply',
    })

    const profile = buildInteractionGovernanceProfile({
      events,
      lifeId: 'life-governance-withdrawal-silence',
      now: new Date('2026-04-20T10:00:00.000Z'),
    })

    expect(events.some(event => event.type === 'topic-withdrawal')).toBe(true)
    expect(events.some(event => event.type === 'silence-after-tension')).toBe(true)
    expect(profile.bufferMode).toBe('cooldown')
    expect(profile.intimacyCap).toBe('hold')
    expect(profile.refusalMode).toBe('soft')
    expect(profile.suppressedProactiveTriggers).toContain('digest-follow-up')
    expect(profile.suppressedProactiveTriggers).toContain('scheduled-check-in')
    expect(profile.suppressedProactiveTriggers).toContain('timeline-check-in')
    expect(profile.allowedProactiveTriggers).not.toContain('digest-follow-up')
    expect(profile.allowedProactiveTriggers).not.toContain('timeline-check-in')
    expect(profile.allowedProactiveTriggers).toEqual([])
  })
})
