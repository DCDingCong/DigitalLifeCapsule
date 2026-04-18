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
      displayName: '山',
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

  it('assembles proactive chat messages with a smaller recent window and task metadata', () => {
    const life = createLifeRecord({
      displayName: '山',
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
      relationshipState: createDefaultRelationshipState({ lifeId: life.lifeId }),
      session,
      task,
    })

    expect(messages).toHaveLength(m1ProactiveRecentWindowSize + 1)
    expect(messages[0]?.content).toContain('你现在不是在回复用户')
    expect(messages[0]?.content).toContain('记忆跟进：用户昨天情绪偏低')
    expect(messages[0]?.content).toContain('当前可参考的主动召回记忆')
    expect(messages.at(-1)?.content).toBe('消息 7')
  })
})
