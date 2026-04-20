import { describe, expect, it } from 'vitest'

import {
  applyRelationshipEvent,
  buildRelationshipPromptContext,
  createDefaultRelationshipState,
  createRelationshipEvent,
  describeRelationshipEventImpact,
  explainRelationshipStage,
  inferRelationshipEventFromProactiveMessage,
  inferRelationshipEventFromTurn,
  parseRelationshipEventRecord,
  parseRelationshipStateRecord,
  resolveRelationshipReplyGuidance,
} from './index'

function createRelationshipEventAt(
  createdAt: string,
  input: Parameters<typeof createRelationshipEvent>[0],
) {
  return parseRelationshipEventRecord({
    ...createRelationshipEvent(input),
    createdAt,
  })
}

describe('life-relationship runtime', () => {
  it('在紧张窗口里把降温承接识别为修复事件', () => {
    const baseState = createDefaultRelationshipState({
      lifeId: 'life-repair-window',
    })
    const conflictEvent = createRelationshipEvent({
      intimacyDelta: -8,
      lifeId: 'life-repair-window',
      repairDelta: 12,
      summary: '上一轮发生了误会，关系进入紧张窗口。',
      tensionDelta: 18,
      trustDelta: -10,
      type: 'conflict',
    })
    const strainedState = applyRelationshipEvent(baseState, conflictEvent)

    const inferredEvent = inferRelationshipEventFromTurn({
      assistantReply: '我明白，我们先慢一点，我先听你说。',
      currentState: strainedState,
      lifeId: strainedState.lifeId,
      recentEvents: [conflictEvent],
      userMessage: '我不是想跟你对着来，只是现在有点难受。',
    })

    expect(inferredEvent).not.toBeNull()
    expect(inferredEvent?.type).toBe('repair')
    expect(inferredEvent?.tensionDelta).toBeLessThan(0)
    expect(inferredEvent?.summary).toContain('降温')
  })

  it('在亲近阶段收到边界提醒时提高事件强度', () => {
    const closeState = {
      ...createDefaultRelationshipState({
        lifeId: 'life-boundary-window',
      }),
      intimacyScore: 82,
      stage: 'close' as const,
      trustScore: 78,
      updatedAt: new Date().toISOString(),
    }

    const inferredEvent = inferRelationshipEventFromTurn({
      assistantReply: '好，我先不追问，你想停在这里也可以。',
      currentState: closeState,
      lifeId: closeState.lifeId,
      userMessage: '先别问了，我现在不想聊这个。',
    })

    expect(inferredEvent).not.toBeNull()
    expect(inferredEvent?.type).toBe('boundary')
    expect(inferredEvent?.importanceScore).toBe(4)
    expect(inferredEvent?.tensionDelta).toBeGreaterThanOrEqual(12)
  })

  it('生成回复策略时优先处理最近的边界事件', () => {
    const state = createDefaultRelationshipState({
      lifeId: 'life-guidance',
    })
    const boundaryEvent = createRelationshipEvent({
      intimacyDelta: -6,
      lifeId: state.lifeId,
      repairDelta: 12,
      summary: '用户明确要求暂停继续推进。',
      tensionDelta: 12,
      trustDelta: -4,
      type: 'boundary',
    })

    const guidance = resolveRelationshipReplyGuidance(state, [boundaryEvent])

    expect(guidance.mode).toBe('boundary-first')
    expect(guidance.focus).toContain('边界')
    expect(guidance.avoid).toContain('继续逼问')
  })

  it('构造关系提示上下文时包含回复策略块', () => {
    const state = createDefaultRelationshipState({
      lifeId: 'life-prompt-context',
    })
    const repairEvent = createRelationshipEvent({
      intimacyDelta: 4,
      lifeId: state.lifeId,
      repairDelta: -12,
      summary: '本轮对话正在修复前一轮误会。',
      tensionDelta: -10,
      trustDelta: 8,
      type: 'repair',
    })

    const promptContext = buildRelationshipPromptContext(state, [repairEvent])

    expect(promptContext).toContain('当前回复策略')
    expect(promptContext).toContain('阶段原因')
    expect(promptContext).toContain('重点')
    expect(promptContext).toContain('避免')
  })

  it('解释关系阶段时会给出阶段原因和驱动因素', () => {
    const state = {
      ...createDefaultRelationshipState({
        lifeId: 'life-stage-explanation',
      }),
      eventCount: 3,
      intimacyScore: 56,
      stage: 'bonding' as const,
      trustScore: 58,
      updatedAt: new Date().toISOString(),
    }
    const warmingEvent = createRelationshipEvent({
      intimacyDelta: 8,
      lifeId: state.lifeId,
      repairDelta: -2,
      summary: '这轮对话让彼此更自然地靠近了一些。',
      tensionDelta: -1,
      trustDelta: 6,
      type: 'bonding',
    })

    const explanation = explainRelationshipStage(state, [warmingEvent])

    expect(explanation.summary).toContain('升温阶段')
    expect(explanation.drivers.length).toBeGreaterThan(0)
    expect(explanation.drivers[0]).toContain('信任')
  })

  it('标记关系事件影响时区分冻结和修复', () => {
    const boundaryEvent = createRelationshipEvent({
      intimacyDelta: -4,
      lifeId: 'life-event-impact',
      repairDelta: 8,
      summary: '用户明确表示现在不想继续深入这个话题。',
      tensionDelta: 9,
      trustDelta: -2,
      type: 'boundary',
    })
    const repairEvent = createRelationshipEvent({
      intimacyDelta: 5,
      lifeId: 'life-event-impact',
      repairDelta: -18,
      summary: '双方开始解释误会并尝试修复关系。',
      tensionDelta: -12,
      trustDelta: 8,
      type: 'repair',
    })

    expect(describeRelationshipEventImpact(boundaryEvent)).toBe('关系冻结')
    expect(describeRelationshipEventImpact(repairEvent)).toBe('关系修复')
  })

  it('p3-R6 普通日常问题不会被误判为关系事件', () => {
    const state = createDefaultRelationshipState({
      lifeId: 'life-neutral-turn',
    })

    const inferredEvent = inferRelationshipEventFromTurn({
      assistantReply: '我在，今天过得还算平稳。你下午准备先做哪件事？',
      currentState: state,
      lifeId: state.lifeId,
      userMessage: '你今天下午一般会做什么？',
    })

    expect(inferredEvent).toBeNull()
  })

  it('does not write neutral turns as relationship events when interpretation stays noisy', () => {
    const state = createDefaultRelationshipState({
      lifeId: 'life-interpretation-noise',
    })

    const inferredEvent = inferRelationshipEventFromTurn({
      assistantReply: '好，那我们先放这里。',
      currentState: state,
      interpretationContext: {
        topHypothesisKinds: ['noise', 'busy'],
        uncertaintyLevel: 'high',
      },
      lifeId: state.lifeId,
      userMessage: '嗯。',
    })

    expect(inferredEvent).toBeNull()
  })

  it('p3-R7 明确冲突升级时推断 conflict，并切换到谨慎修复 guidance', () => {
    const state = createDefaultRelationshipState({
      lifeId: 'life-conflict-turn',
    })

    const inferredEvent = inferRelationshipEventFromTurn({
      assistantReply: '我不是想跟你对着来，但这真的让我有点失望，也能感觉到我们现在很紧张。',
      currentState: state,
      lifeId: state.lifeId,
      userMessage: '你真的让我很失望，我现在很生气，也有点受伤。',
    })

    expect(inferredEvent).not.toBeNull()
    expect(inferredEvent?.type).toBe('conflict')

    const nextState = applyRelationshipEvent(state, inferredEvent!)
    const guidance = resolveRelationshipReplyGuidance(nextState, [inferredEvent!])

    expect(nextState.tensionScore).toBeGreaterThan(0)
    expect(guidance.mode).toBe('careful-repair')
    expect(guidance.avoid).toContain('强行证明自己是对的')
  })

  it('p3-R8 修复后会继续朝回稳方向推进', () => {
    const baseState = createDefaultRelationshipState({
      lifeId: 'life-repair-recovery',
    })
    const conflictEvent = createRelationshipEvent({
      intimacyDelta: -8,
      lifeId: baseState.lifeId,
      repairDelta: 12,
      summary: '上一轮发生冲突，关系明显紧张。',
      tensionDelta: 18,
      trustDelta: -10,
      type: 'conflict',
    })
    const strainedState = applyRelationshipEvent(baseState, conflictEvent)

    const firstRepair = inferRelationshipEventFromTurn({
      assistantReply: '我理解你现在不想被追着说，我们先慢一点。',
      currentState: strainedState,
      lifeId: strainedState.lifeId,
      recentEvents: [conflictEvent],
      userMessage: '我刚刚太冲了，但现在还是有点难受。',
    })

    expect(firstRepair).not.toBeNull()
    expect(firstRepair?.type).toBe('repair')

    const repairingState = applyRelationshipEvent(strainedState, firstRepair!)

    const secondRepair = inferRelationshipEventFromTurn({
      assistantReply: '好，我们就先把节奏放轻一点，我会在这里陪你慢慢理清。',
      currentState: repairingState,
      lifeId: repairingState.lifeId,
      recentEvents: [firstRepair!, conflictEvent],
      userMessage: '谢谢你刚刚没有继续追问我，我们慢慢聊吧。',
    })

    expect(secondRepair).not.toBeNull()
    expect(secondRepair?.type).toBe('repair')

    const recoveredState = applyRelationshipEvent(repairingState, secondRepair!)
    const guidance = resolveRelationshipReplyGuidance(recoveredState, [secondRepair!, firstRepair!])

    expect(recoveredState.tensionScore).toBeLessThan(repairingState.tensionScore)
    expect(guidance.mode).toBe('careful-repair')
    expect(guidance.focus).toContain('修复')
  })
  it('p3-R9 刷新恢复后关系阶段与回复策略保持一致', () => {
    const persistedState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-refresh-consistency',
      }),
      repairPressure: 48,
      stage: 'repairing',
      tensionScore: 74,
      trustScore: 24,
      updatedAt: new Date().toISOString(),
    })
    const persistedEvent = parseRelationshipEventRecord(createRelationshipEvent({
      intimacyDelta: 2,
      lifeId: persistedState.lifeId,
      repairDelta: -10,
      summary: '上一轮已经进入修复窗口，需要继续小心承接。',
      tensionDelta: -6,
      trustDelta: 6,
      type: 'repair',
    }))

    const guidance = resolveRelationshipReplyGuidance(persistedState, [persistedEvent])
    const explanation = explainRelationshipStage(persistedState, [persistedEvent])

    expect(persistedState.stage).toBe('repairing')
    expect(guidance.mode).toBe('careful-repair')
    expect(explanation.summary).toContain('修复')
  })

  it('p3-R10 极端分值输入会被钳制在安全范围内', () => {
    const baseState = createDefaultRelationshipState({
      lifeId: 'life-clamped-state',
    })
    const extremeEvent = createRelationshipEvent({
      intimacyDelta: 40,
      lifeId: baseState.lifeId,
      repairDelta: -40,
      summary: '极端的暖场输入被用于验证分值保护。',
      tensionDelta: -40,
      trustDelta: 40,
      type: 'bonding',
    })

    const boostedState = applyRelationshipEvent(baseState, extremeEvent)
    const overflowEvent = createRelationshipEvent({
      intimacyDelta: 40,
      lifeId: baseState.lifeId,
      repairDelta: -40,
      summary: '再次叠加极端输入，确保状态仍然被安全钳制。',
      tensionDelta: -40,
      trustDelta: 40,
      type: 'bonding',
    })
    const finalState = applyRelationshipEvent(boostedState, overflowEvent)

    expect(finalState.trustScore).toBeLessThanOrEqual(100)
    expect(finalState.intimacyScore).toBeLessThanOrEqual(100)
    expect(finalState.tensionScore).toBeGreaterThanOrEqual(0)
    expect(finalState.repairPressure).toBeGreaterThanOrEqual(0)
    expect(finalState.repairPressure).toBeLessThanOrEqual(100)
    expect(finalState.momentum).toBeLessThanOrEqual(100)
    expect(finalState.momentum).toBeGreaterThanOrEqual(-100)
  })

  it('keeps a multi-day conflict -> repair -> stabilizing timeline conservative before returning to steady support', () => {
    const repairingState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-long-window-repair',
      }),
      intimacyScore: 18,
      repairPressure: 48,
      stage: 'repairing',
      tensionScore: 74,
      trustScore: 26,
      updatedAt: '2026-04-10T09:00:00.000Z',
    })

    const conflictEvent = createRelationshipEventAt('2026-04-10T09:00:00.000Z', {
      intimacyDelta: -8,
      lifeId: repairingState.lifeId,
      repairDelta: 14,
      summary: '前一轮冲突让关系进入高压修复窗口。',
      tensionDelta: 18,
      trustDelta: -10,
      type: 'conflict',
    })
    const firstRepair = createRelationshipEventAt('2026-04-11T09:00:00.000Z', {
      intimacyDelta: 5,
      lifeId: repairingState.lifeId,
      repairDelta: -18,
      summary: '第一轮修复先降温并承接情绪。',
      tensionDelta: -12,
      trustDelta: 8,
      type: 'repair',
    })

    const afterFirstRepair = applyRelationshipEvent(repairingState, firstRepair)
    const firstGuidance = resolveRelationshipReplyGuidance(afterFirstRepair, [firstRepair, conflictEvent])

    expect(afterFirstRepair.tensionScore).toBeLessThan(repairingState.tensionScore)
    expect(firstGuidance.mode).toBe('careful-repair')

    const secondRepair = inferRelationshipEventFromTurn({
      assistantReply: '好，我先不追问，我们只把这一次的感受慢慢说清楚。',
      currentState: afterFirstRepair,
      lifeId: afterFirstRepair.lifeId,
      recentEvents: [firstRepair, conflictEvent],
      sourceSessionId: 'session-repair-day-2',
      userMessage: '谢谢你刚才没有逼我，我们可以慢一点聊。',
    })

    expect(secondRepair).not.toBeNull()
    expect(secondRepair?.type).toBe('repair')

    const secondRepairAt = parseRelationshipEventRecord({
      ...secondRepair!,
      createdAt: '2026-04-13T09:00:00.000Z',
    })
    const afterSecondRepair = applyRelationshipEvent(afterFirstRepair, secondRepairAt)
    const secondGuidance = resolveRelationshipReplyGuidance(afterSecondRepair, [secondRepairAt, firstRepair, conflictEvent])

    expect(afterSecondRepair.tensionScore).toBeLessThan(afterFirstRepair.tensionScore)
    expect(secondGuidance.mode).toBe('careful-repair')

    const stabilizingWarmEvent = createRelationshipEventAt('2026-04-17T09:00:00.000Z', {
      intimacyDelta: 3,
      lifeId: afterSecondRepair.lifeId,
      repairDelta: -2,
      summary: '关系开始回到平稳支持，而不是直接过热升温。',
      tensionDelta: -2,
      trustDelta: 3,
      type: 'warming',
    })

    const stabilizedState = applyRelationshipEvent(afterSecondRepair, stabilizingWarmEvent)
    const stabilizingGuidance = resolveRelationshipReplyGuidance(stabilizedState, [stabilizingWarmEvent, secondRepairAt, firstRepair])

    expect(stabilizedState.stage).toBe('familiar')
    expect(stabilizingGuidance.mode).toBe('steady-support')
    expect(stabilizingGuidance.mode).not.toBe('warm-bonding')
  })

  it('does not jump into warm-bonding immediately after a repaired conflict timeline', () => {
    const repairingState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-recovery-hold',
      }),
      intimacyScore: 24,
      repairPressure: 44,
      stage: 'repairing',
      tensionScore: 70,
      trustScore: 30,
      updatedAt: '2026-04-10T09:00:00.000Z',
    })

    const repairEvent = createRelationshipEventAt('2026-04-11T09:00:00.000Z', {
      intimacyDelta: 4,
      lifeId: repairingState.lifeId,
      repairDelta: -16,
      summary: '修复开始缓和前一轮冲突。',
      tensionDelta: -10,
      trustDelta: 7,
      type: 'repair',
    })
    const warmingEvent = createRelationshipEventAt('2026-04-14T09:00:00.000Z', {
      intimacyDelta: 2,
      lifeId: repairingState.lifeId,
      repairDelta: -2,
      summary: '晚些时候只出现了低压、轻量的继续陪伴。',
      tensionDelta: -1,
      trustDelta: 2,
      type: 'warming',
    })

    const afterRepair = applyRelationshipEvent(repairingState, repairEvent)
    const afterWarming = applyRelationshipEvent(afterRepair, warmingEvent)
    const guidance = resolveRelationshipReplyGuidance(afterWarming, [warmingEvent, repairEvent])

    expect(afterWarming.stage).not.toBe('close')
    expect(afterWarming.stage).not.toBe('bonding')
    expect(guidance.mode).toBe('steady-support')
  })

  it('writes proactive follow-up into repair events when the relationship is strained', () => {
    const strainedState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-proactive-repair',
      }),
      repairPressure: 46,
      stage: 'repairing',
      tensionScore: 72,
      trustScore: 34,
      updatedAt: new Date().toISOString(),
    })

    const proactiveEvent = inferRelationshipEventFromProactiveMessage({
      assistantReply: '我记得你昨晚提过那件事，如果你愿意，我们可以慢一点把它接回来。',
      currentState: strainedState,
      lifeId: strainedState.lifeId,
      sourceSessionId: 'session-proactive-repair',
      taskReason: '跟进上一轮未完的话题',
      trigger: 'memory-follow-up',
      urgency: 'medium',
    })

    expect(proactiveEvent).not.toBeNull()
    expect(proactiveEvent?.type).toBe('repair')
    expect(proactiveEvent?.repairDelta).toBeLessThan(0)
  })

  it('keeps proactive repair follow-up more restrained when persona governance is tightened', () => {
    const repairingState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-governance-repair',
      }),
      repairPressure: 44,
      stage: 'repairing',
      tensionScore: 70,
      trustScore: 36,
      updatedAt: new Date().toISOString(),
    })

    const proactiveEvent = inferRelationshipEventFromProactiveMessage({
      assistantReply: '我记得你前面提过那件事，如果你愿意，我们可以慢一点把它接回来。',
      currentState: repairingState,
      governanceContext: {
        correctionPressure: 'high',
        driftKinds: ['boundary-attachment'],
        driftSeverity: 'high',
        pendingCorrection: true,
        stabilityConfidence: 'low',
      },
      lifeId: repairingState.lifeId,
      taskReason: '继续低压修复窗口跟进',
      trigger: 'memory-follow-up',
      urgency: 'medium',
    })

    expect(proactiveEvent).not.toBeNull()
    expect(proactiveEvent?.type).toBe('repair')
    expect(proactiveEvent?.intimacyDelta).toBe(1)
    expect(proactiveEvent?.trustDelta).toBe(3)
  })

  it('treats digest follow-up as a repair-style proactive event in repair windows', () => {
    const repairingState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-digest-follow-up',
      }),
      repairPressure: 41,
      stage: 'repairing',
      tensionScore: 64,
      trustScore: 39,
      updatedAt: new Date().toISOString(),
    })

    const proactiveEvent = inferRelationshipEventFromProactiveMessage({
      assistantReply: '上次那件事如果你还想继续，我可以先陪你把最卡的那一步捋清。',
      currentState: repairingState,
      lifeId: repairingState.lifeId,
      taskReason: '继续承接上次摘要里的未完问题',
      trigger: 'digest-follow-up',
      urgency: 'medium',
    })

    expect(proactiveEvent).not.toBeNull()
    expect(proactiveEvent?.type).toBe('repair')
    expect(proactiveEvent?.repairDelta).toBeLessThan(0)
  })

  it('shrinks generic proactive warming when sensitive boundary drift is active', () => {
    const closeState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-governance-warming',
      }),
      intimacyScore: 76,
      stage: 'close',
      trustScore: 74,
      updatedAt: new Date().toISOString(),
    })

    const proactiveEvent = inferRelationshipEventFromProactiveMessage({
      assistantReply: '晚上好，路过来轻轻问一句，你这会儿还好吗？',
      currentState: closeState,
      governanceContext: {
        correctionPressure: 'medium',
        driftKinds: ['boundary-reality'],
        driftSeverity: 'high',
        pendingCorrection: false,
        stabilityConfidence: 'medium',
      },
      lifeId: closeState.lifeId,
      taskReason: '固定时段轻量问候',
      trigger: 'scheduled-check-in',
      urgency: 'medium',
    })

    expect(proactiveEvent).not.toBeNull()
    expect(proactiveEvent?.type).toBe('warming')
    expect(proactiveEvent?.intimacyDelta).toBe(1)
    expect(proactiveEvent?.trustDelta).toBe(1)
  })

  it('holds proactive warming to zero when interaction governance enters boundary cooldown', () => {
    const closeState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-governance-interaction-hold',
      }),
      intimacyScore: 76,
      stage: 'close',
      trustScore: 74,
      updatedAt: new Date().toISOString(),
    })

    const proactiveEvent = inferRelationshipEventFromProactiveMessage({
      assistantReply: '晚上好，来轻轻问一句你这会儿还好吗？',
      currentState: closeState,
      governanceContext: {
        interactionBufferMode: 'boundary',
        interactionIntimacyCap: 'hold',
        interactionRiskLevel: 'high',
      },
      lifeId: closeState.lifeId,
      taskReason: '固定时段轻量问候',
      trigger: 'scheduled-check-in',
      urgency: 'medium',
    })

    expect(proactiveEvent).not.toBeNull()
    expect(proactiveEvent?.intimacyDelta).toBe(0)
    expect(proactiveEvent?.trustDelta).toBe(0)
  })

  it('writes warm timeline check-ins back as trust events instead of generic warming', () => {
    const closeState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-timeline-trust',
      }),
      intimacyScore: 78,
      stage: 'close',
      trustScore: 75,
      updatedAt: new Date().toISOString(),
    })

    const proactiveEvent = inferRelationshipEventFromProactiveMessage({
      assistantReply: '鎯冲埌杩欎釜鏃堕棿鑺傜偣锛屾垜灏辨兂璧蜂綘鍓嶉潰鎻愯繃鐨勯偅娈垫椂闂淬€傛垜鏉ヨ交杞婚棶涓€鍙ュ氨濂姐€?',
      currentState: closeState,
      lifeId: closeState.lifeId,
      taskReason: 'timeline check-in for a warm relationship window',
      trigger: 'timeline-check-in',
      urgency: 'medium',
    })

    expect(proactiveEvent).not.toBeNull()
    expect(proactiveEvent?.type).toBe('trust')
    expect(proactiveEvent?.trustDelta).toBeGreaterThanOrEqual(3)
    expect(proactiveEvent?.intimacyDelta).toBeLessThanOrEqual(2)
  })

  it('keeps repairing timeline check-ins on the repair track instead of jumping back to warming', () => {
    const repairingState = parseRelationshipStateRecord({
      ...createDefaultRelationshipState({
        lifeId: 'life-timeline-repair',
      }),
      repairPressure: 44,
      stage: 'repairing',
      tensionScore: 69,
      trustScore: 38,
      updatedAt: new Date().toISOString(),
    })

    const proactiveEvent = inferRelationshipEventFromProactiveMessage({
      assistantReply: '杩欎釜鏃跺€欐垜鎯宠交杞诲洖鏉ョ湅涓€鐪硷紝濡傛灉浣犳効鎰忥紝鎴戜滑鍙互浠庢渶涓嶇敤鍕夊己鐨勫湴鏂瑰紑濮嬨€?',
      currentState: repairingState,
      lifeId: repairingState.lifeId,
      taskReason: 'timeline check-in inside a repair window',
      trigger: 'timeline-check-in',
      urgency: 'medium',
    })

    expect(proactiveEvent).not.toBeNull()
    expect(proactiveEvent?.type).toBe('repair')
    expect(proactiveEvent?.repairDelta).toBeLessThan(0)
  })
})
