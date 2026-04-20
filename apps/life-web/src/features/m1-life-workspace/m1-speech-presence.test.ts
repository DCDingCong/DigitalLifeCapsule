import type { LifePresentationPolicy } from './presentation-policy'
import { describe, expect, it } from 'vitest'
import {
  createLifeSpeechPresenceMemoryEntry,
  resolveLifeSpeechPlaybackPlan,
  resolveLifeSpeechPresenceLabel,
} from './m1-speech-presence'

function createPolicy(
  overrides: Partial<LifePresentationPolicy> = {},
): LifePresentationPolicy {
  return {
    callbackMode: 'light',
    expressionDistance: 'softened',
    imperfectionBudget: 'none',
    pacingMode: 'steady',
    randomnessSeed: 'test',
    ...overrides,
  }
}

describe('m1-speech-presence', () => {
  it('builds a delayed softer playback plan for repair windows', () => {
    const policy = createPolicy({
      callbackMode: 'light',
      pacingMode: 'repair-soft',
    })

    const plan = resolveLifeSpeechPlaybackPlan({
      baseRate: 1,
      policy,
      source: 'proactive',
    })

    expect(plan.delayMs).toBe(400)
    expect(plan.rate).toBeCloseTo(0.92, 5)
    expect(plan.presenceLabel).toBe('repair-soft')
  })

  it('labels guarded windows as quiet presence', () => {
    const label = resolveLifeSpeechPresenceLabel(createPolicy({
      callbackMode: 'none',
      pacingMode: 'hesitant',
    }))

    expect(label).toBe('quiet-watch')
  })

  it('creates short-term speech presence memories only for proactive or non-steady playback', () => {
    const proactiveEntry = createLifeSpeechPresenceMemoryEntry({
      lifeId: 'life-1',
      plan: {
        delayMs: 1200,
        presenceLabel: 'light-presence',
        rate: 0.96,
      },
      policy: createPolicy({
        pacingMode: 'light-delay',
      }),
      source: 'proactive',
      sourceSessionId: 'session-1',
      text: 'I just wanted to check in lightly.',
    })

    const steadyReplyEntry = createLifeSpeechPresenceMemoryEntry({
      lifeId: 'life-1',
      plan: {
        delayMs: 0,
        presenceLabel: 'steady-company',
        rate: 1,
      },
      policy: createPolicy(),
      source: 'reply',
      sourceSessionId: 'session-2',
      text: 'Normal reply playback.',
    })

    expect(proactiveEntry).not.toBeNull()
    expect(proactiveEntry?.kind).toBe('relationship')
    expect(proactiveEntry?.summary).toContain('light-presence')
    expect(steadyReplyEntry).toBeNull()
  })
})
