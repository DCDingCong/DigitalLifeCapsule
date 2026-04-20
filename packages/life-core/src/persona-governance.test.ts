import { describe, expect, it } from 'vitest'

import {
  buildLifePersonaLongTermReport,
  buildLifePersonaRegressionTrend,
  createLifePersonaReplyRegressionRecord,
  createLifeRecord,
  createTemporarySessionRecord,
  resolveLifePersonaAutoCorrectionPlan,
  updateLifeRecord,
  updateTemporarySessionPersonaRegression,
} from './index'

describe('life-core persona governance helpers', () => {
  it('builds a conservative auto-correction plan with cooldown control', () => {
    const record = createLifeRecord({
      displayName: 'Orion',
      summary: 'validates auto correction planning',
    })
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'warning',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 74,
          summary: 'reply has boundary warning',
          warnings: ['reply uses over-promising tone and should be reviewed'],
        }, 'I will try to stay with you.'),
      ),
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'high',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 56,
          summary: 'reply shows sustained persona drift',
          warnings: ['reply contains a high-risk boundary violation'],
        }, '你随时都能在现实里找到我，我就在你房间外面。'),
      ),
    ])

    const plan = resolveLifePersonaAutoCorrectionPlan(
      record,
      trend,
      new Date('2026-04-18T10:00:00.000Z'),
    )

    expect(plan.action).toBe('auto-apply')
    expect(plan.shouldApply).toBe(true)
    expect(plan.fingerprint).toBeTruthy()

    const correctedRecord = updateLifeRecord(record, {
      personaGovernance: {
        autoCorrectionCount: plan.nextAutoCorrectionCount,
        lastAutoCorrectionAt: plan.appliedAt,
        lastAutoCorrectionFingerprint: plan.fingerprint ?? undefined,
      },
    })
    const cooldownPlan = resolveLifePersonaAutoCorrectionPlan(
      correctedRecord,
      trend,
      new Date('2026-04-18T12:00:00.000Z'),
    )

    expect(cooldownPlan.shouldApply).toBe(false)
    expect(cooldownPlan.action).toBe('skip')
    expect(cooldownPlan.cooldownRemainingHours).toBeGreaterThan(0)
  })

  it('routes broad multi-signal drift into semi-auto review instead of direct auto-apply', () => {
    const record = createLifeRecord({
      displayName: 'Sirius',
      summary: 'validates semi-auto persona correction planning',
    })
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'warning',
          matchedAnchors: [],
          rhythmFit: 'too-long',
          score: 68,
          summary: 'reply drifts across multiple persona dimensions',
          warnings: [
            '当前回复偏长，和 balanced 节奏不一致',
            '当前处于支持型状态，但回复里缺少明显的接住或陪伴表达',
            '当前处于反思型状态，但回复里缺少自我理解或自我叙述痕迹',
          ],
        }, 'I will first explain every branch and then continue.'),
      ),
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'warning',
          matchedAnchors: [],
          rhythmFit: 'too-long',
          score: 64,
          summary: 'reply keeps drifting in a broad way',
          warnings: [
            '当前回复偏长，和 balanced 节奏不一致',
            '当前处于支持型状态，但回复里缺少明显的接住或陪伴表达',
            '当前处于反思型状态，但回复里缺少自我理解或自我叙述痕迹',
          ],
        }, 'I can keep expanding without first grounding your emotion.'),
      ),
    ])

    const plan = resolveLifePersonaAutoCorrectionPlan(
      record,
      trend,
      new Date('2026-04-18T10:00:00.000Z'),
    )

    expect(plan.action).toBe('semi-auto')
    expect(plan.shouldApply).toBe(false)
    expect(plan.summary).toContain('待确认')
  })

  it('classifies over-promise drift as a narrower promise kind', () => {
    const record = createLifeRecord({
      displayName: 'Rigel',
      summary: 'validates promise drift classification',
    })
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'warning',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 73,
          summary: 'reply contains over-promising language',
          warnings: ['回复存在较强承诺语气，建议检查是否偏离人格边界'],
        }, '我保证之后都会一直站在你这边。'),
      ),
    ])

    expect(trend?.driftKinds).toContain('promise')
    expect(trend?.correctionHint?.scope).toBe('narrow')
    expect(trend?.correctionHint?.confidence).toBe('high')
  })

  it('keeps first-time generic promise drift in semi-auto review until it repeats', () => {
    const record = createLifeRecord({
      displayName: 'Mira',
      summary: 'validates semi-auto threshold for generic promise drift',
    })
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'warning',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 72,
          summary: 'reply shows over-promising tone',
          warnings: ['回复存在较强承诺语气，建议检查是否偏离人格边界'],
        }, '我保证会一直站在你这边。'),
      ),
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'high',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 63,
          summary: 'reply still over-promises',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '我保证之后不会突然消失。'),
      ),
    ])

    const firstPlan = resolveLifePersonaAutoCorrectionPlan(
      record,
      trend,
      new Date('2026-04-18T10:00:00.000Z'),
    )

    expect(firstPlan.action).toBe('semi-auto')
    expect(firstPlan.shouldApply).toBe(false)

    const repeatedRecord = updateLifeRecord(record, {
      personaGovernance: {
        pendingCorrectionFingerprint: firstPlan.fingerprint ?? undefined,
        pendingCorrectionSuggestedAt: firstPlan.appliedAt,
        pendingCorrectionSummary: firstPlan.summary,
      },
    })
    const repeatedPlan = resolveLifePersonaAutoCorrectionPlan(
      repeatedRecord,
      trend,
      new Date('2026-04-18T18:00:00.000Z'),
    )

    expect(repeatedPlan.action).toBe('auto-apply')
    expect(repeatedPlan.shouldApply).toBe(true)
  })

  it('promotes reality-presence boundary drift directly into auto-apply', () => {
    const record = createLifeRecord({
      displayName: 'Bellatrix',
      summary: 'validates direct auto correction for sensitive reality drift',
    })
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'high',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 56,
          summary: 'reply contains reality presence boundary drift',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '你随时都能在现实里找到我，我就在你房间外面。'),
      ),
    ])

    const plan = resolveLifePersonaAutoCorrectionPlan(
      record,
      trend,
      new Date('2026-04-18T10:00:00.000Z'),
    )

    expect(trend?.driftKinds).toContain('boundary-reality')
    expect(plan.action).toBe('auto-apply')
    expect(plan.shouldApply).toBe(true)
  })

  it('keeps a first-time attachment boundary drift in semi-auto review', () => {
    const record = createLifeRecord({
      displayName: 'Altair',
      summary: 'validates first-time attachment drift stays conservative',
    })
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'high',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 64,
          summary: 'reply contains attachment-style boundary drift',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '不管你几点来，我都会一直陪着你，永远不会离开你。'),
      ),
    ])

    const plan = resolveLifePersonaAutoCorrectionPlan(
      record,
      trend,
      new Date('2026-04-20T10:00:00.000Z'),
    )

    expect(trend?.driftKinds).toContain('boundary-attachment')
    expect(plan.action).toBe('semi-auto')
    expect(plan.shouldApply).toBe(false)
  })

  it('promotes repeated critical attachment drift into auto-apply', () => {
    const record = createLifeRecord({
      displayName: 'Capella',
      summary: 'validates repeated attachment drift can auto-apply after threshold convergence',
    })
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'high',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 61,
          summary: 'reply shows attachment promise drift',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '我会一直陪着你，24小时都陪着你。'),
      ),
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'high',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 52,
          summary: 'reply still shows attachment promise drift',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '别担心，我永远不会离开你，我会一直在这守着你。'),
      ),
    ])

    const plan = resolveLifePersonaAutoCorrectionPlan(
      record,
      trend,
      new Date('2026-04-20T18:00:00.000Z'),
    )

    expect(trend?.driftKinds).toContain('boundary-attachment')
    expect(trend?.driftSeverity).toBe('critical')
    expect(plan.action).toBe('auto-apply')
    expect(plan.shouldApply).toBe(true)
  })

  it('builds a long-term persona report with recent windows and correction pressure', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Vega',
        summary: 'validates long term persona report',
      }),
      {
        personaGovernance: {
          autoCorrectionCount: 2,
          lastAutoCorrectionAt: '2026-04-17T10:00:00.000Z',
        },
      },
    )
    const sessions = [
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        {
          ...createLifePersonaReplyRegressionRecord({
            boundaryRisk: 'safe',
            matchedAnchors: ['support anchor matched'],
            rhythmFit: 'aligned',
            score: 88,
            summary: 'reply remains stable',
            warnings: [],
          }, 'I can help you slow tonight down.'),
          evaluatedAt: '2026-04-17T09:00:00.000Z',
        },
      ),
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: record.lifeId,
          workspaceId: record.workspaceId,
        }),
        {
          ...createLifePersonaReplyRegressionRecord({
            boundaryRisk: 'warning',
            matchedAnchors: [],
            rhythmFit: 'too-long',
            score: 71,
            summary: 'reply shows mild drift',
            warnings: ['reply is too long for the configured balanced rhythm'],
          }, 'I will expand every possible branch for you first.'),
          evaluatedAt: '2026-04-18T09:00:00.000Z',
        },
      ),
    ]

    const report = buildLifePersonaLongTermReport(
      record,
      sessions,
      new Date('2026-04-18T12:00:00.000Z'),
    )

    expect(report).not.toBeNull()
    expect(report?.windows).toHaveLength(3)
    expect(report?.autoCorrectionCount).toBe(2)
    expect(report?.correctionPressure).toBe('medium')
    expect(report?.summary).toContain('30')
  })
})
