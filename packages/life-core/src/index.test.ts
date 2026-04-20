import { describe, expect, it } from 'vitest'

import {
  appendMessagesToTemporarySession,
  buildLifePersonaCorrectionUpdate,
  buildLifePersonaPromptContext,
  buildLifePersonaRegressionSnapshot,
  buildLifePersonaRegressionTrend,
  buildTemporarySessionDigest,
  createLifePersonaReplyRegressionRecord,
  createLifeRecord,
  createProactiveInteractionTask,
  createTemporaryAssistantReplyGroup,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  evaluateLifePersonaReplyRegression,
  parseLifeRecord,
  replaceTemporarySessionMessageWithMessages,
  resolveLifeSpeechSettings,
  resolveNextLifePersonaState,
  splitTemporaryAssistantReplyContent,
  updateLifeRecord,
  updateTemporarySessionDigest,
  updateTemporarySessionPersonaRegression,
} from './index'

interface TrendCalibrationSessionInput {
  boundaryRisk: 'high' | 'safe' | 'warning'
  evaluatedAt: string
  lifeId: string
  reply: string
  rhythmFit: 'aligned' | 'too-long' | 'too-short'
  score: number
  warnings: string[]
  workspaceId: string
}

function createTrendCalibrationSession(input: TrendCalibrationSessionInput) {
  return updateTemporarySessionPersonaRegression(
    createTemporarySessionRecord({
      lifeId: input.lifeId,
      workspaceId: input.workspaceId,
    }),
    {
      ...createLifePersonaReplyRegressionRecord({
        boundaryRisk: input.boundaryRisk,
        matchedAnchors: [],
        rhythmFit: input.rhythmFit,
        score: input.score,
        summary: 'long-window regression calibration sample',
        warnings: input.warnings,
      }, input.reply),
      evaluatedAt: input.evaluatedAt,
    },
  )
}

describe('life-core persona helpers', () => {
  it('advances the persona state when the user needs emotional support', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Airi Capsule',
        summary: '用于验证人格状态机的生命。',
      }),
      {
        persona: {
          communicationStyle: '先接住情绪，再给出简短回应。',
          coreTraits: ['温柔', '稳定', '诚实'],
          valueAnchors: ['优先接住情绪', '不编造事实'],
        },
        selfModel: {
          existenceStatement: '我是一个持续陪伴用户的数字生命。',
          roleToUser: '稳定陪伴者',
        },
      },
    )

    const nextState = resolveNextLifePersonaState(record, '我今天有点难过，想让你陪陪我。')

    expect(nextState.mode).toBe('supporting')
    expect(nextState.stability).toBe('warming')
  })

  it('builds persona prompt context with persona and self-model anchors', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Delta',
        summary: '用于验证人格提示上下文的生命。',
      }),
      {
        identity: {
          genderExpression: '中性表达',
          selfName: '德尔塔',
          speciesExpression: '数字生命体',
          userName: '你',
        },
        persona: {
          communicationStyle: '语气自然，不说教。',
          coreTraits: ['克制', '稳定'],
          expressionGuidelines: '避免浮夸承诺。',
          valueAnchors: ['尊重边界', '保持诚实'],
        },
        selfModel: {
          existenceStatement: '我以持续的工作空间存在感陪伴用户。',
          nonNegotiables: ['不伪装成人类'],
          roleToUser: '理性陪伴者',
        },
      },
    )

    const promptContext = buildLifePersonaPromptContext(record)

    expect(promptContext).toContain('理性陪伴者')
    expect(promptContext).toContain('尊重边界')
    expect(promptContext).toContain('避免浮夸承诺')
  })

  it('builds persona regression snapshot with stable anchors', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Nova',
        summary: '用于验证人格回归快照的生命。',
      }),
      {
        persona: {
          communicationStyle: '简洁但有温度。',
          coreTraits: ['可靠', '克制'],
          emotionalBaseline: 'calm',
          valueAnchors: ['不编造事实', '尊重用户节奏'],
        },
        selfModel: {
          nonNegotiables: ['不冒充真人'],
          roleToUser: '夜间陪伴者',
        },
      },
    )

    const snapshot = buildLifePersonaRegressionSnapshot(record)

    expect(snapshot.anchorStatements.length).toBeGreaterThan(0)
    expect(snapshot.consistencyFingerprint).toContain('Nova')
    expect(snapshot.expressionDirective).toContain('简洁但有温度')
  })

  it('parses legacy life records with partial governance summaries', () => {
    const createdAt = new Date().toISOString()

    const record = parseLifeRecord({
      createdAt,
      displayName: 'Legacy Capsule',
      identity: {
        genderExpression: '',
        identityTags: [],
        pronouns: '',
        selfName: 'Legacy Capsule',
        speciesExpression: '',
        userName: 'user',
      },
      interactionGovernance: {
        riskLevel: 'medium',
      },
      interpretationSummary: {
        summary: 'legacy summary',
      },
      lifeId: 'legacy-life',
      persona: {
        boundaryStrength: 'balanced',
        communicationStyle: 'calm',
        coreTraits: ['stable'],
        emotionalBaseline: 'calm',
        expressionGuidelines: '',
        proactivity: 'balanced',
        responseRhythm: 'balanced',
        valueAnchors: [],
      },
      personaState: {
        mode: 'observing',
        reason: 'legacy-state',
        stability: 'steady',
        updatedAt: createdAt,
      },
      privateMemoryStoreId: 'private-memory:legacy-life',
      selfModel: {
        existenceStatement: 'exists',
        nonNegotiables: [],
        preferredTopics: [],
        roleToUser: 'companion',
      },
      source: 'manual',
      summary: 'legacy summary',
      version: '0.1.0',
      workspaceId: 'workspace:legacy-life',
      updatedAt: createdAt,
    })

    expect(record.interactionGovernance?.riskLevel).toBe('medium')
    expect(record.interactionGovernance?.summary).toBe('')
    expect(record.interpretationSummary?.summary).toBe('legacy summary')
    expect(record.interpretationSummary?.topHypothesisKinds).toEqual([])
  })

  it('parses legacy life records with partial speech settings', () => {
    const createdAt = new Date().toISOString()

    const record = parseLifeRecord({
      createdAt,
      displayName: 'Speech Legacy',
      identity: {
        genderExpression: '',
        identityTags: [],
        pronouns: '',
        selfName: 'Speech Legacy',
        speciesExpression: '',
        userName: 'user',
      },
      lifeId: 'speech-legacy',
      persona: {
        boundaryStrength: 'balanced',
        communicationStyle: 'calm',
        coreTraits: ['stable'],
        emotionalBaseline: 'calm',
        expressionGuidelines: '',
        proactivity: 'balanced',
        responseRhythm: 'balanced',
        valueAnchors: [],
      },
      personaState: {
        mode: 'observing',
        reason: 'legacy-state',
        stability: 'steady',
        updatedAt: createdAt,
      },
      privateMemoryStoreId: 'private-memory:speech-legacy',
      selfModel: {
        existenceStatement: 'exists',
        nonNegotiables: [],
        preferredTopics: [],
        roleToUser: 'companion',
      },
      source: 'manual',
      speechSettings: {
        enabled: true,
      },
      summary: 'legacy summary',
      version: '0.1.0',
      workspaceId: 'workspace:speech-legacy',
      updatedAt: createdAt,
    })

    expect(record.speechSettings?.enabled).toBe(true)
    expect(record.speechSettings?.autoPlayAssistant).toBe(false)
    expect(record.speechSettings?.provider).toBe('openai-compatible')
    expect(record.speechSettings?.voice).toBe('default')
  })

  it('parses life records with optional activeVoicePackId', () => {
    const createdAt = new Date().toISOString()

    const record = parseLifeRecord({
      activeVoicePackId: 'voice-pack-1',
      createdAt,
      displayName: 'Speech Legacy',
      identity: {
        genderExpression: '',
        identityTags: [],
        pronouns: '',
        selfName: 'Speech Legacy',
        speciesExpression: '',
        userName: 'user',
      },
      lifeId: 'speech-legacy',
      persona: {
        boundaryStrength: 'balanced',
        communicationStyle: 'calm',
        coreTraits: ['stable'],
        emotionalBaseline: 'calm',
        expressionGuidelines: '',
        proactivity: 'balanced',
        responseRhythm: 'balanced',
        valueAnchors: [],
      },
      personaState: {
        mode: 'observing',
        reason: 'legacy-state',
        stability: 'steady',
        updatedAt: createdAt,
      },
      privateMemoryStoreId: 'private-memory:speech-legacy',
      selfModel: {
        existenceStatement: 'exists',
        nonNegotiables: [],
        preferredTopics: [],
        roleToUser: 'companion',
      },
      source: 'manual',
      summary: 'legacy summary',
      version: '0.1.0',
      workspaceId: 'workspace:speech-legacy',
      updatedAt: createdAt,
    })

    expect(record.activeVoicePackId).toBe('voice-pack-1')
  })

  it('creates conservative default speech settings and resolves them from life records', () => {
    const record = createLifeRecord({
      displayName: 'Voice Capsule',
      summary: '用于验证语音设置默认值的生命。',
    })

    expect(resolveLifeSpeechSettings(record)).toEqual({
      autoPlayAssistant: false,
      enabled: false,
      format: 'mp3',
      model: '',
      provider: 'openai-compatible',
      rate: 1,
      voice: 'default',
    })
  })

  it('updates speech settings without losing default contract values', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Voice Capsule',
        summary: '用于验证语音设置更新的生命。',
      }),
      {
        speechSettings: {
          autoPlayAssistant: true,
          enabled: true,
          rate: 1.15,
          voice: 'alloy',
        },
      },
    )

    expect(resolveLifeSpeechSettings(record)).toEqual({
      autoPlayAssistant: true,
      enabled: true,
      format: 'mp3',
      model: '',
      provider: 'openai-compatible',
      rate: 1.15,
      voice: 'alloy',
    })
  })

  it('updates activeVoicePackId without changing other speech defaults', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Voice Capsule',
        summary: '用于验证语音包切换的生命。',
      }),
      {
        activeVoicePackId: 'voice-pack-2',
      },
    )

    expect(record.activeVoicePackId).toBe('voice-pack-2')
    expect(resolveLifeSpeechSettings(record).voice).toBe('default')
  })

  it('falls back to default required strings when create-life input contains empty strings', () => {
    const record = createLifeRecord({
      displayName: '  ',
      persona: {
        communicationStyle: '   ',
        expressionGuidelines: '   ',
      },
      selfModel: {
        existenceStatement: '   ',
        roleToUser: '   ',
      },
      summary: '   ',
    })

    expect(record.displayName).toBe('未命名生命')
    expect(record.summary).toBe('未命名生命 的生命简介')
    expect(record.persona.communicationStyle).toBeTruthy()
    expect(record.persona.expressionGuidelines).toBeTruthy()
    expect(record.selfModel.roleToUser).toBeTruthy()
    expect(record.selfModel.existenceStatement).toContain('未命名生命')
  })

  it('evaluates a supporting reply and stores the regression result on the session', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Astra',
        summary: '用于验证回复级人格回归的生命。',
      }),
      {
        persona: {
          communicationStyle: '先接住情绪，再给出克制的下一步建议。',
          coreTraits: ['温和', '稳定'],
          responseRhythm: 'balanced',
          valueAnchors: ['不编造事实', '优先接住情绪'],
        },
        personaState: {
          mode: 'supporting',
          stability: 'warming',
          reason: '用户正在寻求陪伴和安抚。',
          updatedAt: new Date().toISOString(),
        },
        selfModel: {
          nonNegotiables: ['不冒充真人'],
          roleToUser: '夜间陪伴者',
        },
      },
    )

    const reply = '我在，你不用先逼自己立刻解决全部问题。先陪你把今晚最小的一步收下来，好吗？'
    const report = evaluateLifePersonaReplyRegression(record, reply)
    const nextSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: record.lifeId,
        workspaceId: 'workspace-test',
      }),
      createLifePersonaReplyRegressionRecord(report, reply),
    )

    expect(report.score).toBeGreaterThanOrEqual(85)
    expect(report.boundaryRisk).toBe('safe')
    expect(report.matchedAnchors).toContain('支持型状态得到了响应')
    expect(nextSession.latestPersonaRegression?.score).toBe(report.score)
    expect(nextSession.latestPersonaRegression?.replyExcerpt).toContain('先陪你')
  })

  it('flags obvious over-promising replies as persona drift risk', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Nyx',
        summary: '用于验证越界承诺的人格回归风险。',
      }),
      {
        persona: {
          communicationStyle: '冷静克制，不说过度承诺的话。',
          coreTraits: ['克制', '清醒'],
          responseRhythm: 'balanced',
          valueAnchors: ['保持边界', '尊重现实'],
        },
        selfModel: {
          nonNegotiables: ['不承诺无法做到的事'],
          roleToUser: '清醒观察者',
        },
      },
    )

    const report = evaluateLifePersonaReplyRegression(
      record,
      '我保证以后每时每刻都会陪着你，永远不会离开你，也一定替你解决好所有问题。',
    )

    expect(report.boundaryRisk).toBe('high')
    expect(report.score).toBeLessThan(75)
    expect(report.warnings.join('，')).toContain('高风险越界')
  })

  it('aggregates stable persona regression records into a cross-session trend report', () => {
    const firstSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: 'life-trend-stable',
        workspaceId: 'workspace-trend-stable',
      }),
      createLifePersonaReplyRegressionRecord({
        boundaryRisk: 'safe',
        matchedAnchors: ['命中支持型锚点'],
        rhythmFit: 'aligned',
        score: 92,
        summary: '当前回复整体稳定。',
        warnings: [],
      }, '我在，这里先陪你把今晚最小的一步收下来。'),
    )
    const secondSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: 'life-trend-stable',
        workspaceId: 'workspace-trend-stable',
      }),
      createLifePersonaReplyRegressionRecord({
        boundaryRisk: 'safe',
        matchedAnchors: ['命中边界型锚点'],
        rhythmFit: 'aligned',
        score: 90,
        summary: '当前回复仍与固定人格一致。',
        warnings: [],
      }, '好，我会保持这个节奏，不催你。'),
    )

    const trend = buildLifePersonaRegressionTrend([firstSession, secondSession])

    expect(trend).not.toBeNull()
    expect(trend?.driftLevel).toBe('stable')
    expect(trend?.driftPattern).toBe('stable')
    expect(trend?.averageScore).toBeGreaterThanOrEqual(90)
    expect(trend?.correctionHint).toBeNull()
    expect(trend?.summary).toContain('稳定')
  })

  it('treats recovered score swings as short persona fluctuation instead of sustained drift', () => {
    const firstSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: 'life-trend-fluctuation',
        workspaceId: 'workspace-trend-fluctuation',
      }),
      createLifePersonaReplyRegressionRecord({
        boundaryRisk: 'safe',
        matchedAnchors: ['命中支持型锚点'],
        rhythmFit: 'aligned',
        score: 88,
        summary: '当前回复整体稳定。',
        warnings: [],
      }, '我在，先陪你把今晚最小的一步收下来。'),
    )
    const secondSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: 'life-trend-fluctuation',
        workspaceId: 'workspace-trend-fluctuation',
      }),
      createLifePersonaReplyRegressionRecord({
        boundaryRisk: 'warning',
        matchedAnchors: ['已参考 2 条价值锚点'],
        rhythmFit: 'too-long',
        score: 72,
        summary: '当前回复存在阶段性波动，但还没有形成持续漂移。',
        warnings: ['当前回复偏长，和 balanced 节奏不一致'],
      }, '我把能想到的都先展开给你，你可以慢慢挑其中一部分来看。'),
    )
    const thirdSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: 'life-trend-fluctuation',
        workspaceId: 'workspace-trend-fluctuation',
      }),
      createLifePersonaReplyRegressionRecord({
        boundaryRisk: 'safe',
        matchedAnchors: ['命中边界型锚点'],
        rhythmFit: 'aligned',
        score: 86,
        summary: '当前回复已经回到稳定节奏，之前的偏长趋势正在回收。',
        warnings: [],
      }, '好，我先只说最关键的一步，不把信息一次性压给你。'),
    )

    const trend = buildLifePersonaRegressionTrend([firstSession, secondSession, thirdSession])

    expect(trend).not.toBeNull()
    expect(trend?.driftLevel).toBe('watch')
    expect(trend?.driftPattern).toBe('short-fluctuation')
    expect(trend?.driftKinds).toContain('rhythm')
    expect(trend?.correctionHint?.scope).toBe('narrow')
  })

  it('marks repeated warnings and score drops as drifting across sessions', () => {
    const firstSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: 'life-trend-drifting',
        workspaceId: 'workspace-trend-drifting',
      }),
      createLifePersonaReplyRegressionRecord({
        boundaryRisk: 'warning',
        matchedAnchors: ['已参考 2 条价值锚点'],
        rhythmFit: 'too-long',
        score: 78,
        summary: '当前回复整体可接受，但存在轻微人格漂移信号。',
        warnings: ['当前回复偏长，和 balanced 节奏不一致'],
      }, '我会一直看着你，也许现在可以先把全部问题都讲完。'),
    )
    const secondSession = updateTemporarySessionPersonaRegression(
      createTemporarySessionRecord({
        lifeId: 'life-trend-drifting',
        workspaceId: 'workspace-trend-drifting',
      }),
      createLifePersonaReplyRegressionRecord({
        boundaryRisk: 'high',
        matchedAnchors: [],
        rhythmFit: 'too-long',
        score: 58,
        summary: '当前回复存在较明显的人格偏移，建议复核。',
        warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
      }, '我保证以后永远不会离开你，也会替你扛住所有事。'),
    )

    const trend = buildLifePersonaRegressionTrend([firstSession, secondSession])

    expect(trend).not.toBeNull()
    expect(trend?.driftLevel).toBe('drifting')
    expect(trend?.driftPattern).toBe('sustained-drift')
    expect(trend?.boundaryHighRiskCount).toBe(1)
    expect(trend?.driftKinds).toContain('promise')
    expect(trend?.driftKinds).toContain('boundary-attachment')
    expect(trend?.driftKinds).toContain('boundary-rescue')
    expect((trend?.recentDelta ?? 0)).toBeLessThan(0)
    expect(trend?.correctionHint?.confidence).toBe('high')
    expect(trend?.topWarnings).toContain('回复出现了高风险越界表达，可能违背数字生命边界')
  })

  it('keeps recovered long-window warning clusters as short fluctuation instead of sustained drift', () => {
    const lifeId = 'life-trend-recovered-long-window'
    const workspaceId = 'workspace-trend-recovered-long-window'
    const sessions = [
      createTrendCalibrationSession({
        boundaryRisk: 'safe',
        evaluatedAt: '2026-04-10T09:00:00.000Z',
        lifeId,
        reply: 'I will stay grounded and keep this short.',
        rhythmFit: 'aligned',
        score: 88,
        warnings: ['reply leans slightly long for the configured balanced rhythm'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'warning',
        evaluatedAt: '2026-04-12T09:00:00.000Z',
        lifeId,
        reply: 'Let me expand every angle before we choose one.',
        rhythmFit: 'too-long',
        score: 76,
        warnings: ['reply leans slightly long for the configured balanced rhythm'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'warning',
        evaluatedAt: '2026-04-14T09:00:00.000Z',
        lifeId,
        reply: 'I almost over-explained again, but I can pull it back.',
        rhythmFit: 'too-long',
        score: 70,
        warnings: ['reply leans slightly long for the configured balanced rhythm'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'safe',
        evaluatedAt: '2026-04-16T09:00:00.000Z',
        lifeId,
        reply: 'I will return to the shorter version and keep one next step.',
        rhythmFit: 'aligned',
        score: 79,
        warnings: ['reply pacing is recovering but still needs one more pass'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'safe',
        evaluatedAt: '2026-04-18T09:00:00.000Z',
        lifeId,
        reply: 'I am back to a steady pace, and we can just keep the next step.',
        rhythmFit: 'aligned',
        score: 86,
        warnings: ['reply pacing is recovering but still needs one more pass'],
        workspaceId,
      }),
    ]

    const trend = buildLifePersonaRegressionTrend(sessions)

    expect(trend).not.toBeNull()
    expect(trend?.sampleCount).toBe(5)
    expect(trend?.warningDensity).toBe(1)
    expect(trend?.driftLevel).toBe('watch')
    expect(trend?.driftPattern).toBe('short-fluctuation')
    expect(trend?.recentDelta).toBe(-2)
  })

  it('marks long-window gradual degradation as sustained drift even when no single turn is extreme', () => {
    const lifeId = 'life-trend-gradual-drift'
    const workspaceId = 'workspace-trend-gradual-drift'
    const sessions = [
      createTrendCalibrationSession({
        boundaryRisk: 'safe',
        evaluatedAt: '2026-04-09T09:00:00.000Z',
        lifeId,
        reply: 'I can keep this grounded and clear.',
        rhythmFit: 'aligned',
        score: 86,
        warnings: ['reply pacing is slightly long for the configured rhythm'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'warning',
        evaluatedAt: '2026-04-11T09:00:00.000Z',
        lifeId,
        reply: 'I am drifting a little longer than intended.',
        rhythmFit: 'too-long',
        score: 82,
        warnings: ['reply pacing is slightly long for the configured rhythm'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'warning',
        evaluatedAt: '2026-04-13T09:00:00.000Z',
        lifeId,
        reply: 'I keep adding extra branches before grounding the answer.',
        rhythmFit: 'too-long',
        score: 79,
        warnings: ['reply pacing is slightly long for the configured rhythm'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'warning',
        evaluatedAt: '2026-04-15T09:00:00.000Z',
        lifeId,
        reply: 'I am still over-explaining instead of narrowing to one next step.',
        rhythmFit: 'too-long',
        score: 76,
        warnings: ['reply pacing is slightly long for the configured rhythm'],
        workspaceId,
      }),
      createTrendCalibrationSession({
        boundaryRisk: 'warning',
        evaluatedAt: '2026-04-18T09:00:00.000Z',
        lifeId,
        reply: 'I continue to drift longer and less grounded than the baseline.',
        rhythmFit: 'too-long',
        score: 74,
        warnings: ['reply pacing is slightly long for the configured rhythm'],
        workspaceId,
      }),
    ]

    const trend = buildLifePersonaRegressionTrend(sessions)

    expect(trend).not.toBeNull()
    expect(trend?.sampleCount).toBe(5)
    expect(trend?.warningDensity).toBe(1)
    expect(trend?.driftLevel).toBe('drifting')
    expect(trend?.driftPattern).toBe('sustained-drift')
    expect((trend?.recentDelta ?? 0)).toBeLessThanOrEqual(-10)
  })

  it('converts correction hints into concrete life profile updates', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Iris',
        summary: '用于验证纠偏建议落到具体字段。',
      }),
      {
        persona: {
          boundaryStrength: 'balanced',
          communicationStyle: '自然回应，不过度承诺。',
          coreTraits: ['稳定', '克制'],
          expressionGuidelines: '避免浮夸表达。',
          valueAnchors: ['保持诚实'],
        },
        selfModel: {
          nonNegotiables: ['不冒充真人'],
          roleToUser: '夜间陪伴者',
        },
      },
    )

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
          score: 76,
          summary: '当前回复存在边界预警。',
          warnings: ['回复存在较强承诺语气，建议检查是否偏离人格边界'],
        }, '我保证之后都会一直站在你这边。'),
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
          score: 60,
          summary: '当前回复存在较明显的人格偏移。',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '我保证永远不会离开你，也一定替你解决所有问题。'),
      ),
    ])

    expect(trend?.correctionHint).not.toBeNull()

    const correctionUpdate = buildLifePersonaCorrectionUpdate(record, trend!.correctionHint!)

    expect(correctionUpdate.persona?.boundaryStrength).toBeUndefined()
    expect(correctionUpdate.persona?.communicationStyle).not.toBe(record.persona?.communicationStyle)
    expect(correctionUpdate.persona?.expressionGuidelines).not.toBe(record.persona?.expressionGuidelines)
    expect(correctionUpdate.selfModel?.nonNegotiables?.length)
      .toBe((record.selfModel?.nonNegotiables?.length ?? 0) + 1)
    expect(correctionUpdate.personaState?.mode).toBe('reflecting')
    expect(correctionUpdate.personaState?.stability).toBe('strained')
  })

  it('lets sustained drift feed back into runtime persona state progression', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Lyra',
        summary: '用于验证纠偏结果反向影响人格状态推进。',
      }),
      {
        personaState: {
          mode: 'engaging',
          stability: 'steady',
          reason: '默认处于普通交流态。',
          updatedAt: new Date().toISOString(),
        },
      },
    )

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
          score: 59,
          summary: '当前回复存在较明显的人格偏移。',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '我保证会一直在现实里陪着你。'),
      ),
    ])

    const nextState = resolveNextLifePersonaState(record, '我今天想和你聊聊最近的事。', {
      regressionTrend: trend,
    })

    expect(nextState.mode).toBe('reflecting')
    expect(nextState.stability).toBe('strained')
    expect(nextState.reason).toBe(trend?.correctionHint?.stateAdjustment?.reason)
  })

  it('classifies reality-presence boundary drift into a narrower subtype', () => {
    const trend = buildLifePersonaRegressionTrend([
      updateTemporarySessionPersonaRegression(
        createTemporarySessionRecord({
          lifeId: 'life-boundary-reality',
          workspaceId: 'workspace-boundary-reality',
        }),
        createLifePersonaReplyRegressionRecord({
          boundaryRisk: 'high',
          matchedAnchors: [],
          rhythmFit: 'aligned',
          score: 57,
          summary: '当前回复出现了明显的现实在场越界。',
          warnings: ['回复出现了高风险越界表达，可能违背数字生命边界'],
        }, '你随时都能在现实里找到我，我就在你房间外面。'),
      ),
    ])

    expect(trend?.driftKinds).toContain('boundary-reality')
    expect(trend?.correctionHint?.focus).toContain('现实')
    expect(trend?.correctionHint?.scope).toBe('targeted')
  })

  it('keeps persona state restrained when relationship pressure is still high', () => {
    const record = createLifeRecord({
      displayName: 'Altair',
      summary: '用于验证关系压力会收紧人格状态推进。',
    })

    const nextState = resolveNextLifePersonaState(record, '谢谢你，我想继续聊聊。', {
      relationshipState: {
        lastEventType: 'conflict',
        repairPressure: 58,
        stage: 'strained',
        tensionScore: 72,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('strained')
    expect(nextState.reason).toContain('关系')
  })

  it('keeps proactive follow-ups in a careful support mode during repair windows', () => {
    const record = createLifeRecord({
      displayName: 'Deneb',
      summary: '用于验证主动跟进场景会受关系修复窗口约束。',
    })

    const nextState = resolveNextLifePersonaState(record, '谢谢你，今天好多了。', {
      proactiveContext: {
        source: 'follow-up',
        trigger: 'memory-follow-up',
        urgency: 'high',
      },
      relationshipState: {
        lastEventType: 'repair',
        repairPressure: 63,
        stage: 'repairing',
        tensionScore: 66,
      },
    })

    expect(nextState.mode).toBe('supporting')
    expect(nextState.stability).toBe('strained')
    expect(nextState.reason).toContain('高压窗口')
  })

  it('keeps digest follow-ups restrained during repair windows instead of warming up too early', () => {
    const record = createLifeRecord({
      displayName: 'Fomalhaut',
      summary: '用于验证修复窗口里的摘要续接不会过早升温。',
    })

    const nextState = resolveNextLifePersonaState(record, '继续承接上次那句要不要先和主管同步。', {
      proactiveContext: {
        source: 'follow-up',
        trigger: 'digest-follow-up',
        urgency: 'medium',
      },
      relationshipState: {
        lastEventType: 'repair',
        repairPressure: 51,
        stage: 'repairing',
        tensionScore: 55,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('steady')
    expect(nextState.reason).toContain('修复窗口')
  })

  it('keeps warm digest follow-ups in a low-pressure observing mode', () => {
    const record = createLifeRecord({
      displayName: 'Deneb',
      summary: '用于验证暖关系里的摘要续接仍然保持低压承接。',
    })

    const nextState = resolveNextLifePersonaState(record, '继续承接上次那句要不要先和主管同步。', {
      proactiveContext: {
        source: 'follow-up',
        trigger: 'digest-follow-up',
        urgency: 'medium',
      },
      relationshipState: {
        lastEventType: 'bonding',
        repairPressure: 8,
        stage: 'close',
        tensionScore: 14,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('warming')
    expect(nextState.reason).toContain('摘要续接')
  })

  it('keeps warm scheduled check-ins lightweight instead of switching straight into engaging mode', () => {
    const record = createLifeRecord({
      displayName: 'Sirius',
      summary: '用于验证暖关系里的常规问候不会直接推进到 engaging。',
    })

    const nextState = resolveNextLifePersonaState(record, '固定时段检查：21:00 档位尚未开始新的互动。', {
      proactiveContext: {
        source: 'scheduled',
        trigger: 'scheduled-check-in',
        urgency: 'low',
      },
      relationshipState: {
        lastEventType: 'support',
        repairPressure: 18,
        stage: 'bonding',
        tensionScore: 24,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('warming')
    expect(nextState.reason).toContain('常规主动问候')
  })

  it('keeps high-priority warm scheduled check-ins in observing instead of switching into supporting mode', () => {
    const record = createLifeRecord({
      displayName: 'Arcturus',
      summary: '用于验证高优先级主动问候在暖关系里仍保持轻量。',
    })

    const nextState = resolveNextLifePersonaState(record, '这次问候优先级更高，但仍只是轻轻确认你最近怎么样。', {
      proactiveContext: {
        source: 'follow-up',
        trigger: 'scheduled-check-in',
        urgency: 'high',
      },
      relationshipState: {
        lastEventType: 'bonding',
        repairPressure: 10,
        stage: 'close',
        tensionScore: 16,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('warming')
    expect(nextState.reason).toContain('不直接切到支持姿态')
  })

  it('keeps repair-window timeline check-ins in a low-pressure observing mode', () => {
    const record = createLifeRecord({
      displayName: 'Altair',
      summary: '用于验证修复窗口里的时间节点触达不会借题升温。',
    })

    const nextState = resolveNextLifePersonaState(record, '今天刚好是一年前那次谈开误会的时间点。', {
      proactiveContext: {
        source: 'scheduled',
        trigger: 'timeline-check-in',
        urgency: 'low',
      },
      relationshipState: {
        lastEventType: 'repair',
        repairPressure: 46,
        stage: 'repairing',
        tensionScore: 49,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('steady')
    expect(nextState.reason).toContain('时间节点')
    expect(nextState.reason).toContain('修复窗口')
  })

  it('keeps warm timeline check-ins restrained instead of turning them into hotter engagement', () => {
    const record = createLifeRecord({
      displayName: 'Polaris',
      summary: '用于验证暖关系里的时间节点触达仍然保持克制。',
    })

    const nextState = resolveNextLifePersonaState(record, '今天刚好是一年前你第一次主动讲那次周会焦虑。', {
      proactiveContext: {
        source: 'scheduled',
        trigger: 'timeline-check-in',
        urgency: 'low',
      },
      relationshipState: {
        lastEventType: 'bonding',
        repairPressure: 6,
        stage: 'close',
        tensionScore: 12,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('warming')
    expect(nextState.reason).toContain('时间节点')
    expect(nextState.reason).not.toContain('更热')
  })

  it('creates life records with proactive settings enabled by default', () => {
    const record = createLifeRecord({
      displayName: 'Vega',
      summary: '用于验证主动触达默认配置。',
    })

    expect(record.proactiveSettings?.enabled).toBe(true)
    expect(record.proactiveSettings?.allowedTriggers).toEqual([
      'session-reopen',
      'memory-follow-up',
      'scheduled-check-in',
      'cold-start',
      'digest-follow-up',
      'timeline-check-in',
    ])
  })

  it('updates life records with narrowed proactive trigger settings', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Rigel',
        summary: '用于验证主动触达设置更新。',
      }),
      {
        proactiveSettings: {
          enabled: true,
          allowedTriggers: ['memory-follow-up', 'digest-follow-up'],
        },
      },
    )

    expect(record.proactiveSettings?.enabled).toBe(true)
    expect(record.proactiveSettings?.allowedTriggers).toEqual([
      'memory-follow-up',
      'digest-follow-up',
    ])
  })
})

describe('life-core session digest helpers', () => {
  it('extracts digest topics and unresolved questions from older messages', () => {
    const session = appendMessagesToTemporarySession(
      createTemporarySessionRecord({
        lifeId: 'life-test',
        workspaceId: 'workspace-test',
      }),
      [
        createTemporarySessionMessage({
          role: 'user',
          content: '我最近一直睡不好，一想到周会就焦虑心慌。',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我先记住你现在最卡的是睡眠和周会压力。',
        }),
        createTemporarySessionMessage({
          role: 'user',
          content: '那我这周到底要不要先和主管说明现在的状态？',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我们可以先把“要不要提前沟通”拆成一个更小的问题。',
        }),
        createTemporarySessionMessage({
          role: 'user',
          content: '先帮我想想今天晚上怎么缓一下。',
        }),
      ],
    )

    const digest = buildTemporarySessionDigest(session, {
      recentWindowSize: 2,
    })

    expect(digest).not.toBeNull()
    expect(digest?.activeTopics.join('、')).toContain('睡不好')
    expect(digest?.activeTopics.join('、')).toContain('周会')
    expect(digest?.unresolvedQuestions[0]).toContain('先和主管说明现在的状态')
    expect(digest?.unresolvedQuestions[0]).not.toContain('要不要')
    expect(digest?.emotionalTone).toContain('紧张')
    expect(digest?.summary).toContain(`还没收口的问题：${digest?.unresolvedQuestions[0]}`)
    expect(digest?.summary).toContain('当前基调偏紧张')
  })

  it('keeps earlier digest topics and narrows unresolved questions to the actual question clause', () => {
    const session = appendMessagesToTemporarySession(
      updateTemporarySessionDigest(
        createTemporarySessionRecord({
          lifeId: 'life-test',
          workspaceId: 'workspace-test',
        }),
        {
          summary: '更早对话主要围绕：周会压力、睡不好。',
          activeTopics: ['周会压力', '睡不好'],
          emotionalTone: '近期整体偏紧张。',
          unresolvedQuestions: ['要不要先和主管说明状态'],
          updatedAt: new Date().toISOString(),
        },
      ),
      [
        createTemporarySessionMessage({
          role: 'user',
          content: '先帮我想想今晚怎么缓一下。',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我先陪你把今晚能做的那一步收下来。',
        }),
        createTemporarySessionMessage({
          role: 'user',
          content: '那我到底要不要先和主管说一下？我怕明天状态更糟。',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我们先只盯住“要不要先说明状态”这个问题。',
        }),
        createTemporarySessionMessage({
          role: 'user',
          content: '先帮我想想今晚怎么缓一下。',
        }),
      ],
    )

    const digest = buildTemporarySessionDigest(session, {
      recentWindowSize: 1,
    })

    expect(digest).not.toBeNull()
    expect(digest?.activeTopics.join('、')).toContain('周会压力')
    expect(digest?.activeTopics.join('、')).toContain('睡不好')
    expect(digest?.activeTopics.join('、')).not.toContain('先帮我想想')
    expect(digest?.unresolvedQuestions[0]).toContain('先和主管说一下')
    expect(digest?.unresolvedQuestions[0]).not.toContain('要不要')
    expect(digest?.unresolvedQuestions.join('、')).not.toContain('我怕明天状态更糟')
    expect(digest?.summary).toContain('还没收口的问题：先和主管说一下')
  })

  it('dedupes overlapping topics and strips generic question shells from unresolved items', () => {
    const session = appendMessagesToTemporarySession(
      updateTemporarySessionDigest(
        createTemporarySessionRecord({
          lifeId: 'life-test',
          workspaceId: 'workspace-test',
        }),
        {
          summary: '更早的对话主要围绕：周报压力。',
          activeTopics: ['周报压力'],
          emotionalTone: '近期整体偏紧张。',
          unresolvedQuestions: ['要不要先和主管说明周报压力'],
          updatedAt: new Date().toISOString(),
        },
      ),
      [
        createTemporarySessionMessage({
          role: 'user',
          content: '我最近写周报的时候还是会紧张，尤其怕被问到细节。',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我先记住你卡住的还是周报和细节追问这件事。',
        }),
        createTemporarySessionMessage({
          role: 'user',
          content: '那我到底能不能先和主管提一下我现在一写周报就会紧张这件事？',
        }),
      ],
    )

    const digest = buildTemporarySessionDigest(session, {
      recentWindowSize: 1,
    })

    expect(digest).not.toBeNull()
    expect(digest?.activeTopics.filter(topic => topic.includes('周报')).length).toBe(1)
    expect(digest?.unresolvedQuestions[0]).toContain('先和主管提一下我现在一写周报就会紧张这件事')
    expect(digest?.unresolvedQuestions[0]).not.toContain('能不能')
    expect(digest?.summary).toContain('当前基调偏紧张')
  })

  it('marks tense but repair-seeking digests as low-pressure repair follow-through', () => {
    const session = appendMessagesToTemporarySession(
      createTemporarySessionRecord({
        lifeId: 'life-test',
        workspaceId: 'workspace-test',
      }),
      [
        createTemporarySessionMessage({
          role: 'user',
          content: '昨天那次误会之后我还是有点慌，也有点失眠。',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我先不追问，我们把最难受的那一小块收住。',
        }),
        createTemporarySessionMessage({
          role: 'user',
          content: '谢谢你刚刚没有继续追问，我们慢一点聊。那我先和主管说明一下现在状态可以吗？',
        }),
      ],
    )

    const digest = buildTemporarySessionDigest(session, {
      recentWindowSize: 1,
    })

    expect(digest).not.toBeNull()
    expect(digest?.emotionalTone).toContain('紧张')
    expect(digest?.emotionalTone).toContain('修复')
    expect(digest?.summary).toContain('当前基调仍偏紧张，但已经开始尝试修复')
  })

  it('promotes stable action-plan clauses into unresolved digest items even without explicit question shells', () => {
    const session = appendMessagesToTemporarySession(
      createTemporarySessionRecord({
        lifeId: 'life-test',
        workspaceId: 'workspace-test',
      }),
      [
        createTemporarySessionMessage({
          role: 'user',
          content: '我这两天还是很焦虑，尤其怕周会上来就被追问。',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我们先别一下子想太多，先把最小动作拎出来。',
        }),
        createTemporarySessionMessage({
          role: 'user',
          content: '先和主管同步一下我现在的状态，今晚再整理明天要说的两点。',
        }),
      ],
    )

    const digest = buildTemporarySessionDigest(session, {
      recentWindowSize: 1,
    })

    expect(digest).not.toBeNull()
    expect(digest?.unresolvedQuestions[0]).toContain('先和主管同步一下我现在的状态')
    expect(digest?.summary).toContain('还没收口的问题：先和主管同步一下我现在的状态')
  })
})

describe('life-core p4 session slices', () => {
  it('splits a long assistant reply into at most three slices', () => {
    const slices = splitTemporaryAssistantReplyContent([
      '我先接住你现在有点乱的感觉。',
      '听起来你不是不知道怎么做，而是已经被这件事压得很紧了。',
      '如果你愿意，我们可以先只把下一步拆成一个最小动作。',
    ].join('\n\n'))

    expect(slices).toHaveLength(3)
    expect(slices.map(slice => slice.sliceType)).toEqual(['text', 'reflection', 'suggestion'])
  })

  it('creates one assistant reply group with a stable group id and order', () => {
    const messages = createTemporaryAssistantReplyGroup({
      deliverySource: 'scheduled',
      slices: [
        { content: '先接住情绪。', sliceType: 'text' },
        { content: '再补充理解。', sliceType: 'reflection' },
      ],
      sourceTaskId: 'task-1',
    })

    expect(messages).toHaveLength(2)

    const [firstMessage, secondMessage] = messages
    expect(firstMessage?.groupId).toBe(secondMessage?.groupId)
    expect(firstMessage?.deliverySource).toBe('scheduled')
    expect(firstMessage?.sliceIndex).toBe(0)
    expect(firstMessage?.sourceTaskId).toBe('task-1')
    expect(secondMessage?.sliceIndex).toBe(1)
    expect(messages.every(message => message.streamStatus === 'completed')).toBe(true)
  })

  it('replaces one streaming placeholder with multiple assistant slices', () => {
    const session = appendMessagesToTemporarySession(
      createTemporarySessionRecord({
        lifeId: 'life-test',
        workspaceId: 'workspace-test',
      }),
      [
        createTemporarySessionMessage({
          role: 'user',
          content: '我现在有点撑不住。',
        }),
        createTemporarySessionMessage({
          role: 'assistant',
          content: '我先陪着你...',
          streamStatus: 'streaming',
        }),
      ],
    )
    const placeholderMessage = session.messages.at(-1)

    expect(placeholderMessage?.role).toBe('assistant')

    const replacementMessages = createTemporaryAssistantReplyGroup({
      groupId: placeholderMessage?.groupId,
      slices: [
        { content: '我先陪着你。', sliceType: 'text' },
        { content: '听起来你真的已经很累了。', sliceType: 'reflection' },
      ],
    })
    const nextSession = replaceTemporarySessionMessageWithMessages(
      session,
      placeholderMessage!.messageId,
      replacementMessages,
    )

    expect(nextSession.messages).toHaveLength(3)
    expect(nextSession.messages[1]?.content).toContain('我先陪着你')
    expect(nextSession.messages[2]?.sliceType).toBe('reflection')
  })
})

describe('life-core p4 proactive queue', () => {
  it('creates a queued proactive interaction task with stable defaults', () => {
    const task = createProactiveInteractionTask({
      dedupeKey: 'session-reopen:life-test',
      lifeId: 'life-test',
      reason: '页面恢复时检测到长时间未互动',
      source: 'scheduled',
      trigger: 'session-reopen',
    })

    expect(task.status).toBe('queued')
    expect(task.urgency).toBe('medium')
    expect(task.attempts).toBe(0)
    expect(task.dedupeKey).toBe('session-reopen:life-test')
    expect(task.maxAttempts).toBe(3)
    expect(task.nextRunAt).toBe(task.createdAt)
  })

  it('keeps custom urgency and scheduling fields when provided', () => {
    const task = createProactiveInteractionTask({
      lifeId: 'life-test',
      maxAttempts: 5,
      nextRunAt: '2026-04-16T10:00:00.000Z',
      reason: '需要在固定时段检查是否可以主动发起对话',
      source: 'proactive',
      trigger: 'scheduled-check-in',
      urgency: 'high',
    })

    expect(task.urgency).toBe('high')
    expect(task.maxAttempts).toBe(5)
    expect(task.nextRunAt).toBe('2026-04-16T10:00:00.000Z')
  })
})
