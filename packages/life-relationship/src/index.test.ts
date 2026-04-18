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
})
