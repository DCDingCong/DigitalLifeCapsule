import type {
  AuditLogRepository,
  ChannelIdentityRepository,
  ConversationSessionRepository,
  LifeCapabilityConfigRepository,
  LifeUserRelationRepository,
  PrivateLifeMemoryRepository,
  SessionReplyGenerator,
  SharedLifeMemoryRepository,
} from '@digital-life-capsule/life-customer-contracts'

import { createLifeCapabilityConfig, createLifeUserRelation, createPrivateLifeMemory, createSharedLifeMemory, createUser } from '@digital-life-capsule/life-customer-domain'
import { describe, expect, it } from 'vitest'

import { createLifeHubModules } from './index'

describe('life-hub modules', () => {
  const relation = createLifeUserRelation({
    intimacyScore: 42,
    lifeId: 'life-1',
    relationshipState: 'steady-support',
    status: 'active',
    userId: 'user-1',
  })
  const sharedMemory = createSharedLifeMemory({
    content: '这个生命长期把夜间稳定陪伴视为核心设定。',
    lifeId: 'life-1',
    memoryId: 'sm-1',
    status: 'published',
    summary: '夜间稳定陪伴设定',
  })
  const privateMemory = createPrivateLifeMemory({
    content: '用户更愿意在夜里慢慢展开复杂话题。',
    lifeId: 'life-1',
    memoryId: 'pm-1',
    retention: 'long-term',
    summary: '用户偏好夜里慢聊',
    userId: 'user-1',
  })
  const config = createLifeCapabilityConfig({
    configId: 'cfg-1',
    lifeId: 'life-1',
    profile: { model: 'gpt-5.4' },
    scope: 'admin-managed',
  })
  const user = createUser({
    channelIdentities: [
      {
        channel: 'wechat-miniapp',
        channelUserId: 'wx-user-1',
        createdAt: '2026-04-20T00:00:00.000Z',
        isPrimary: true,
        lastVerifiedAt: '2026-04-20T00:00:00.000Z',
      },
    ],
    userId: 'user-1',
  })

  function createDependencies() {
    const auditLogs: unknown[] = []
    const sessions = new Map<string, unknown>()

    const auditLogRepository: AuditLogRepository = {
      append: async (auditLog) => {
        auditLogs.push(auditLog)
      },
      listByTarget: async () => [],
    }
    const channelIdentityRepository: ChannelIdentityRepository = {
      findUserByChannelIdentity: async (_channel, channelUserId) => channelUserId === 'wx-user-1' ? user : null,
    }
    const conversationSessionRepository: ConversationSessionRepository = {
      getBySessionId: async sessionId => sessions.get(sessionId) as never ?? null,
      upsert: async (session) => {
        sessions.set(session.sessionId, session)
      },
    }
    const lifeCapabilityConfigRepository: LifeCapabilityConfigRepository = {
      getPublishedByLifeId: async () => null,
      publish: async () => {},
    }
    const lifeUserRelationRepository: LifeUserRelationRepository = {
      getByLifeUser: async () => relation,
      upsert: async () => {},
    }
    const privateLifeMemoryRepository: PrivateLifeMemoryRepository = {
      listByLifeUser: async () => [privateMemory],
    }
    const replyGenerator: SessionReplyGenerator = {
      generateReply: async ({ privateMemories, sharedMemories }) => `shared=${sharedMemories.length};private=${privateMemories.length}`,
    }
    const sharedLifeMemoryRepository: SharedLifeMemoryRepository = {
      listPublishedByLifeId: async () => [sharedMemory],
    }

    return {
      auditLogRepository,
      auditLogs,
      channelIdentityRepository,
      conversationSessionRepository,
      lifeCapabilityConfigRepository,
      lifeUserRelationRepository,
      privateLifeMemoryRepository,
      replyGenerator,
      sharedLifeMemoryRepository,
      sessions,
    }
  }

  it('assembles session context and returns a reply through the session module', async () => {
    const deps = createDependencies()
    const modules = createLifeHubModules(deps)

    const response = await modules.session.handleTurn({
      context: {
        actorRole: 'user',
        channel: 'wechat-miniapp',
        lifeId: 'life-1',
        requestId: 'req-1',
        sessionId: 'session-1',
        traceId: 'trace-1',
        userId: 'user-1',
      },
      userMessage: '我想继续昨天没说完的事。',
    })

    expect(response.reply).toBe('shared=1;private=1')
    expect(response.relation?.relationId).toBe(relation.relationId)
    expect(response.usedSharedMemoryIds).toEqual(['sm-1'])
    expect(response.usedPrivateMemoryIds).toEqual(['pm-1'])
  })

  it('resolves a bound channel identity', async () => {
    const modules = createLifeHubModules(createDependencies())
    const response = await modules.identity.resolve({
      channel: 'wechat-miniapp',
      channelUserId: 'wx-user-1',
    })

    expect(response.bindingStatus).toBe('bound')
    expect(response.user?.userId).toBe('user-1')
  })

  it('enforces admin-only sensitive reads and records publish/read audit logs', async () => {
    const deps = createDependencies()
    const modules = createLifeHubModules(deps)

    await expect(modules.admin.sensitiveRead({
      action: 'read-sensitive',
      context: {
        actorRole: 'platform-operator',
        channel: 'web',
        lifeId: 'life-1',
        requestId: 'req-2',
        sessionId: 'session-1',
        traceId: 'trace-2',
        userId: 'operator-1',
      },
      reason: '越权读取应被阻止',
      targetId: relation.relationId,
      targetType: 'LifeUserRelation',
    })).rejects.toThrow('Only platform-admin can perform this action.')

    const publishResponse = await modules.admin.publishConfig({
      config,
      context: {
        actorRole: 'platform-admin',
        channel: 'web',
        lifeId: 'life-1',
        requestId: 'req-3',
        sessionId: 'session-1',
        traceId: 'trace-3',
        userId: 'admin-1',
      },
      reason: '发布生命能力配置',
    })
    const readResponse = await modules.admin.sensitiveRead({
      action: 'read-sensitive',
      context: {
        actorRole: 'platform-admin',
        channel: 'web',
        lifeId: 'life-1',
        requestId: 'req-4',
        sessionId: 'session-1',
        traceId: 'trace-4',
        userId: 'admin-1',
      },
      reason: '排查关系恢复问题',
      targetId: relation.relationId,
      targetType: 'LifeUserRelation',
    })

    expect(publishResponse.published).toBe(true)
    expect(readResponse.canRead).toBe(true)
    expect(deps.auditLogs).toHaveLength(2)
  })
})
