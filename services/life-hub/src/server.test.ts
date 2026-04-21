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

    const providerDraft = await adminPost<{ profile: { profileId: string, status: string } }>(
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

    const providerPublished = await adminPost<{ profile: { status: string } }>(
      `/api/v1/admin/provider-secrets/${providerDraft.profile.profileId}/publish`,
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
          providerProfileId: providerDraft.profile.profileId,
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

    const createLife = await adminPost<{ workspace: { lifeId: string, status: string } }>(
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
          displayName: 'HTTP 测试生命',
          identitySummary: '用于验证正式后台 HTTP 链路。',
          lifeId: 'life-http',
          styleSummary: '稳定、温和、可回滚',
          summary: 'HTTP 正式后台测试生命',
        },
        reason: '创建 HTTP 测试生命草稿',
      },
    )
    expect(createLife.workspace.status).toBe('draft')

    const updateLife = await adminPost<{ workspace: { sharedMemorySummary: string } }>(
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
          isAvailable: true,
          lastPublishedAt: null,
          lifeConfigDraftId: null,
          lifeId: 'life-http',
          sharedMemoryContent: 'HTTP 集成测试用共享记忆正文。',
          sharedMemorySummary: 'HTTP 集成测试共享记忆',
          status: 'draft',
          styleSummary: '稳定、温和、可回滚',
          summary: 'HTTP 正式后台测试生命',
          updatedAt: new Date().toISOString(),
        },
        reason: '完善 HTTP 测试生命草稿',
      },
    )
    expect(updateLife.workspace.sharedMemorySummary).toBe('HTTP 集成测试共享记忆')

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

    const auditCenter = await adminGet<Array<{ action: string }>>('/api/v1/admin/audit-center?limit=20')
    expect(auditCenter.some(item => item.action === 'publish')).toBe(true)
    expect(auditCenter.some(item => item.action === 'rollback')).toBe(true)

    const logout = await fetch(`${baseUrl}/api/v1/admin/auth/logout`, {
      headers: authHeaders,
      method: 'POST',
    }).then(response => response.json())
    expect(logout.loggedOut).toBe(true)
  }, 15000)
})
