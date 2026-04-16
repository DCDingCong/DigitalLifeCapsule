import { describe, expect, it } from 'vitest'

import {
  applyRelationshipEvent,
  buildRelationshipPromptContext,
  createDefaultRelationshipState,
  createRelationshipEvent,
  describeRelationshipEventImpact,
  explainRelationshipStage,
  inferRelationshipEventFromTurn,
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
      summary: '上一轮发生误会，关系进入紧张窗口。',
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

    expect(promptContext).toContain('当前回复策略：')
    expect(promptContext).toContain('阶段原因：')
    expect(promptContext).toContain('重点：')
    expect(promptContext).toContain('避免：')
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
})
