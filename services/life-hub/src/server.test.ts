import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { createLifeHubServer } from './server'

const openServers: Array<{ close: () => Promise<void> }> = []

afterEach(async () => {
  while (openServers.length > 0)
    await openServers.pop()?.close()
})

describe('life-hub http server', () => {
  it('serves formal admin auth, config center, preview, publish and rollback routes', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'life-hub-server-'))

    const server = createLifeHubServer({
      databaseFilePath: join(dir, 'life-hub.sqlite'),
      defaultAdminPassword: 'ChangeMe123!',
      defaultAdminUsername: 'admin',
      host: '127.0.0.1',
      port: 0,
      secretKey: 'life-hub-test-secret',
    })
    openServers.push(server)
    const { baseUrl } = await server.listen()

    const root = await fetch(baseUrl).then(response => response.json())
    expect(root.status).toBe('ok')
    expect(root.service).toBe('life-hub')

    const health = await fetch(`${baseUrl}/health`).then(response => response.json())
    expect(health.status).toBe('ok')

    const publicLives = await fetch(`${baseUrl}/api/v1/lives?userId=user-demo`).then(response => response.json())
    expect(publicLives.some((item: { lifeId: string }) => item.lifeId === 'life-aurora')).toBe(true)

    const login = await fetch(`${baseUrl}/api/v1/admin/auth/login`, {
      body: JSON.stringify({
        password: 'ChangeMe123!',
        username: 'admin',
      }),
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    }).then(response => response.json())

    expect(login.account.username).toBe('admin')
    const accessToken = login.accessToken as string
    const authHeaders = {
      'authorization': `Bearer ${accessToken}`,
      'content-type': 'application/json',
    }

    async function adminGet<T>(path: string) {
      return fetch(`${baseUrl}${path}`, {
        headers: authHeaders,
      }).then(response => response.json() as Promise<T>)
    }

    async function adminPost<T>(path: string, body: unknown) {
      return fetch(`${baseUrl}${path}`, {
        body: JSON.stringify(body),
        headers: authHeaders,
        method: 'POST',
      }).then(response => response.json() as Promise<T>)
    }

    const currentAdmin = await adminGet<{ account: { username: string } }>('/api/v1/admin/auth/me')
    expect(currentAdmin.account.username).toBe('admin')

    const workbench = await adminGet<{ lives: Array<{ lifeId: string }> }>('/api/v1/admin/workbench')
    expect(workbench.lives.length).toBeGreaterThan(0)

    const auroraPublishedConfig = await adminGet<null | { lifeId: string, profile: { model: string } }>('/api/v1/admin/config/life-aurora')
    expect(auroraPublishedConfig?.lifeId).toBe('life-aurora')
    expect(auroraPublishedConfig?.profile.model).toBe('gpt-5.4')

    const providerDraft = await adminPost<{ profile: { maskedConfig: Record<string, string>, profileId: string, status: string } }>(
      '/api/v1/admin/provider-secrets',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'platform-config-center',
          requestId: 'req-provider',
          sessionId: 'session-provider',
          traceId: 'trace-provider',
          userId: 'admin-default',
        },
        profile: {
          configJson: JSON.stringify({
            apiKey: 'sk-test-provider',
            baseUrl: 'https://gateway.example.com',
          }),
          label: 'HTTP 测试 Provider',
          profileType: 'gateway-provider',
          summary: '用于 HTTP 集成测试的 Provider 档案',
        },
        reason: '创建 HTTP 测试 Provider 档案',
      },
    )
    expect(providerDraft.profile.status).toBe('draft')
    expect(providerDraft.profile.maskedConfig.apiKey).toBe('sk****er')
    expect(providerDraft.profile.maskedConfig.baseUrl).toBe('https://gateway.example.com')

    const providerUpdated = await adminPost<{ profile: { maskedConfig: Record<string, string>, profileId: string, status: string } }>(
      '/api/v1/admin/provider-secrets',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'platform-config-center',
          requestId: 'req-provider-update',
          sessionId: 'session-provider-update',
          traceId: 'trace-provider-update',
          userId: 'admin-default',
        },
        profile: {
          configJson: JSON.stringify({
            baseUrl: 'https://gateway-updated.example.com',
          }),
          label: 'HTTP 测试 Provider',
          preserveKeys: ['apiKey'],
          profileId: providerDraft.profile.profileId,
          profileType: 'gateway-provider',
          summary: '用于 HTTP 集成测试的 Provider 档案（更新）',
        },
        reason: '更新 HTTP 测试 Provider 档案',
      },
    )
    expect(providerUpdated.profile.status).toBe('draft')
    expect(providerUpdated.profile.maskedConfig.apiKey).toBe('sk****er')
    expect(providerUpdated.profile.maskedConfig.baseUrl).toBe('https://gateway-updated.example.com')

    const providerPublished = await adminPost<{ profile: { status: string } }>(
      `/api/v1/admin/provider-secrets/${providerUpdated.profile.profileId}/publish`,
      {
        reason: '发布 HTTP 测试 Provider 档案',
      },
    )
    expect(providerPublished.profile.status).toBe('published')

    const routeDraft = await adminPost<{ profile: { profileId: string, status: string } }>(
      '/api/v1/admin/platform-configs',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'platform-config-center',
          requestId: 'req-route',
          sessionId: 'session-route',
          traceId: 'trace-route',
          userId: 'admin-default',
        },
        profile: {
          config: {
            defaultModel: 'gpt-5.4',
            transport: 'gateway',
          },
          label: 'HTTP 测试路由',
          profileKind: 'gateway-route',
          providerProfileId: providerUpdated.profile.profileId,
          summary: '用于 HTTP 集成测试的路由档案',
        },
        reason: '创建 HTTP 测试路由档案',
      },
    )
    expect(routeDraft.profile.status).toBe('draft')

    const routePublished = await adminPost<{ profile: { status: string } }>(
      `/api/v1/admin/platform-configs/${routeDraft.profile.profileId}/publish`,
      {
        reason: '发布 HTTP 测试路由档案',
      },
    )
    expect(routePublished.profile.status).toBe('published')

    const createLife = await adminPost<{
      workspace: {
        activeVoicePackId?: null | string
        identity: { selfName: string, userName: string }
        interactionGovernance?: { riskLevel: string }
        lifeId: string
        persona: { coreTraits: string[] }
        personaState: { mode: string, stability: string }
        personaGovernance: { autoCorrectionCooldownHours: number, autoCorrectionCount: number, autoCorrectionEnabled: boolean }
        proactiveSettings: { allowedTriggers: string[], enabled: boolean }
        selfModel: { roleToUser: string }
        speechSettings: { enabled: boolean, format: string, rate: number, voice: string }
        status: string
        voiceAssetPackages: Array<{ linkedVoicePackIds: string[], sampleCount: number, sourceType: string }>
        voicePacks: Array<{ rate: number, sourceType: string, voiceId: string, voicePackId: string }>
      }
    }>(
      '/api/v1/admin/lives',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-life-create',
          sessionId: 'session-life',
          traceId: 'trace-life-create',
          userId: 'admin-default',
        },
        life: {
          configDraft: {
            gatewayRouteProfileId: routeDraft.profile.profileId,
            governanceProfileId: null,
            model: 'gpt-5.4',
            tone: '稳定承接',
            voice: 'Aurora',
            voiceExpressionProfileId: null,
          },
          displayName: 'HTTP 测试生命',
          identity: {
            genderExpression: '中性',
            identityTags: ['正式后台', 'HTTP'],
            pronouns: 'ta/ta',
            selfName: 'Capsule',
            speciesExpression: '数字生命',
            userName: '来访者',
          },
          identitySummary: '用于验证正式后台 HTTP 链路。',
          lifeId: 'life-http',
          persona: {
            boundaryStrength: 'balanced',
            communicationStyle: '优先承接上下文，再给出稳定回应。',
            coreTraits: ['稳定', '克制', '持续陪伴'],
            emotionalBaseline: 'warm',
            expressionGuidelines: '避免夸张承诺，保持真实边界。',
            proactivity: 'balanced',
            responseRhythm: 'balanced',
            valueAnchors: ['尊重边界', '保持连续性'],
          },
          personaGovernance: {
            autoCorrectionCooldownHours: 18,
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
            allowedTriggers: ['session-reopen', 'memory-follow-up'],
            enabled: true,
          },
          selfModel: {
            existenceStatement: '我是 Capsule，在这里持续陪伴来访者。',
            nonNegotiables: ['不伪装成真人'],
            preferredTopics: ['近况', '情绪波动'],
            roleToUser: '稳定陪伴型数字生命',
          },
          speechSettings: {
            autoPlayAssistant: true,
            enabled: true,
            format: 'mp3',
            model: 'gpt-4o-mini-tts',
            provider: 'openai-compatible',
            rate: 1,
            voice: 'alloy',
          },
          styleSummary: '稳定、温和、可回滚',
          summary: 'HTTP 正式后台测试生命',
        },
        reason: '创建 HTTP 测试生命草稿',
      },
    )
    expect(createLife.workspace.status).toBe('draft')
    expect(createLife.workspace.identity.selfName).toBe('Capsule')
    expect(createLife.workspace.identity.userName).toBe('来访者')
    expect(createLife.workspace.personaState.mode).toBe('observing')
    expect(createLife.workspace.personaState.stability).toBe('steady')
    expect(createLife.workspace.persona.coreTraits).toContain('稳定')
    expect(createLife.workspace.personaGovernance.autoCorrectionCooldownHours).toBe(18)
    expect(createLife.workspace.personaGovernance.autoCorrectionEnabled).toBe(true)
    expect(createLife.workspace.proactiveSettings.enabled).toBe(true)
    expect(createLife.workspace.proactiveSettings.allowedTriggers).toEqual(['session-reopen', 'memory-follow-up'])
    expect(createLife.workspace.selfModel.roleToUser).toBe('稳定陪伴型数字生命')
    expect(createLife.workspace.activeVoicePackId).toBeTruthy()
    expect(createLife.workspace.voicePacks.length).toBeGreaterThan(0)
    expect(createLife.workspace.voiceAssetPackages).toHaveLength(0)
    expect(createLife.workspace.voicePacks[0]?.sourceType).toBe('provider-reference')
    expect(createLife.workspace.speechSettings.enabled).toBe(true)
    expect(createLife.workspace.speechSettings.voice).toBe('alloy')

    const nextVoicePack = createLife.workspace.voicePacks.find(voicePack => voicePack.sourceType === 'builtin')
      ?? createLife.workspace.voicePacks[0]!
    const importedVoicePack = {
      ...nextVoicePack,
      assetPackageId: 'asset-package-http-local',
      createdAt: '2026-04-22T03:00:00.000Z',
      description: 'HTTP 测试生命的本地导入语音包',
      model: 'gpt-4o-mini-tts',
      name: 'HTTP 本地语音',
      previewText: '你好，我会用导入样本继续和你说话。',
      primarySampleId: 'sample-http-1',
      rate: 1.08,
      sample: {
        assetId: 'asset-http-1',
        fileName: 'http-sample-1.wav',
        importedAt: '2026-04-22T03:00:00.000Z',
        mimeType: 'audio/wav',
        sampleId: 'sample-http-1',
        sizeBytes: 28672,
      },
      sortOrder: createLife.workspace.voicePacks.length,
      sourceType: 'user-imported' as const,
      updatedAt: '2026-04-22T03:10:00.000Z',
      voiceId: 'http-local-voice',
      voicePackId: 'voice-pack-http-imported',
    }

    const updateLife = await adminPost<{
      workspace: {
        activeVoicePackId?: null | string
        identity: { selfName: string }
        interactionGovernance?: { bufferMode: string, riskLevel: string, summary: string }
        persona: { communicationStyle: string }
        personaState: { mode: string, reason: string }
        personaGovernance: { autoCorrectionCooldownHours: number, autoCorrectionCount: number, pendingCorrectionSummary?: string }
        proactiveSettings: { allowedTriggers: string[], enabled: boolean }
        selfModel: { roleToUser: string }
        sharedMemorySummary: string
        speechSettings: { autoPlayAssistant: boolean, enabled: boolean, format: string, model: string, rate: number, voice: string }
        interpretationSummary?: { summary: string, uncertaintyLevel: string }
        voiceAssetPackages: Array<{ linkedVoicePackIds: string[], sampleCount: number, sourceType: string }>
        voicePacks: Array<{ rate: number, sourceType: string, voiceId: string, voicePackId: string }>
      }
    }>(
      '/api/v1/admin/lives/life-http',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-life-update',
          sessionId: 'session-life',
          traceId: 'trace-life-update',
          userId: 'admin-default',
        },
        life: {
          ...createLife.workspace,
          activeVoicePackId: importedVoicePack.voicePackId,
          configDraft: {
            gatewayRouteProfileId: routeDraft.profile.profileId,
            governanceProfileId: null,
            model: 'gpt-5.4',
            tone: '稳定承接',
            voice: 'Aurora',
            voiceExpressionProfileId: null,
          },
          createdAt: new Date().toISOString(),
          displayName: 'HTTP 测试生命',
          identitySummary: '用于验证正式后台 HTTP 链路。',
          interactionGovernance: {
            allowedProactiveTriggers: ['memory-follow-up', 'session-reopen'],
            bufferMode: 'repair',
            eventTypes: ['repair-window-opened', 'boundary-softened'],
            inertiaHours: 12,
            intimacyCap: 'slow',
            irreversibleTraceWeight: 0.35,
            refusalMode: 'soft',
            riskLevel: 'medium',
            summary: '当前处于修复窗口，允许低压跟进，但关系推进保持放缓。',
            suppressedProactiveTriggers: ['cold-start', 'scheduled-check-in'],
            updatedAt: '2026-04-22T03:05:00.000Z',
          },
          isAvailable: true,
          interpretationSummary: {
            actionBiases: ['优先承接'],
            emotionalImplications: ['谨慎靠近'],
            summary: '当前更适合按修复期互动理解，不宜快速升温。',
            topHypothesisKinds: ['repair', 'boundary-check'],
            uncertaintyLevel: 'medium',
            updatedAt: '2026-04-22T03:06:00.000Z',
          },
          lastPublishedAt: null,
          lifeConfigDraftId: null,
          lifeId: 'life-http',
          personaState: {
            mode: 'supporting',
            reason: '最近以稳定承接和低压修复为主。',
            stability: 'steady',
            updatedAt: '2026-04-22T03:02:00.000Z',
          },
          personaGovernance: {
            autoCorrectionCooldownHours: 8,
            autoCorrectionCount: 3,
            autoCorrectionEnabled: false,
            lastAutoCorrectionAt: '2026-04-22T01:30:00.000Z',
            lastAutoCorrectionFingerprint: 'http-life-boundary',
            lastAutoCorrectionSummary: '最近一次自动纠偏已收回轻微越界承诺。',
            pendingCorrectionFingerprint: 'http-life-follow-up',
            pendingCorrectionSuggestedAt: '2026-04-22T03:00:00.000Z',
            pendingCorrectionSummary: '建议复核近期回复是否过度保守。',
          },
          proactiveSettings: {
            allowedTriggers: ['session-reopen', 'memory-follow-up', 'scheduled-check-in'],
            enabled: true,
          },
          sharedMemoryContent: 'HTTP 集成测试用共享记忆正文。',
          sharedMemorySummary: 'HTTP 集成测试共享记忆',
          status: 'draft',
          styleSummary: '稳定、温和、可回滚',
          summary: 'HTTP 正式后台测试生命',
          speechSettings: {
            autoPlayAssistant: true,
            enabled: true,
            format: 'opus',
            model: 'gpt-4o-mini-tts',
            provider: 'openai-compatible',
            rate: 1.1,
            voice: 'alloy',
          },
          updatedAt: new Date().toISOString(),
          voicePacks: [...createLife.workspace.voicePacks, importedVoicePack],
        },
        reason: '完善 HTTP 测试生命草稿',
      },
    )
    expect(updateLife.workspace.sharedMemorySummary).toBe('HTTP 集成测试共享记忆')
    expect(updateLife.workspace.activeVoicePackId).toBe(importedVoicePack.voicePackId)
    expect(updateLife.workspace.identity.selfName).toBe('Capsule')
    expect(updateLife.workspace.personaState.mode).toBe('supporting')
    expect(updateLife.workspace.personaState.reason).toContain('低压修复')
    expect(updateLife.workspace.persona.communicationStyle).toBe('优先承接上下文，再给出稳定回应。')
    expect(updateLife.workspace.interactionGovernance?.riskLevel).toBe('medium')
    expect(updateLife.workspace.interactionGovernance?.bufferMode).toBe('repair')
    expect(updateLife.workspace.interactionGovernance?.summary).toContain('修复窗口')
    expect(updateLife.workspace.interpretationSummary?.summary).toContain('修复期互动')
    expect(updateLife.workspace.interpretationSummary?.uncertaintyLevel).toBe('medium')
    expect(updateLife.workspace.personaGovernance.autoCorrectionCooldownHours).toBe(8)
    expect(updateLife.workspace.personaGovernance.autoCorrectionCount).toBe(3)
    expect(updateLife.workspace.personaGovernance.pendingCorrectionSummary).toBe('建议复核近期回复是否过度保守。')
    expect(updateLife.workspace.proactiveSettings.allowedTriggers).toContain('scheduled-check-in')
    expect(updateLife.workspace.selfModel.roleToUser).toBe('稳定陪伴型数字生命')
    expect(updateLife.workspace.voiceAssetPackages).toHaveLength(1)
    expect(updateLife.workspace.voiceAssetPackages[0]?.sampleCount).toBe(1)
    expect(updateLife.workspace.voiceAssetPackages[0]?.sourceType).toBe('sample-import')
    expect(updateLife.workspace.voiceAssetPackages[0]?.linkedVoicePackIds).toContain(importedVoicePack.voicePackId)
    expect(updateLife.workspace.speechSettings.enabled).toBe(true)
    expect(updateLife.workspace.speechSettings.format).toBe('opus')
    expect(updateLife.workspace.speechSettings.voice).toBe(importedVoicePack.voiceId)
    expect(updateLife.workspace.speechSettings.rate).toBe(importedVoicePack.rate)

    const emptyPublishedConfig = await adminGet<null | { lifeId: string }>('/api/v1/admin/config/life-http')
    expect(emptyPublishedConfig).toBeNull()

    const publishedConfig = await adminPost<{ published: boolean }>(
      '/api/v1/admin/publish-config',
      {
        config: {
          configId: 'cfg-http',
          createdAt: new Date().toISOString(),
          lifeId: 'life-http',
          profile: {
            gatewayRouteProfileId: routeDraft.profile.profileId,
            governanceProfileId: '',
            model: 'gpt-5.4',
            tone: '稳定承接',
            voice: 'Aurora',
            voiceExpressionProfileId: '',
          },
          publishedVersionId: null,
          scope: 'admin-managed',
          status: 'published',
          updatedAt: new Date().toISOString(),
        },
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-publish-config',
          sessionId: 'session-publish-config',
          traceId: 'trace-publish-config',
          userId: 'admin-default',
        },
        reason: '执行 HTTP 生命能力配置正式发布',
      },
    )
    expect(publishedConfig.published).toBe(true)

    const currentPublishedConfig = await adminGet<null | { configId: string, lifeId: string, profile: { model: string, tone: string } }>('/api/v1/admin/config/life-http')
    expect(currentPublishedConfig?.configId).toBe('cfg-http')
    expect(currentPublishedConfig?.lifeId).toBe('life-http')
    expect(currentPublishedConfig?.profile.model).toBe('gpt-5.4')
    expect(currentPublishedConfig?.profile.tone).toBe('稳定承接')

    const clearSharedMemory = await adminPost<{ workspace: { sharedMemoryContent: string, sharedMemorySummary: string, status: string } }>(
      '/api/v1/admin/lives/life-http',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-life-clear-shared-memory',
          sessionId: 'session-life',
          traceId: 'trace-life-clear-shared-memory',
          userId: 'admin-default',
        },
        life: {
          ...updateLife.workspace,
          configDraft: {
            gatewayRouteProfileId: routeDraft.profile.profileId,
            governanceProfileId: null,
            model: 'gpt-5.4',
            tone: 'steady',
            voice: 'Aurora',
            voiceExpressionProfileId: null,
          },
          createdAt: new Date().toISOString(),
          displayName: 'HTTP Test Life',
          identitySummary: 'Used for validating the HTTP admin workflow.',
          isAvailable: true,
          lastPublishedAt: null,
          lifeConfigDraftId: null,
          lifeId: 'life-http',
          personaGovernance: updateLife.workspace.personaGovernance,
          proactiveSettings: updateLife.workspace.proactiveSettings,
          sharedMemoryContent: '',
          sharedMemorySummary: '',
          status: 'draft',
          styleSummary: 'steady, warm, rollback-ready',
          summary: 'HTTP admin workflow test life',
          speechSettings: updateLife.workspace.speechSettings,
          updatedAt: new Date().toISOString(),
        },
        reason: 'Keep empty shared memory while the life remains a draft.',
      },
    )
    expect(clearSharedMemory.workspace.sharedMemoryContent).toBe('')
    expect(clearSharedMemory.workspace.sharedMemorySummary).toBe('')
    expect(clearSharedMemory.workspace.status).toBe('draft')

    const invalidPublishResponse = await fetch(`${baseUrl}/api/v1/admin/lives/life-http/publish`, {
      body: JSON.stringify({}),
      headers: authHeaders,
      method: 'POST',
    })
    const invalidPublish = await invalidPublishResponse.json() as { error: string, message: string }
    expect(invalidPublishResponse.status).toBe(400)
    expect(invalidPublish.error).toBe('INVALID_LIFE_WORKSPACE_STATE')
    expect(invalidPublish.message).toBe('发布前需要先补全共享记忆正文和摘要。')

    const restoreSharedMemory = await adminPost<{ workspace: { sharedMemorySummary: string, status: string } }>(
      '/api/v1/admin/lives/life-http',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-life-restore-shared-memory',
          sessionId: 'session-life',
          traceId: 'trace-life-restore-shared-memory',
          userId: 'admin-default',
        },
        life: {
          ...updateLife.workspace,
          configDraft: {
            gatewayRouteProfileId: routeDraft.profile.profileId,
            governanceProfileId: null,
            model: 'gpt-5.4',
            tone: 'steady',
            voice: 'Aurora',
            voiceExpressionProfileId: null,
          },
          createdAt: new Date().toISOString(),
          displayName: 'HTTP Test Life',
          identitySummary: 'Used for validating the HTTP admin workflow.',
          isAvailable: true,
          lastPublishedAt: null,
          lifeConfigDraftId: null,
          lifeId: 'life-http',
          sharedMemoryContent: 'Shared memory content restored for preview and publish.',
          sharedMemorySummary: 'Restored shared memory draft',
          status: 'draft',
          styleSummary: 'steady, warm, rollback-ready',
          summary: 'HTTP admin workflow test life',
          updatedAt: new Date().toISOString(),
        },
        reason: 'Restore shared memory so preview and publish can continue.',
      },
    )
    expect(restoreSharedMemory.workspace.sharedMemorySummary).toBe('Restored shared memory draft')
    expect(restoreSharedMemory.workspace.status).toBe('draft')

    const preview = await adminPost<{ preview: { scenarioType: string }, sessionReply?: string | null }>(
      '/api/v1/admin/lives/life-http/preview',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-preview',
          sessionId: 'session-preview',
          traceId: 'trace-preview',
          userId: 'admin-default',
        },
        lifeId: 'life-http',
        message: '你好，今天继续聊聊。',
        reason: '执行 HTTP 会话预览',
        scenarioType: 'session-turn',
        userId: 'user-demo',
      },
    )
    expect(preview.preview.scenarioType).toBe('session-turn')
    expect(preview.sessionReply).toBeTruthy()

    const bundle = await adminPost<{ bundle: { bundleId: string }, diffJson: string }>(
      '/api/v1/admin/lives/life-http/release-bundle',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-bundle',
          sessionId: 'session-bundle',
          traceId: 'trace-bundle',
          userId: 'admin-default',
        },
        lifeId: 'life-http',
        reason: '生成 HTTP 待发布包',
      },
    )
    expect(bundle.bundle.bundleId).toBeTruthy()
    expect(bundle.diffJson.length).toBeGreaterThan(0)

    const publish = await adminPost<{ published: boolean, releaseRecord: { releaseId: string } }>(
      '/api/v1/admin/lives/life-http/publish',
      {
        bundleId: bundle.bundle.bundleId,
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-publish',
          sessionId: 'session-publish',
          traceId: 'trace-publish',
          userId: 'admin-default',
        },
        lifeId: 'life-http',
        reason: '执行 HTTP 生命整包发布',
      },
    )
    expect(publish.published).toBe(true)

    const releaseRecords = await adminGet<Array<{ releaseId: string }>>('/api/v1/admin/lives/life-http/release-records')
    expect(releaseRecords).toHaveLength(1)

    const rollback = await adminPost<{ rollbackRecord: { result: string } }>(
      '/api/v1/admin/lives/life-http/rollback',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-http',
          requestId: 'req-rollback',
          sessionId: 'session-rollback',
          traceId: 'trace-rollback',
          userId: 'admin-default',
        },
        lifeId: 'life-http',
        reason: '执行 HTTP 整包回滚',
        releaseId: releaseRecords[0]!.releaseId,
      },
    )
    expect(rollback.rollbackRecord.result).toBe('success')

    const rollbackRecords = await adminGet<Array<{ rollbackId: string }>>('/api/v1/admin/lives/life-http/rollback-records')
    expect(rollbackRecords).toHaveLength(1)

    const sensitiveRead = await adminPost<{ canRead: boolean }>(
      '/api/v1/admin/sensitive-read',
      {
        action: 'read-sensitive',
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-aurora',
          requestId: 'req-sensitive',
          sessionId: 'session-sensitive',
          traceId: 'trace-sensitive',
          userId: 'admin-default',
        },
        reason: '验证敏感读取 HTTP 留痕',
        targetId: 'life-aurora:user-demo',
        targetType: 'LifeUserRelation',
      },
    )
    expect(sensitiveRead.canRead).toBe(true)

    const relationDetail = await adminGet<{ relation: { relationId: string } }>(
      '/api/v1/admin/relations/life-aurora%3Auser-demo?includePrivateMemories=true',
    )
    expect(relationDetail.relation.relationId).toBe('life-aurora:user-demo')

    const proactiveMessage = await adminPost<{ record: { relationId: string, suggestedPacing: string } }>(
      '/api/v1/admin/proactive-messages/life-aurora%3Auser-demo',
      {
        context: {
          actorRole: 'platform-admin',
          channel: 'web',
          lifeId: 'life-aurora',
          requestId: 'req-proactive-update',
          sessionId: 'session-proactive-update',
          traceId: 'trace-proactive-update',
          userId: 'admin-default',
        },
        operatorNote: '优先延续昨晚未说完的话题，不主动升级亲密表达。',
        reason: '从会话与消息页调整主动消息节奏',
        relationId: 'life-aurora:user-demo',
        suggestedPacing: '低压轻触达',
      },
    )
    expect(proactiveMessage.record.relationId).toBe('life-aurora:user-demo')
    expect(proactiveMessage.record.suggestedPacing).toBe('低压轻触达')

    const auditCenter = await adminGet<Array<{ action: string }>>('/api/v1/admin/audit-center?limit=20')
    expect(auditCenter.some(item => item.action === 'publish')).toBe(true)
    expect(auditCenter.some(item => item.action === 'rollback')).toBe(true)
    expect(auditCenter.some(item => item.action === 'update')).toBe(true)

    const logout = await fetch(`${baseUrl}/api/v1/admin/auth/logout`, {
      headers: authHeaders,
      method: 'POST',
    }).then(response => response.json())
    expect(logout.loggedOut).toBe(true)
  }, 15000)
})
