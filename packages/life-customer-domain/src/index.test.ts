import { describe, expect, it } from 'vitest'

import {
  buildCrossChannelSessionRecoveryKey,
  buildLifeUserRelationId,
  createConversationSession,
  createLifeCapabilityConfig,
  createLifeCoreProfileVersion,
  createLifeUserExpressionVersion,
  createLifeUserRelation,
  createPrivateLifeMemory,
  createSharedLifeMemory,
  createUser,
  CUSTOMER_DOMAIN_INDEX_SPECS,
  CUSTOMER_DOMAIN_LIFECYCLE_MAP,
  parseCrossChannelSessionRecoveryKey,
} from './index'

describe('life-customer-domain entity builders', () => {
  it('builds a user with unified channel identities', () => {
    const user = createUser({
      channelIdentities: [
        {
          channel: 'web',
          channelUserId: 'web-user-1',
          createdAt: '2026-04-20T00:00:00.000Z',
          isPrimary: true,
          lastVerifiedAt: '2026-04-20T00:00:00.000Z',
        },
      ],
      displayName: '测试用户',
      userId: 'user-1',
    })

    expect(user.userId).toBe('user-1')
    expect(user.status).toBe('pending')
    expect(user.channelIdentities).toHaveLength(1)
  })

  it('builds relation and private memory with the same lifeId + userId relation key', () => {
    const relation = createLifeUserRelation({
      lifeId: 'life-1',
      userId: 'user-1',
    })

    const memory = createPrivateLifeMemory({
      content: '用户更喜欢夜里慢聊。',
      lifeId: 'life-1',
      memoryId: 'pm-1',
      retention: 'long-term',
      summary: '用户偏好夜里慢聊',
      userId: 'user-1',
    })

    expect(relation.relationId).toBe(buildLifeUserRelationId('life-1', 'user-1'))
    expect(memory.relationId).toBe(relation.relationId)
  })

  it('builds shared memory, config and versions with publish-aware lifecycle defaults', () => {
    const sharedMemory = createSharedLifeMemory({
      content: '这个生命长期记得自己以夜间陪伴和稳定倾听见长。',
      lifeId: 'life-1',
      memoryId: 'sm-1',
      summary: '生命夜间陪伴设定',
    })
    const config = createLifeCapabilityConfig({
      configId: 'cfg-1',
      lifeId: 'life-1',
      profile: { model: 'gpt-5.4', voice: 'calm' },
      scope: 'admin-managed',
    })
    const coreVersion = createLifeCoreProfileVersion({
      coreIdentitySummary: '稳定夜间陪伴型数字生命',
      lifeId: 'life-1',
      summary: '夜间陪伴核心设定',
      versionId: 'core-v1',
    })
    const expressionVersion = createLifeUserExpressionVersion({
      expressionNotes: '面向 user-1 时语气更直接、更低压。',
      lifeId: 'life-1',
      relationId: buildLifeUserRelationId('life-1', 'user-1'),
      source: 'relationship-evolution',
      userId: 'user-1',
      versionId: 'expr-v1',
    })

    expect(sharedMemory.status).toBe('draft')
    expect(config.status).toBe('draft')
    expect(coreVersion.status).toBe('draft')
    expect(expressionVersion.status).toBe('draft')
  })

  it('builds a conversation session and round-trips a cross-channel recovery key', () => {
    const session = createConversationSession({
      channel: 'wechat-miniapp',
      channelSessionId: 'wx-thread-1',
      lifeId: 'life-1',
      sessionId: 'session-1',
      userId: 'user-1',
    })

    const key = buildCrossChannelSessionRecoveryKey({
      channel: session.channel,
      lifeId: session.lifeId,
      sessionId: session.sessionId,
      userId: session.userId,
    })
    const parsed = parseCrossChannelSessionRecoveryKey(key)

    expect(parsed).toEqual({
      channel: 'wechat-miniapp',
      lifeId: 'life-1',
      sessionId: 'session-1',
      userId: 'user-1',
    })
  })
})

describe('life-customer-domain metadata', () => {
  it('declares the expected primary and secondary indexes for relation and memory isolation', () => {
    expect(CUSTOMER_DOMAIN_INDEX_SPECS.lifeUserRelation.primary).toEqual(['relationId'])
    expect(CUSTOMER_DOMAIN_INDEX_SPECS.lifeUserRelation.secondary).toContainEqual(['lifeId', 'userId'])
    expect(CUSTOMER_DOMAIN_INDEX_SPECS.privateLifeMemory.secondary).toContainEqual(['lifeId', 'userId', 'retention', 'updatedAt'])
    expect(CUSTOMER_DOMAIN_INDEX_SPECS.conversationSession.secondary).toContainEqual(['channel', 'channelSessionId'])
  })

  it('declares lifecycle maps for user, relation, memory, config and session entities', () => {
    expect(CUSTOMER_DOMAIN_LIFECYCLE_MAP.user).toEqual(['pending', 'active', 'suspended', 'deleted'])
    expect(CUSTOMER_DOMAIN_LIFECYCLE_MAP.lifeUserRelation).toEqual(['new', 'active', 'paused', 'archived'])
    expect(CUSTOMER_DOMAIN_LIFECYCLE_MAP.sharedLifeMemory).toEqual(['draft', 'published', 'archived'])
    expect(CUSTOMER_DOMAIN_LIFECYCLE_MAP.session).toEqual(['active', 'closed', 'archived'])
  })
})
