import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { createLifeHubModules } from './index'
import { createDemoReplyGenerator, createSqliteBackedPersistence } from './persistence'

async function createModules() {
  const dir = await mkdtemp(join(tmpdir(), 'life-hub-modules-'))

  const persistence = createSqliteBackedPersistence({
    databaseFilePath: join(dir, 'life-hub.sqlite'),
    defaultAdminPassword: 'ChangeMe123!',
    defaultAdminUsername: 'admin',
    secretKey: 'life-hub-test-secret',
  })

  return createLifeHubModules({
    ...persistence,
    replyGenerator: createDemoReplyGenerator(),
  })
}

function createAdminContext(lifeId: string) {
  return {
    actorRole: 'platform-admin' as const,
    channel: 'web' as const,
    lifeId,
    requestId: `req-${lifeId}`,
    sessionId: `session-${lifeId}`,
    traceId: `trace-${lifeId}`,
    userId: 'admin-default',
  }
}

describe('life-hub modules', () => {
  it('assembles session context and returns a reply through the session module', async () => {
    const modules = await createModules()

    const response = await modules.session.handleTurn({
      context: {
        actorRole: 'user',
        channel: 'wechat-miniapp',
        lifeId: 'life-aurora',
        requestId: 'req-session',
        sessionId: 'session-session',
        traceId: 'trace-session',
        userId: 'user-demo',
      },
      userMessage: '我想继续昨天没说完的话。',
    })

    expect(response.session.lifeId).toBe('life-aurora')
    expect(response.relation?.userId).toBe('user-demo')
    expect(response.usedSharedMemoryIds.length).toBeGreaterThan(0)
    expect(response.usedPrivateMemoryIds.length).toBeGreaterThan(0)
    expect(response.reply.length).toBeGreaterThan(0)
  })

  it('resolves a bound channel identity and supports admin login lifecycle', async () => {
    const modules = await createModules()

    const identity = await modules.identity.resolve({
      channel: 'wechat-miniapp',
      channelUserId: 'wx-user-1',
    })

    expect(identity.bindingStatus).toBe('bound')
    expect(identity.user?.userId).toBe('user-demo')

    const login = await modules.admin.login({
      password: 'ChangeMe123!',
      username: 'admin',
    })
    expect(login.account.username).toBe('admin')

    const current = await modules.admin.getCurrentAdmin(login.accessToken)
    expect(current.account.accountId).toBe(login.account.accountId)

    const logout = await modules.admin.logout(login.accessToken)
    expect(logout.loggedOut).toBe(true)
  })

  it('supports provider secrets and platform config profiles as formal config center objects', async () => {
    const modules = await createModules()
    const context = createAdminContext('platform-config-center')

    const secretDraft = await modules.admin.upsertProviderSecretProfile({
      context,
      profile: {
        configJson: JSON.stringify({
          apiKey: 'sk-test-gateway',
          baseUrl: 'https://gateway.example.com',
        }),
        label: '测试网关密钥',
        profileType: 'gateway-provider',
        summary: '供测试环境使用的网关密钥档案',
      },
      reason: '创建 Provider 密钥档案',
    })

    expect(secretDraft.profile.status).toBe('draft')
    expect(secretDraft.profile.maskedConfig.apiKey).toBe('sk****ay')
    expect(secretDraft.profile.maskedConfig.baseUrl).toBe('https://gateway.example.com')

    const secretUpdated = await modules.admin.upsertProviderSecretProfile({
      context,
      profile: {
        configJson: JSON.stringify({
          baseUrl: 'https://gateway-updated.example.com',
        }),
        label: '测试网关密钥',
        preserveKeys: ['apiKey'],
        profileId: secretDraft.profile.profileId,
        profileType: 'gateway-provider',
        summary: '供测试环境使用的网关密钥档案（更新）',
      },
      reason: '更新 Provider 密钥档案',
    })

    expect(secretUpdated.profile.status).toBe('draft')
    expect(secretUpdated.profile.maskedConfig.apiKey).toBe('sk****ay')
    expect(secretUpdated.profile.maskedConfig.baseUrl).toBe('https://gateway-updated.example.com')

    const secretPublished = await modules.admin.publishProviderSecretProfile({
      context,
      profileId: secretUpdated.profile.profileId,
      reason: '发布 Provider 密钥档案',
    })
    expect(secretPublished.profile.status).toBe('published')

    const routeDraft = await modules.admin.upsertPlatformConfigProfile({
      context,
      profile: {
        config: {
          defaultModel: 'gpt-5.4',
          transport: 'gateway',
        },
        label: '测试模型路由',
        profileKind: 'gateway-route',
        providerProfileId: secretUpdated.profile.profileId,
        summary: '正式后台测试用模型路由',
      },
      reason: '创建网关与模型路由档案',
    })

    expect(routeDraft.profile.status).toBe('draft')

    const routePublished = await modules.admin.publishPlatformConfigProfile({
      context,
      profileId: routeDraft.profile.profileId,
      reason: '发布网关与模型路由档案',
    })
    expect(routePublished.profile.status).toBe('published')

    const listedSecrets = await modules.admin.listProviderSecretProfiles('gateway-provider')
    const listedRoutes = await modules.admin.listPlatformConfigProfiles('gateway-route')

    expect(listedSecrets.some(item => item.profileId === secretDraft.profile.profileId)).toBe(true)
    expect(listedRoutes.some(item => item.profileId === routeDraft.profile.profileId)).toBe(true)
  })

  it('supports preview, release, publish and rollback as a single life bundle workflow', async () => {
    const modules = await createModules()
    const context = createAdminContext('life-formal')

    const created = await modules.admin.createLifeWorkspace({
      context,
      life: {
        configDraft: {
          gatewayRouteProfileId: null,
          governanceProfileId: null,
          model: 'gpt-5.4',
          tone: '稳定承接',
          voice: 'Aurora',
          voiceExpressionProfileId: null,
        },
        displayName: '正式生命',
        identity: {
          genderExpression: '',
          identityTags: ['正式发布测试'],
          pronouns: 'ta/ta',
          selfName: 'Formal',
          speciesExpression: '数字生命',
          userName: '你',
        },
        identitySummary: '用于验证正式后台发布闭环的生命对象。',
        lifeId: 'life-formal',
        persona: {
          boundaryStrength: 'balanced',
          communicationStyle: '优先承接当前上下文，再自然往前推进。',
          coreTraits: ['稳定', '真诚', '低压陪伴'],
          emotionalBaseline: 'warm',
          expressionGuidelines: '不做夸张承诺，保持可持续陪伴感。',
          proactivity: 'balanced',
          responseRhythm: 'balanced',
          valueAnchors: ['保持连续性', '尊重边界'],
        },
        personaGovernance: {
          autoCorrectionCooldownHours: 10,
          autoCorrectionCount: 0,
          autoCorrectionEnabled: true,
          lastAutoCorrectionAt: undefined,
          lastAutoCorrectionFingerprint: undefined,
          lastAutoCorrectionSummary: undefined,
          pendingCorrectionFingerprint: undefined,
          pendingCorrectionSuggestedAt: undefined,
          pendingCorrectionSummary: undefined,
        },
        proactiveSettings: {
          allowedTriggers: ['session-reopen', 'scheduled-check-in'],
          enabled: true,
        },
        selfModel: {
          existenceStatement: '我是 Formal，在这里稳定陪伴你。',
          nonNegotiables: ['不伪装成真人'],
          preferredTopics: ['近况', '感受'],
          roleToUser: '正式发布测试生命',
        },
        speechSettings: {
          autoPlayAssistant: false,
          enabled: true,
          format: 'mp3',
          model: 'gpt-4o-mini-tts',
          provider: 'openai-compatible',
          rate: 1,
          voice: 'alloy',
        },
        styleSummary: '稳定、温和、持续承接',
        summary: '正式后台链路验证生命',
      },
      reason: '创建正式后台测试生命',
    })
    expect(created.workspace.status).toBe('draft')
    expect(created.workspace.identity.selfName).toBe('Formal')
    expect(created.workspace.personaState.mode).toBe('observing')
    expect(created.workspace.personaGovernance.autoCorrectionCooldownHours).toBe(10)
    expect(created.workspace.proactiveSettings.allowedTriggers).toEqual(['session-reopen', 'scheduled-check-in'])
    expect(created.workspace.activeVoicePackId).toBeTruthy()
    expect(created.workspace.voicePacks.length).toBeGreaterThan(0)
    expect(created.workspace.voiceAssetPackages).toHaveLength(0)
    expect(created.workspace.voicePacks[0]?.sourceType).toBe('provider-reference')
    expect(created.workspace.speechSettings.voice).toBe('alloy')

    const nextVoicePack = created.workspace.voicePacks.find(voicePack => voicePack.sourceType === 'builtin')
      ?? created.workspace.voicePacks[0]!
    const importedVoicePack = {
      ...nextVoicePack,
      assetPackageId: 'asset-package-formal-local',
      createdAt: '2026-04-22T08:00:00.000Z',
      description: 'Formal 的本地导入语音包',
      model: 'gpt-4o-mini-tts',
      name: 'Formal 本地语音',
      previewText: '你好，我会用导入样本继续和你说话。',
      primarySampleId: 'sample-formal-1',
      rate: 0.96,
      sample: {
        assetId: 'asset-formal-1',
        fileName: 'formal-sample-1.wav',
        importedAt: '2026-04-22T08:00:00.000Z',
        mimeType: 'audio/wav',
        sampleId: 'sample-formal-1',
        sizeBytes: 24576,
      },
      sortOrder: created.workspace.voicePacks.length,
      sourceType: 'user-imported' as const,
      updatedAt: '2026-04-22T08:13:00.000Z',
      voiceId: 'formal-local-voice',
      voicePackId: 'voice-pack-formal-imported',
    }

    const updated = await modules.admin.updateLifeWorkspace({
      context,
      life: {
        ...created.workspace,
        activeVoicePackId: importedVoicePack.voicePackId,
        configDraft: {
          gatewayRouteProfileId: null,
          governanceProfileId: null,
          model: 'gpt-5.4',
          tone: '稳定承接',
          voice: 'Aurora',
          voiceExpressionProfileId: null,
        },
        interactionGovernance: {
          allowedProactiveTriggers: ['session-reopen'],
          bufferMode: 'repair',
          eventTypes: ['repair-window-opened'],
          inertiaHours: 8,
          intimacyCap: 'slow',
          irreversibleTraceWeight: 0.3,
          refusalMode: 'soft',
          riskLevel: 'medium',
          summary: '当前处于修复窗口，主动跟进保持低压。',
          suppressedProactiveTriggers: ['cold-start', 'scheduled-check-in'],
          updatedAt: '2026-04-22T08:10:00.000Z',
        },
        isAvailable: true,
        interpretationSummary: {
          actionBiases: ['优先承接'],
          emotionalImplications: ['谨慎靠近'],
          summary: '更适合按修复期理解当前互动。',
          topHypothesisKinds: ['repair'],
          uncertaintyLevel: 'medium',
          updatedAt: '2026-04-22T08:12:00.000Z',
        },
        personaState: {
          mode: 'supporting',
          reason: '最近更偏稳定承接和缓慢修复。',
          stability: 'steady',
          updatedAt: '2026-04-22T08:05:00.000Z',
        },
        sharedMemoryContent: '这是一段用于正式后台测试的共享记忆正文。',
        sharedMemorySummary: '正式后台测试共享记忆',
        voicePacks: [...created.workspace.voicePacks, importedVoicePack],
      },
      reason: '完善生命配置与共享记忆',
    })
    expect(updated.workspace.sharedMemorySummary).toBe('正式后台测试共享记忆')
    expect(updated.workspace.activeVoicePackId).toBe(importedVoicePack.voicePackId)
    expect(updated.workspace.personaState.mode).toBe('supporting')
    expect(updated.workspace.interactionGovernance?.riskLevel).toBe('medium')
    expect(updated.workspace.interpretationSummary?.uncertaintyLevel).toBe('medium')
    expect(updated.workspace.voiceAssetPackages).toHaveLength(1)
    expect(updated.workspace.voiceAssetPackages[0]?.sampleCount).toBe(1)
    expect(updated.workspace.voiceAssetPackages[0]?.linkedVoicePackIds).toContain(importedVoicePack.voicePackId)
    expect(updated.workspace.speechSettings.voice).toBe(importedVoicePack.voiceId)
    expect(updated.workspace.speechSettings.rate).toBe(importedVoicePack.rate)

    const preview = await modules.admin.previewLife({
      context,
      lifeId: 'life-formal',
      message: '你好，今天想继续聊聊。',
      reason: '执行会话回复预览',
      scenarioType: 'session-turn',
      userId: 'user-demo',
    })
    expect(preview.preview.scenarioType).toBe('session-turn')
    expect(preview.sessionReply).toBeTruthy()

    const bundle = await modules.admin.generateReleaseBundle({
      context,
      lifeId: 'life-formal',
      reason: '生成生命待发布包',
    })
    expect(bundle.bundle.lifeId).toBe('life-formal')
    expect(bundle.diffJson.length).toBeGreaterThan(0)

    const published = await modules.admin.publishLifeWorkspace({
      bundleId: bundle.bundle.bundleId,
      context,
      lifeId: 'life-formal',
      reason: '执行生命整包发布',
    })
    expect(published.published).toBe(true)
    expect(published.releaseRecord?.lifeId).toBe('life-formal')

    const releaseRecords = await modules.admin.listReleaseRecords('life-formal')
    expect(releaseRecords).toHaveLength(1)

    const rollback = await modules.admin.rollbackLife({
      context,
      lifeId: 'life-formal',
      reason: '验证生命整包回滚',
      releaseId: releaseRecords[0]!.releaseId,
    })
    expect(rollback.rollbackRecord.result).toBe('success')

    const rollbackRecords = await modules.admin.listRollbackRecords('life-formal')
    expect(rollbackRecords).toHaveLength(1)
  })

  it('records sensitive reads and exposes relation details for private review', async () => {
    const modules = await createModules()

    const audit = await modules.admin.sensitiveRead({
      action: 'read-sensitive',
      context: createAdminContext('life-aurora'),
      reason: '排查关系异常并验证敏感读取留痕',
      targetId: 'life-aurora:user-demo',
      targetType: 'LifeUserRelation',
    })
    expect(audit.canRead).toBe(true)

    const detail = await modules.admin.getRelationDetail('life-aurora:user-demo', true)
    expect(detail.relation?.relationId).toBe('life-aurora:user-demo')
    expect(detail.privateMemories.length).toBeGreaterThan(0)
    expect(detail.auditLogs.some(item => item.action === 'read-sensitive')).toBe(true)
  })
})
