import { describe, expect, it } from 'vitest'

import {
  applyInterpretationCounterEvidence,
  applyInterpretationDecay,
  buildInterpretationResult,
  createDefaultUserInteractionBaseline,
  createInterpretationAuditRecord,
  updateUserInteractionBaseline,
} from './index'

describe('life-interpretation', () => {
  it('keeps multiple hypotheses instead of locking a single explanation', () => {
    const baseline = createDefaultUserInteractionBaseline('life-interpretation')
    const result = buildInterpretationResult({
      baseline,
      latestText: '对不起，我们慢一点聊，我现在有点累。',
      lifeId: 'life-interpretation',
      relationshipStage: 'repairing',
    })

    expect(result.topHypotheses.length).toBeGreaterThan(1)
    expect(result.topHypotheses[0]?.kind).toBe('repair-seeking')
    expect(result.actionBiases).toContain('offer-repair')
  })

  it('updates user baseline with reply delay and behavior signals', () => {
    const baseline = createDefaultUserInteractionBaseline('life-baseline')
    const nextBaseline = updateUserInteractionBaseline(baseline, {
      activeHour: 21,
      boundaryProbe: true,
      repairBid: false,
      replyDelayHours: 6,
      unreadThenReply: true,
    })

    expect(nextBaseline.sampleCount).toBe(1)
    expect(nextBaseline.activeHourBuckets).toContain(21)
    expect(nextBaseline.averageReplyDelayHours).toBeGreaterThanOrEqual(0)
    expect(nextBaseline.boundaryProbeFrequency).toBeGreaterThan(0)
  })

  it('applies decay and counter-evidence without dropping the result shape', () => {
    const result = buildInterpretationResult({
      latestText: '算了，先这样吧。',
      lifeId: 'life-decay',
      recentRelationshipEventTypes: ['withdrawal'],
    })
    const decayedResult = applyInterpretationDecay(result, 24)
    const repairedResult = applyInterpretationCounterEvidence({
      contradictorySignals: ['user-replied-warmly-after-delay'],
      result: decayedResult,
    })
    const audit = createInterpretationAuditRecord({
      lifeId: 'life-decay',
      result: repairedResult,
      source: 'reply',
    })

    expect(decayedResult.topHypotheses[0]?.confidence).toBeLessThanOrEqual(result.topHypotheses[0]?.confidence ?? 1)
    expect(repairedResult.topHypotheses.length).toBeGreaterThan(0)
    expect(audit.result.summary.length).toBeGreaterThan(0)
  })

  it('does not let repairing context override an explicit busy signal across long-window delays', () => {
    const baseline = createDefaultUserInteractionBaseline('life-busy-boundary')
    const weightedBaseline = updateUserInteractionBaseline(baseline, {
      now: new Date('2026-04-10T09:00:00.000Z'),
      replyDelayHours: 18,
      unreadThenReply: true,
    })
    const result = buildInterpretationResult({
      baseline: weightedBaseline,
      latestText: '我在忙，晚点再回你，先去处理一下。',
      lifeId: 'life-busy-boundary',
      relationshipStage: 'repairing',
      recentRelationshipEventTypes: ['repair'],
    })

    expect(result.topHypotheses[0]?.kind).toBe('busy')
    expect(result.topHypotheses.map(hypothesis => hypothesis.kind)).toContain('repair-seeking')
    expect(result.actionBiases).toContain('wait-softly')
  })

  it('keeps explicit boundary signals ahead of low-signal fallbacks in long-window samples', () => {
    const result = buildInterpretationResult({
      latestText: '别再问了，我现在不想聊这个。',
      lifeId: 'life-boundary-signal',
      recentRelationshipEventTypes: ['withdrawal'],
    })

    expect(result.topHypotheses[0]?.kind).toBe('boundary-probing')
    expect(result.topHypotheses.map(hypothesis => hypothesis.kind)).toContain('avoidance')
    expect(result.actionBiases).toContain('hold-boundary')
    expect(result.actionBiases).not.toContain('observe-first')
  })

  it('keeps long-window busy deferrals ahead of generic avoidance when there is no explicit withdrawal signal', () => {
    const baseline = updateUserInteractionBaseline(
      createDefaultUserInteractionBaseline('life-busy-deferral'),
      {
        now: new Date('2026-04-19T09:00:00.000Z'),
        replyDelayHours: 16,
        unreadThenReply: true,
      },
    )
    const result = buildInterpretationResult({
      baseline,
      latestText: '这两天一直在开会，忙完再说，先这样，我不是故意晾着你。',
      lifeId: 'life-busy-deferral',
    })

    expect(result.topHypotheses[0]?.kind).toBe('busy')
    expect(result.topHypotheses.map(hypothesis => hypothesis.kind)).toContain('avoidance')
    expect(result.actionBiases).toContain('wait-softly')
  })

  it('keeps explicit boundary stop-signals ahead of busy explanations in mixed long-window samples', () => {
    const result = buildInterpretationResult({
      latestText: '我在忙，先别追着问这个，晚点再说。',
      lifeId: 'life-boundary-busy-mixed',
      recentRelationshipEventTypes: ['withdrawal'],
    })

    expect(result.topHypotheses[0]?.kind).toBe('boundary-probing')
    expect(result.topHypotheses.map(hypothesis => hypothesis.kind)).toContain('busy')
    expect(result.actionBiases).toContain('hold-boundary')
  })
})
