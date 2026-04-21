import { describe, expect, it } from 'vitest'

import {
  createRequestContext,
  LIFE_HUB_MODULE_CONTRACTS,
  parseAdminCreateLifeWorkspaceRequest,
  parseAdminPublishLifeWorkspaceRequest,
  parseAdminSensitiveReadRequest,
  parseAdminUpdateLifeWorkspaceRequest,
  parseIdentityResolveRequest,
  parseMemoryReadRequest,
  parseRelationReadRequest,
  parseSessionTurnRequest,
} from './index'

describe('life-customer-contracts request context and contracts', () => {
  const context = createRequestContext({
    actorRole: 'user',
    channel: 'wechat-miniapp',
    lifeId: 'life-1',
    requestId: 'request-1',
    sessionId: 'session-1',
    traceId: 'trace-1',
    userId: 'user-1',
  })

  it('validates a unified request context', () => {
    expect(context.channel).toBe('wechat-miniapp')
    expect(context.userId).toBe('user-1')
  })

  it('validates session, relation and memory read requests with the same context', () => {
    const sessionTurn = parseSessionTurnRequest({
      context,
      userMessage: '今晚我有点想继续聊上次没说完的事。',
    })
    const relationRead = parseRelationReadRequest({ context })
    const memoryRead = parseMemoryReadRequest({
      context,
      limit: 3,
      query: '上次没说完的事情',
    })

    expect(sessionTurn.context.traceId).toBe('trace-1')
    expect(relationRead.context.lifeId).toBe('life-1')
    expect(memoryRead.limit).toBe(3)
  })

  it('validates identity and admin sensitive read requests', () => {
    const identity = parseIdentityResolveRequest({
      channel: 'web',
      channelUserId: 'web-user-1',
    })
    const adminRead = parseAdminSensitiveReadRequest({
      action: 'read-sensitive',
      context: {
        ...context,
        actorRole: 'platform-admin',
      },
      reason: '排查用户关系恢复异常',
      targetId: 'relation:life-1:user-1',
      targetType: 'LifeUserRelation',
    })

    expect(identity.channel).toBe('web')
    expect(adminRead.context.actorRole).toBe('platform-admin')
  })

  it('validates admin life workspace create, update and publish requests', () => {
    const createRequest = parseAdminCreateLifeWorkspaceRequest({
      context: {
        ...context,
        actorRole: 'platform-admin',
      },
      life: {
        displayName: '极光 Aurora',
        identitySummary: '夜间稳定陪伴型生命',
        lifeId: 'life-aurora',
        styleSummary: '温和、稳定、克制',
        summary: '擅长夜间长对话的数字生命。',
      },
      reason: '创建生命草稿',
    })
    const updateRequest = parseAdminUpdateLifeWorkspaceRequest({
      context: {
        ...context,
        actorRole: 'platform-admin',
      },
      life: {
        configDraft: {
          model: 'gpt-5.4',
          tone: '温和稳定',
          voice: 'Aurora',
        },
        createdAt: '2026-04-21T00:00:00.000Z',
        displayName: '极光 Aurora',
        identitySummary: '夜间稳定陪伴型生命',
        isAvailable: true,
        lastPublishedAt: null,
        lifeId: 'life-aurora',
        sharedMemoryContent: '生命偏好延续未说完的话题。',
        sharedMemorySummary: '夜间陪伴设定',
        status: 'draft',
        styleSummary: '温和、稳定、克制',
        summary: '擅长夜间长对话的数字生命。',
        updatedAt: '2026-04-21T00:00:00.000Z',
      },
      reason: '更新生命草稿',
    })
    const publishRequest = parseAdminPublishLifeWorkspaceRequest({
      context: {
        ...context,
        actorRole: 'platform-admin',
      },
      lifeId: 'life-aurora',
      reason: '发布生命',
    })

    expect(createRequest.life.lifeId).toBe('life-aurora')
    expect(updateRequest.life.configDraft.model).toBe('gpt-5.4')
    expect(publishRequest.lifeId).toBe('life-aurora')
  })
})

describe('life-customer-contracts life-hub module contracts', () => {
  it('declares the expected life-hub modules', () => {
    expect(LIFE_HUB_MODULE_CONTRACTS.map(item => item.module)).toEqual([
      'session',
      'relation',
      'memory',
      'identity',
      'admin',
    ])
  })
})
