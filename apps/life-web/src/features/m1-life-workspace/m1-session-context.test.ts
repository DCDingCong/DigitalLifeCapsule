import {
  createLifeRecord,
  createProactiveInteractionTask,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  updateLifeRecord,
  updateTemporarySessionDigest,
} from '@digital-life-capsule/life-core'
import { createPrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import { createDefaultRelationshipState } from '@digital-life-capsule/life-relationship'
import { describe, expect, it } from 'vitest'

import {
  buildM1AssistantChatMessages,
  buildM1ProactiveChatMessages,
  m1AssistantRecentWindowSize,
  m1ProactiveRecentWindowSize,
} from './m1-session-context'

describe('m1-session-context', () => {
  it('assembles assistant chat messages with digest and a capped recent window', () => {
    const life = updateLifeRecord(createLifeRecord({
      displayName: '小舟',
      summary: '用于验证上下文组装层。',
    }), {
      persona: {
        communicationStyle: '自然、克制、稳定。',
        coreTraits: ['稳定', '克制'],
        valueAnchors: ['尊重边界'],
      },
      selfModel: {
        existenceStatement: '我会在本地工作空间中持续陪伴用户。',
        roleToUser: '稳定陪伴者',
      },
    })

    const memoryEntry = createPrivateMemoryEntry({
      content: '用户表达：他最近对周会有持续焦虑。\n本轮回应：先把最靠近今天的压力点拆开来看。',
      importanceScore: 4,
      kind: 'emotion',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户最近对周会有持续焦虑',
    })

    const session = updateTemporarySessionDigest(
      createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      {
        summary: '更早对话主要围绕：失眠、周会焦虑。',
        activeTopics: ['失眠', '周会焦虑'],
        emotionalTone: '紧绷但愿意求助',
        unresolvedQuestions: ['这周怎么把周会前的压力压下来'],
        updatedAt: new Date().toISOString(),
      },
    )

    const sessionWithMessages = {
      ...session,
      messages: Array.from({ length: 12 }, (_, index) =>
        createTemporarySessionMessage({
          content: index % 2 === 0 ? `用户消息 ${index}` : `助手消息 ${index}`,
          role: index % 2 === 0 ? 'user' : 'assistant',
        })),
    }

    const messages = buildM1AssistantChatMessages({
      life,
      memoryEntries: [memoryEntry],
      recalledMemoryEntries: [memoryEntry],
      relationshipEvents: [],
      relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
      session: sessionWithMessages,
    })

    expect(messages).toHaveLength(m1AssistantRecentWindowSize + 1)
    expect(messages[0]?.role).toBe('system')
    expect(messages[0]?.content).toContain('更早会话摘要')
    expect(messages[0]?.content).toContain('失眠、周会焦虑')
    expect(messages.at(-1)?.content).toBe('助手消息 11')
  })

  it('assembles proactive chat messages with trigger-specific guidance', () => {
    const life = createLifeRecord({
      displayName: '小舟',
      summary: '用于验证主动消息上下文。',
    })
    const memoryEntry = createPrivateMemoryEntry({
      content: '关系触发：用户昨天情绪偏低。\n生命回应：今晚我会更轻一点地跟进。',
      importanceScore: 4,
      kind: 'relationship',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户昨天情绪偏低',
    })
    const task = createProactiveInteractionTask({
      lifeId: life.lifeId,
      reason: '记忆跟进：用户昨天情绪偏低',
      source: 'follow-up',
      trigger: 'memory-follow-up',
      urgency: 'medium',
    })
    const session = {
      ...createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      messages: Array.from({ length: 8 }, (_, index) =>
        createTemporarySessionMessage({
          content: `消息 ${index}`,
          role: index % 2 === 0 ? 'user' : 'assistant',
        })),
    }

    const messages = buildM1ProactiveChatMessages({
      life,
      memoryEntries: [memoryEntry],
      recalledMemoryEntries: [memoryEntry],
      relationshipEvents: [],
      relationshipState: {
        ...createDefaultRelationshipState({ lifeId: life.lifeId }),
        stage: 'repairing',
      },
      session,
      task,
    })

    expect(messages).toHaveLength(m1ProactiveRecentWindowSize + 1)
    expect(messages[0]?.content).toContain('你现在不是在回复用户')
    expect(messages[0]?.content).toContain('记忆跟进：用户昨天情绪偏低')
    expect(messages[0]?.content).toContain('触发策略（memory-follow-up）')
    expect(messages[0]?.content).toContain('关系节奏（repairing）')
    expect(messages[0]?.content).toContain('长度策略')
    expect(messages.at(-1)?.content).toBe('消息 7')
  })

  it('uses stricter cold-start guidance for stranger-stage proactive messages', () => {
    const life = updateLifeRecord(createLifeRecord({
      displayName: '初见',
      summary: '用于验证冷启动 prompt 约束。',
    }), {
      persona: {
        proactivity: 'low',
      },
    })
    const task = createProactiveInteractionTask({
      lifeId: life.lifeId,
      reason: '冷启动破冰：空会话已持续 90 分钟，适合发起轻量问候。',
      source: 'scheduled',
      trigger: 'cold-start',
      urgency: 'low',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })

    const messages = buildM1ProactiveChatMessages({
      life,
      memoryEntries: [],
      recalledMemoryEntries: [],
      relationshipEvents: [],
      relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
      session,
      task,
    })

    expect(messages[0]?.content).toContain('触发策略（cold-start）')
    expect(messages[0]?.content).toContain('关系节奏（stranger）')
    expect(messages[0]?.content).toContain('主动性约束：保持更保守')
    expect(messages[0]?.content).toContain('35-50 字')
  })

  it('uses digest follow-up guidance for unresolved summary questions', () => {
    const life = createLifeRecord({
      displayName: '摘要续接',
      summary: '用于验证摘要续接 prompt。',
    })
    const task = createProactiveInteractionTask({
      lifeId: life.lifeId,
      reason: '摘要跟进：继续承接“周会前要不要先和主管同步”',
      source: 'follow-up',
      trigger: 'digest-follow-up',
      urgency: 'medium',
    })
    const session = updateTemporarySessionDigest(
      createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      {
        activeTopics: ['周会'],
        emotionalTone: '谨慎',
        summary: '上次主要在讨论周会压力。',
        unresolvedQuestions: ['周会前要不要先和主管同步'],
        updatedAt: new Date().toISOString(),
      },
    )

    const messages = buildM1ProactiveChatMessages({
      life,
      memoryEntries: [],
      recalledMemoryEntries: [],
      relationshipEvents: [],
      relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
      session,
      task,
    })

    expect(messages[0]?.content).toContain('触发策略（digest-follow-up）')
    expect(messages[0]?.content).toContain('只承接一个摘要焦点')
  })

  it('uses timeline check-in guidance for anniversary memories', () => {
    const life = createLifeRecord({
      displayName: '时间节点',
      summary: '用于验证时间节点 prompt。',
    })
    const memoryEntry = createPrivateMemoryEntry({
      content: '去年的今天，用户说终于把简历投出去了。',
      importanceScore: 5,
      kind: 'self',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户去年今天投出了简历',
    })
    const task = createProactiveInteractionTask({
      lifeId: life.lifeId,
      reason: '时间节点跟进：今天适合轻提“用户去年今天投出了简历”',
      source: 'scheduled',
      trigger: 'timeline-check-in',
      urgency: 'low',
    })

    const messages = buildM1ProactiveChatMessages({
      life,
      memoryEntries: [memoryEntry],
      recalledMemoryEntries: [memoryEntry],
      relationshipEvents: [],
      relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
      session: createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
      task,
    })

    expect(messages[0]?.content).toContain('触发策略（timeline-check-in）')
    expect(messages[0]?.content).toContain('不制造纪念日式情绪')
  })

  it('includes interpretation, governance and presentation guidance in assistant prompts', () => {
    const life = updateLifeRecord(createLifeRecord({
      displayName: '治理生命',
      summary: '用于验证诠释和治理提示。',
    }), {
      interactionGovernance: {
        allowedProactiveTriggers: ['memory-follow-up'],
        bufferMode: 'repair',
        eventTypes: ['repair-bid'],
        inertiaHours: 12,
        intimacyCap: 'slow',
        irreversibleTraceWeight: 0.4,
        refusalMode: 'soft',
        riskLevel: 'medium',
        summary: '当前应维持低压修复窗口。',
        suppressedProactiveTriggers: ['scheduled-check-in', 'session-reopen'],
        updatedAt: '2026-04-18T10:00:00.000Z',
      },
      interpretationSummary: {
        actionBiases: ['offer-repair', 'avoid-escalation'],
        emotionalImplications: ['关系修复意愿上升'],
        summary: '当前主要解释为 repair-seeking，不确定性为 low。',
        topHypothesisKinds: ['repair-seeking'],
        uncertaintyLevel: 'low',
        updatedAt: '2026-04-18T10:00:00.000Z',
      },
    })

    const messages = buildM1AssistantChatMessages({
      life,
      memoryEntries: [],
      recalledMemoryEntries: [],
      relationshipEvents: [],
      relationshipState: {
        ...createDefaultRelationshipState({ lifeId: life.lifeId }),
        stage: 'repairing',
      },
      session: createTemporarySessionRecord({
        lifeId: life.lifeId,
        workspaceId: life.workspaceId,
      }),
    })

    expect(messages[0]?.content).toContain('当前互动诠释')
    expect(messages[0]?.content).toContain('当前交互治理')
    expect(messages[0]?.content).toContain('当前表现策略')
    expect(messages[0]?.content).toContain('低压承接')
  })
})
