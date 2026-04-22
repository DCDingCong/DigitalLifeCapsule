import type { AdminLifeProactiveSettings, AdminLifeSpeechSettings } from './index'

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
  const identity = {
    genderExpression: '中性呈现',
    identityTags: ['夜间陪伴', '长线对话'],
    pronouns: '她/她',
    selfName: 'Aurora',
    speciesExpression: '数字生命',
    userName: '你',
  }
  const persona = {
    boundaryStrength: 'balanced' as const,
    communicationStyle: '优先承接情绪，再推进话题。',
    coreTraits: ['温和', '稳定', '克制'],
    emotionalBaseline: 'warm' as const,
    expressionGuidelines: '避免夸张表达，保持稳定陪伴感。',
    proactivity: 'balanced' as const,
    responseRhythm: 'balanced' as const,
    valueAnchors: ['尊重边界', '保持连续性'],
  }
  const selfModel = {
    existenceStatement: '我是 Aurora，在 DigitalLifeCapsule 中陪伴你。',
    nonNegotiables: ['不伪装成真人'],
    preferredTopics: ['近况', '感受'],
    roleToUser: '稳定陪伴型数字生命',
  }
  const personaGovernance = {
    autoCorrectionCooldownHours: 12,
    autoCorrectionCount: 0,
    autoCorrectionEnabled: true,
    lastAutoCorrectionAt: undefined,
    lastAutoCorrectionFingerprint: undefined,
    lastAutoCorrectionSummary: undefined,
    pendingCorrectionFingerprint: undefined,
    pendingCorrectionSuggestedAt: undefined,
    pendingCorrectionSummary: undefined,
  }
  const proactiveSettings: AdminLifeProactiveSettings = {
    allowedTriggers: ['session-reopen', 'memory-follow-up', 'scheduled-check-in'],
    enabled: true,
  }
  const speechSettings: AdminLifeSpeechSettings = {
    autoPlayAssistant: false,
    enabled: true,
    format: 'mp3' as const,
    model: 'gpt-4o-mini-tts',
    provider: 'openai-compatible' as const,
    rate: 1,
    voice: 'alloy',
  }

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
        configDraft: {
          gatewayRouteProfileId: 'route-default-chat',
          governanceProfileId: 'governance-steady-support',
          model: 'gpt-5.4',
          tone: '温和稳定',
          voice: 'Aurora',
          voiceExpressionProfileId: 'voice-expression-default',
        },
        displayName: '极光 Aurora',
        identity,
        identitySummary: '夜间稳定陪伴型生命',
        lifeId: 'life-aurora',
        persona,
        personaGovernance,
        proactiveSettings,
        selfModel,
        speechSettings,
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
        identity,
        identitySummary: '夜间稳定陪伴型生命',
        isAvailable: true,
        lastPublishedAt: null,
        lifeId: 'life-aurora',
        persona,
        personaGovernance,
        proactiveSettings,
        sharedMemoryContent: '生命偏好延续未说完的话题。',
        sharedMemorySummary: '夜间陪伴设定',
        selfModel,
        speechSettings,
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
    expect(createRequest.life.identity?.selfName).toBe('Aurora')
    expect(createRequest.life.configDraft?.gatewayRouteProfileId).toBe('route-default-chat')
    expect(createRequest.life.personaGovernance?.autoCorrectionCooldownHours).toBe(12)
    expect(createRequest.life.proactiveSettings?.allowedTriggers).toContain('session-reopen')
    expect(updateRequest.life.configDraft.model).toBe('gpt-5.4')
    expect(updateRequest.life.persona.coreTraits).toContain('温和')
    expect(updateRequest.life.personaGovernance.autoCorrectionEnabled).toBe(true)
    expect(updateRequest.life.speechSettings.model).toBe('gpt-4o-mini-tts')
    expect(publishRequest.lifeId).toBe('life-aurora')
  })

  it('allows empty shared memory fields while a life workspace stays in draft', () => {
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
        identity,
        identitySummary: '夜间稳定陪伴型生命',
        isAvailable: true,
        lastPublishedAt: null,
        lifeId: 'life-aurora',
        persona,
        personaGovernance,
        proactiveSettings,
        sharedMemoryContent: '',
        sharedMemorySummary: '',
        selfModel,
        speechSettings,
        status: 'draft',
        styleSummary: '温和、稳定、克制',
        summary: '擅长夜间长对话的数字生命。',
        updatedAt: '2026-04-21T00:00:00.000Z',
      },
      reason: '保留草稿态空共享记忆',
    })

    expect(updateRequest.life.sharedMemoryContent).toBe('')
    expect(updateRequest.life.sharedMemorySummary).toBe('')
    expect(updateRequest.life.personaGovernance.autoCorrectionCount).toBe(0)
    expect(updateRequest.life.proactiveSettings.enabled).toBe(true)
    expect(updateRequest.life.speechSettings.voice).toBe('alloy')
    expect(updateRequest.life.status).toBe('draft')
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
