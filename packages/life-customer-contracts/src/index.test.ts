import type {
  AdminLifeInteractionGovernanceSummary,
  AdminLifeInterpretationSummary,
  AdminLifeProactiveSettings,
  AdminLifeSpeechSettings,
  AdminLifeVoiceAssetPackageSummary,
  AdminLifeVoicePackSummary,
} from './index'

import { describe, expect, it } from 'vitest'

import {
  createRequestContext,
  LIFE_HUB_MODULE_CONTRACTS,
  parseAdminCreateLifeWorkspaceRequest,
  parseAdminPublishLifeWorkspaceRequest,
  parseAdminSensitiveReadRequest,
  parseAdminUpsertProviderSecretProfileRequest,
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
  const personaState = {
    mode: 'supporting' as const,
    reason: '最近会话以稳定承接和低压支持为主。',
    stability: 'steady' as const,
    updatedAt: '2026-04-22T06:00:00.000Z',
  }
  const interactionGovernance: AdminLifeInteractionGovernanceSummary = {
    allowedProactiveTriggers: ['memory-follow-up', 'session-reopen'],
    bufferMode: 'repair' as const,
    eventTypes: ['repair-window-opened', 'boundary-softened'],
    inertiaHours: 12,
    intimacyCap: 'slow' as const,
    irreversibleTraceWeight: 0.35,
    refusalMode: 'soft' as const,
    riskLevel: 'medium' as const,
    summary: '当前处于修复窗口，允许低压跟进，但关系推进保持放缓。',
    suppressedProactiveTriggers: ['cold-start', 'scheduled-check-in'],
    updatedAt: '2026-04-22T06:05:00.000Z',
  }
  const interpretationSummary: AdminLifeInterpretationSummary = {
    actionBiases: ['优先承接', '避免突然推进关系'],
    emotionalImplications: ['谨慎靠近', '仍在观察对方反馈'],
    summary: '更适合按修复期互动理解当前关系，不宜快速升温。',
    topHypothesisKinds: ['repair', 'boundary-check'],
    uncertaintyLevel: 'medium' as const,
    updatedAt: '2026-04-22T06:06:00.000Z',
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
  const voicePacks: AdminLifeVoicePackSummary[] = [
    {
      assetPackageId: '',
      createdAt: '2026-04-22T05:55:00.000Z',
      description: '根据当前语音设置自动生成的引用式语音包',
      language: 'zh-CN',
      lifeId: 'life-aurora',
      model: 'gpt-4o-mini-tts',
      name: 'Aurora 当前语音',
      previewText: '你好，我会沿用当前启用的语音参数继续和你说话。',
      primarySampleId: '',
      provider: 'openai-compatible',
      rate: 1,
      sortOrder: 0,
      sourceType: 'provider-reference',
      updatedAt: '2026-04-22T05:55:00.000Z',
      voiceId: 'alloy',
      voicePackId: 'voice-pack-current',
    },
  ]
  const voiceAssetPackages: AdminLifeVoiceAssetPackageSummary[] = [
    {
      assetIds: ['asset-aurora-sample-1'],
      assetPackageId: 'asset-package-aurora',
      createdAt: '2026-04-22T05:50:00.000Z',
      description: 'Aurora 用户导入语音的本地资产包',
      lifeId: 'life-aurora',
      linkedVoicePackIds: ['voice-pack-current'],
      linkedVoicePackNames: ['Aurora 当前语音'],
      name: 'Aurora 当前语音 资产包',
      primarySampleId: 'sample-aurora-1',
      sampleCount: 1,
      samples: [
        {
          assetId: 'asset-aurora-sample-1',
          fileName: 'aurora-sample-1.wav',
          importedAt: '2026-04-22T05:50:00.000Z',
          isPrimary: true,
          mimeType: 'audio/wav',
          sampleId: 'sample-aurora-1',
          sizeBytes: 20480,
          voicePackId: 'voice-pack-current',
          voicePackName: 'Aurora 当前语音',
        },
      ],
      sourceType: 'sample-import',
      updatedAt: '2026-04-22T05:55:00.000Z',
    },
  ]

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

  it('validates provider secret draft inputs with preserveKeys', () => {
    const request = parseAdminUpsertProviderSecretProfileRequest({
      context: {
        ...context,
        actorRole: 'platform-admin',
      },
      profile: {
        configJson: '{"baseUrl":"https://api.openai.com/v1"}',
        label: 'OpenAI 主力通道',
        preserveKeys: ['apiKey'],
        profileType: 'model-provider',
        summary: '用于正式模型路由的主力 Provider 档案',
      },
      reason: '更新 Provider 密钥档案',
    })

    expect(request.profile.preserveKeys).toEqual(['apiKey'])
    expect(request.profile.profileType).toBe('model-provider')
  })

  it('validates admin life workspace create, update and publish requests', () => {
    const createRequest = parseAdminCreateLifeWorkspaceRequest({
      context: {
        ...context,
        actorRole: 'platform-admin',
      },
      life: {
        activeVoicePackId: 'voice-pack-current',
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
        voicePacks,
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
        activeVoicePackId: 'voice-pack-current',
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
        interactionGovernance,
        persona,
        personaState,
        personaGovernance,
        proactiveSettings,
        sharedMemoryContent: '生命偏好延续未说完的话题。',
        sharedMemorySummary: '夜间陪伴设定',
        selfModel,
        speechSettings,
        status: 'draft',
        styleSummary: '温和、稳定、克制',
        summary: '擅长夜间长对话的数字生命。',
        interpretationSummary,
        updatedAt: '2026-04-21T00:00:00.000Z',
        voiceAssetPackages,
        voicePacks,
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
    expect(createRequest.life.activeVoicePackId).toBe('voice-pack-current')
    expect(createRequest.life.voicePacks?.[0]?.voiceId).toBe('alloy')
    expect(updateRequest.life.configDraft.model).toBe('gpt-5.4')
    expect(updateRequest.life.persona.coreTraits).toContain('温和')
    expect(updateRequest.life.personaState.mode).toBe('supporting')
    expect(updateRequest.life.interactionGovernance?.riskLevel).toBe('medium')
    expect(updateRequest.life.personaGovernance.autoCorrectionEnabled).toBe(true)
    expect(updateRequest.life.interpretationSummary?.uncertaintyLevel).toBe('medium')
    expect(updateRequest.life.speechSettings.model).toBe('gpt-4o-mini-tts')
    expect(updateRequest.life.voiceAssetPackages[0]?.sampleCount).toBe(1)
    expect(updateRequest.life.voicePacks[0]?.sourceType).toBe('provider-reference')
    expect(publishRequest.lifeId).toBe('life-aurora')
  })

  it('allows empty shared memory fields while a life workspace stays in draft', () => {
    const updateRequest = parseAdminUpdateLifeWorkspaceRequest({
      context: {
        ...context,
        actorRole: 'platform-admin',
      },
      life: {
        activeVoicePackId: 'voice-pack-current',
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
        interactionGovernance,
        persona,
        personaState,
        personaGovernance,
        proactiveSettings,
        sharedMemoryContent: '',
        sharedMemorySummary: '',
        selfModel,
        speechSettings,
        status: 'draft',
        styleSummary: '温和、稳定、克制',
        summary: '擅长夜间长对话的数字生命。',
        interpretationSummary,
        updatedAt: '2026-04-21T00:00:00.000Z',
        voiceAssetPackages,
        voicePacks,
      },
      reason: '保留草稿态空共享记忆',
    })

    expect(updateRequest.life.sharedMemoryContent).toBe('')
    expect(updateRequest.life.sharedMemorySummary).toBe('')
    expect(updateRequest.life.personaGovernance.autoCorrectionCount).toBe(0)
    expect(updateRequest.life.personaState.reason).toContain('稳定承接')
    expect(updateRequest.life.proactiveSettings.enabled).toBe(true)
    expect(updateRequest.life.interactionGovernance?.allowedProactiveTriggers).toContain('memory-follow-up')
    expect(updateRequest.life.speechSettings.voice).toBe('alloy')
    expect(updateRequest.life.activeVoicePackId).toBe('voice-pack-current')
    expect(updateRequest.life.voiceAssetPackages[0]?.sourceType).toBe('sample-import')
    expect(updateRequest.life.voicePacks[0]?.name).toBe('Aurora 当前语音')
    expect(updateRequest.life.interpretationSummary?.topHypothesisKinds).toContain('repair')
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
