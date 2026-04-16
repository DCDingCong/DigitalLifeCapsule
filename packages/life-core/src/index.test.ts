import { describe, expect, it } from 'vitest'

import {
  appendMessagesToTemporarySession,
  buildLifePersonaPromptContext,
  buildLifePersonaRegressionSnapshot,
  createLifeRecord,
  createProactiveInteractionTask,
  createTemporaryAssistantReplyGroup,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  replaceTemporarySessionMessageWithMessages,
  resolveNextLifePersonaState,
  splitTemporaryAssistantReplyContent,
  updateLifeRecord,
} from './index'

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
          existenceStatement: '我是在本地工作空间中持续陪伴用户的数字生命。',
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
