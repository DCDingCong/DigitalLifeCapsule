import type { IncomingMessage, ServerResponse } from 'node:http'

import { Buffer } from 'node:buffer'
import { createServer } from 'node:http'

import { createLifeHubModules } from './index.js'
import { createDemoReplyGenerator, createSqliteBackedPersistence } from './persistence.js'

export interface LifeHubServerOptions {
  dataFilePath?: string
  databaseFilePath?: string
  defaultAdminPassword?: string
  defaultAdminUsername?: string
  host?: string
  port?: number
  secretKey?: string
}

export interface LifeHubServerHandle {
  close: () => Promise<void>
  listen: () => Promise<{ baseUrl: string }>
}

class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code: string,
  ) {
    super(message)
  }
}

const LIFE_HUB_ROUTE_GUIDE = [
  { method: 'GET', path: '/', summary: '服务入口说明与路由导航' },
  { method: 'GET', path: '/health', summary: '健康检查' },
  { method: 'GET', path: '/api/v1/lives?userId={userId}', summary: '读取当前用户可见生命目录' },
  { method: 'POST', path: '/api/v1/identity/resolve', summary: '解析渠道身份到统一平台用户' },
  { method: 'POST', path: '/api/v1/relations/read', summary: '读取关系上下文' },
  { method: 'POST', path: '/api/v1/memories/read', summary: '读取共享记忆与私有记忆' },
  { method: 'POST', path: '/api/v1/sessions/turn', summary: '发送一轮会话并获得回复' },
  { method: 'POST', path: '/api/v1/admin/auth/login', summary: '后台管理员登录' },
  { method: 'GET', path: '/api/v1/admin/auth/me', summary: '读取当前后台管理员会话' },
  { method: 'GET', path: '/api/v1/admin/workbench', summary: '后台工作台总览' },
  { method: 'GET', path: '/api/v1/admin/config/{lifeId}', summary: '读取生命当前已发布能力配置' },
  { method: 'POST', path: '/api/v1/admin/publish-config', summary: '正式发布生命能力配置' },
  { method: 'GET', path: '/api/v1/admin/provider-secrets', summary: '读取配置中台的 Provider 与密钥档案' },
  { method: 'GET', path: '/api/v1/admin/platform-configs', summary: '读取配置中台的平台配置档案' },
  { method: 'POST', path: '/api/v1/admin/lives/{lifeId}/preview', summary: '执行真实链路预览' },
  { method: 'POST', path: '/api/v1/admin/lives/{lifeId}/release-bundle', summary: '生成生命待发布包与差异' },
  { method: 'POST', path: '/api/v1/admin/lives/{lifeId}/publish', summary: '发布生命整包' },
  { method: 'POST', path: '/api/v1/admin/lives/{lifeId}/rollback', summary: '按发布包执行回滚' },
]

async function readJsonBody(request: IncomingMessage) {
  const chunks: Buffer[] = []
  for await (const chunk of request)
    chunks.push(Buffer.from(chunk))

  if (chunks.length === 0)
    return null

  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
}

function sendJson(response: ServerResponse, statusCode: number, payload: unknown) {
  response.statusCode = statusCode
  response.setHeader('access-control-allow-headers', 'authorization, content-type')
  response.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS')
  response.setHeader('access-control-allow-origin', '*')
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.end(`${JSON.stringify(payload, null, 2)}\n`)
}

function sendNotFound(response: ServerResponse) {
  sendJson(response, 404, {
    error: 'NOT_FOUND',
    message: 'The requested route does not exist.',
  })
}

function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function decodePathParam(value: string) {
  try {
    return decodeURIComponent(value)
  }
  catch {
    return value
  }
}

function hasNonEmptyText(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0
}

function getValidationErrorMessage(error: unknown) {
  if (!error || typeof error !== 'object')
    return null

  const maybeIssues = (error as { issues?: Array<{ message?: string }> }).issues
  if (!Array.isArray(maybeIssues) || maybeIssues.length === 0)
    return null

  return maybeIssues[0]?.message ?? 'Request validation failed.'
}

function getBearerToken(request: IncomingMessage) {
  const header = request.headers.authorization
  if (!header)
    return null

  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token)
    return null

  return token
}

function createAdminContext(input: {
  accountId: string
  lifeId?: string
  requestBody: Record<string, unknown> | null
  sessionId: string
}) {
  const rawContext = (input.requestBody?.context ?? {}) as Record<string, string>

  return {
    actorRole: 'platform-admin' as const,
    channel: 'web' as const,
    lifeId: input.lifeId ?? rawContext.lifeId ?? 'platform-config-center',
    requestId: rawContext.requestId ?? createId('req'),
    sessionId: rawContext.sessionId ?? input.sessionId,
    traceId: rawContext.traceId ?? createId('trace'),
    userId: input.accountId,
  }
}

function withAdminContext(input: {
  accountId: string
  lifeId?: string
  requestBody: Record<string, unknown> | null
  sessionId: string
}) {
  return {
    ...(input.requestBody ?? {}),
    context: createAdminContext(input),
  }
}

export function createLifeHubServer(options: LifeHubServerOptions): LifeHubServerHandle {
  const persistence = createSqliteBackedPersistence({
    databaseFilePath: options.databaseFilePath ?? options.dataFilePath ?? './.data/life-hub/life-hub.sqlite',
    defaultAdminPassword: options.defaultAdminPassword ?? 'ChangeMe123!',
    defaultAdminUsername: options.defaultAdminUsername ?? 'admin',
    secretKey: options.secretKey ?? 'life-hub-dev-secret',
  })

  const modules = createLifeHubModules({
    adminAccountRepository: persistence.adminAccountRepository,
    adminLifeWorkspaceStore: persistence.adminLifeWorkspaceStore,
    adminSessionRepository: persistence.adminSessionRepository,
    auditLogRepository: persistence.auditLogRepository,
    channelIdentityRepository: persistence.channelIdentityRepository,
    conversationSessionRepository: persistence.conversationSessionRepository,
    lifeCapabilityConfigRepository: persistence.lifeCapabilityConfigRepository,
    lifeConfigDraftRepository: persistence.lifeConfigDraftRepository,
    lifeReleaseRepository: persistence.lifeReleaseRepository,
    lifeUserRelationRepository: persistence.lifeUserRelationRepository,
    platformConfigProfileRepository: persistence.platformConfigProfileRepository,
    previewScenarioRepository: persistence.previewScenarioRepository,
    privateLifeMemoryRepository: persistence.privateLifeMemoryRepository,
    providerSecretProfileRepository: persistence.providerSecretProfileRepository,
    replyGenerator: createDemoReplyGenerator(),
    sharedLifeMemoryRepository: persistence.sharedLifeMemoryRepository,
  })

  async function requireAdmin(request: IncomingMessage) {
    const accessToken = getBearerToken(request)
    if (!accessToken)
      throw new HttpError(401, 'Missing admin access token.', 'UNAUTHORIZED')

    const auth = await modules.admin.resolveAdminByToken(accessToken)
    return {
      accessToken,
      account: auth.account,
      session: auth.session,
    }
  }

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`)
      const pathname = url.pathname
      const segments = pathname.split('/').filter(Boolean)

      if (request.method === 'OPTIONS') {
        sendJson(response, 200, { ok: true })
        return
      }

      if (request.method === 'GET' && pathname === '/') {
        sendJson(response, 200, {
          docsHint: '根路径用于快速查看服务状态、管理端登录要求和主要 API 路由。',
          routes: LIFE_HUB_ROUTE_GUIDE,
          service: 'life-hub',
          status: 'ok',
        })
        return
      }

      if (request.method === 'GET' && pathname === '/health') {
        sendJson(response, 200, {
          status: 'ok',
          timestamp: new Date().toISOString(),
        })
        return
      }

      if (request.method === 'GET' && pathname === '/api/v1/lives') {
        const userId = url.searchParams.get('userId') ?? 'anonymous'
        const lives = await persistence.lifeDirectoryRepository.listVisible(userId)
        sendJson(response, 200, lives)
        return
      }

      if (request.method === 'POST' && pathname === '/api/v1/identity/resolve') {
        const body = await readJsonBody(request)
        const result = await modules.identity.resolve(body as never)
        sendJson(response, 200, result)
        return
      }

      if (request.method === 'POST' && pathname === '/api/v1/relations/read') {
        const body = await readJsonBody(request)
        const result = await modules.relation.read(body as never)
        sendJson(response, 200, result)
        return
      }

      if (request.method === 'POST' && pathname === '/api/v1/memories/read') {
        const body = await readJsonBody(request)
        const result = await modules.memory.readContext(body as never)
        sendJson(response, 200, result)
        return
      }

      if (request.method === 'POST' && pathname === '/api/v1/sessions/turn') {
        const body = await readJsonBody(request)
        const result = await modules.session.handleTurn(body as never)
        sendJson(response, 200, result)
        return
      }

      if (segments[0] === 'api' && segments[1] === 'v1' && segments[2] === 'admin') {
        if (request.method === 'POST' && pathname === '/api/v1/admin/auth/login') {
          const body = await readJsonBody(request)
          const result = await modules.admin.login(body as never)
          sendJson(response, 200, result)
          return
        }

        const auth = await requireAdmin(request)

        if (request.method === 'GET' && pathname === '/api/v1/admin/auth/me') {
          const result = await modules.admin.getCurrentAdmin(auth.accessToken)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && pathname === '/api/v1/admin/auth/logout') {
          const result = await modules.admin.logout(auth.accessToken)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/workbench') {
          const result = await modules.admin.getWorkbench()
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && segments[3] === 'config' && segments.length === 5) {
          const lifeId = decodePathParam(segments[4] ?? '')
          if (!lifeId)
            throw new HttpError(400, 'lifeId is required.', 'INVALID_LIFE_ID')

          const result = await modules.admin.getPublishedConfig(lifeId)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && pathname === '/api/v1/admin/publish-config') {
          const body = await readJsonBody(request)
          const lifeId = (body?.config as Record<string, string> | undefined)?.lifeId
            ?? (body?.context as Record<string, string> | undefined)?.lifeId
            ?? 'platform-config-center'
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            lifeId,
            requestBody: body,
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.publishConfig(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/dashboard') {
          const lifeId = url.searchParams.get('lifeId')
          if (!lifeId)
            throw new HttpError(400, 'lifeId is required.', 'INVALID_LIFE_ID')

          const config = await persistence.lifeCapabilityConfigRepository.getPublishedByLifeId(lifeId)
          const userId = url.searchParams.get('userId')
          const targetType = url.searchParams.get('targetType') ?? 'LifeCapabilityConfig'
          const targetId = url.searchParams.get('targetId') ?? config?.configId ?? ''
          const auditLogs = targetId
            ? await persistence.auditLogRepository.listByTarget(targetType, targetId)
            : []
          const relation = userId
            ? await persistence.lifeUserRelationRepository.getByLifeUser(lifeId, userId)
            : null

          sendJson(response, 200, {
            auditLogs,
            config,
            relation,
          })
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/provider-secrets') {
          const profileType = url.searchParams.get('profileType') as 'gateway-provider' | 'model-provider' | 'voice-provider' | null
          const result = await modules.admin.listProviderSecretProfiles(profileType ?? undefined)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && pathname === '/api/v1/admin/provider-secrets') {
          const body = await readJsonBody(request)
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            requestBody: body,
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.upsertProviderSecretProfile(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && segments[3] === 'provider-secrets' && segments[5] === 'publish') {
          const profileId = segments[4]
          const body = await readJsonBody(request)
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            requestBody: {
              ...(body ?? {}),
              profileId,
            },
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.publishProviderSecretProfile(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && segments[3] === 'provider-secrets' && segments[5] === 'archive') {
          const profileId = segments[4]
          const body = await readJsonBody(request)
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            requestBody: {
              ...(body ?? {}),
              profileId,
            },
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.archiveProviderSecretProfile(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/platform-configs') {
          const profileKind = url.searchParams.get('profileKind') as 'gateway-route' | 'governance-template' | 'voice-expression' | null
          const result = await modules.admin.listPlatformConfigProfiles(profileKind ?? undefined)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && pathname === '/api/v1/admin/platform-configs') {
          const body = await readJsonBody(request)
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            requestBody: body,
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.upsertPlatformConfigProfile(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && segments[3] === 'platform-configs' && segments[5] === 'publish') {
          const profileId = segments[4]
          const body = await readJsonBody(request)
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            requestBody: {
              ...(body ?? {}),
              profileId,
            },
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.publishPlatformConfigProfile(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && segments[3] === 'platform-configs' && segments[5] === 'archive') {
          const profileId = segments[4]
          const body = await readJsonBody(request)
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            requestBody: {
              ...(body ?? {}),
              profileId,
            },
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.archivePlatformConfigProfile(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/shared-memories') {
          const lifeId = url.searchParams.get('lifeId')
          if (!lifeId)
            throw new HttpError(400, 'lifeId is required.', 'INVALID_LIFE_ID')

          const result = await modules.admin.listSharedMemories(lifeId)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && segments[3] === 'shared-memories' && segments.length === 5) {
          const memoryId = segments[4]
          if (!memoryId)
            throw new HttpError(400, 'memoryId is required.', 'INVALID_MEMORY_ID')
          const result = await modules.admin.getSharedMemoryDetail(memoryId)
          sendJson(response, result ? 200 : 404, result ?? { error: 'MEMORY_NOT_FOUND' })
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/relations') {
          const lifeId = url.searchParams.get('lifeId')
          if (!lifeId)
            throw new HttpError(400, 'lifeId is required.', 'INVALID_LIFE_ID')

          const result = await modules.admin.listRelations(lifeId)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && segments[3] === 'relations' && segments.length === 5) {
          const relationId = decodePathParam(segments[4] ?? '')
          if (!relationId)
            throw new HttpError(400, 'relationId is required.', 'INVALID_RELATION_ID')
          const includePrivateMemories = url.searchParams.get('includePrivateMemories') === 'true'
          const result = await modules.admin.getRelationDetail(relationId, includePrivateMemories)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/sessions') {
          const lifeId = url.searchParams.get('lifeId')
          if (!lifeId)
            throw new HttpError(400, 'lifeId is required.', 'INVALID_LIFE_ID')

          const result = await modules.admin.listSessions(lifeId)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/proactive-messages') {
          const lifeId = url.searchParams.get('lifeId')
          if (!lifeId)
            throw new HttpError(400, 'lifeId is required.', 'INVALID_LIFE_ID')

          const result = await modules.admin.listProactiveMessages(lifeId)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && segments[3] === 'proactive-messages' && segments.length === 5) {
          const relationId = decodePathParam(segments[4] ?? '')
          if (!relationId)
            throw new HttpError(400, 'relationId is required.', 'INVALID_RELATION_ID')
          const body = await readJsonBody(request)
          const lifeId = (body?.context as Record<string, string> | undefined)?.lifeId
            ?? url.searchParams.get('lifeId')
            ?? 'platform-config-center'
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            lifeId,
            requestBody: {
              ...(body ?? {}),
              relationId,
            },
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.updateProactiveMessage(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/audit-center') {
          const limit = Number(url.searchParams.get('limit') ?? '20')
          const result = await modules.admin.listAuditLogs(Number.isNaN(limit) ? 20 : limit)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/audit-logs') {
          const targetType = url.searchParams.get('targetType')
          const targetId = url.searchParams.get('targetId')
          if (!targetType || !targetId)
            throw new HttpError(400, 'targetType and targetId are required.', 'INVALID_AUDIT_FILTER')

          const auditLogs = await persistence.auditLogRepository.listByTarget(targetType, targetId)
          sendJson(response, 200, auditLogs)
          return
        }

        if (request.method === 'POST' && pathname === '/api/v1/admin/sensitive-read') {
          const body = await readJsonBody(request)
          const lifeId = (body?.context as Record<string, string> | undefined)?.lifeId ?? 'platform-config-center'
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            lifeId,
            requestBody: body,
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.sensitiveRead(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'GET' && pathname === '/api/v1/admin/lives') {
          const result = await modules.admin.listLifeWorkspaces()
          sendJson(response, 200, result)
          return
        }

        if (request.method === 'POST' && pathname === '/api/v1/admin/lives') {
          const body = await readJsonBody(request)
          const lifeId = (body?.life as Record<string, string> | undefined)?.lifeId ?? 'life-draft'
          const requestWithContext = withAdminContext({
            accountId: auth.account.accountId,
            lifeId,
            requestBody: body,
            sessionId: auth.session.sessionId,
          })
          const result = await modules.admin.createLifeWorkspace(requestWithContext as never)
          sendJson(response, 200, result)
          return
        }

        if (segments[3] === 'lives' && segments.length >= 5) {
          const lifeId = segments[4]
          if (!lifeId)
            throw new HttpError(400, 'lifeId is required.', 'INVALID_LIFE_ID')

          if (request.method === 'GET' && segments.length === 5) {
            const result = await modules.admin.getLifeWorkspace(lifeId)
            if (!result)
              throw new HttpError(404, 'The requested life workspace does not exist.', 'LIFE_NOT_FOUND')

            sendJson(response, 200, result)
            return
          }

          if (request.method === 'POST' && segments.length === 5) {
            const body = await readJsonBody(request)
            const requestWithContext = withAdminContext({
              accountId: auth.account.accountId,
              lifeId,
              requestBody: body,
              sessionId: auth.session.sessionId,
            })
            const result = await modules.admin.updateLifeWorkspace(requestWithContext as never)
            sendJson(response, 200, result)
            return
          }

          if (request.method === 'POST' && segments[5] === 'publish') {
            const body = await readJsonBody(request)
            const workspace = await modules.admin.getLifeWorkspace(lifeId)
            if (!workspace)
              throw new HttpError(404, 'The requested life workspace does not exist.', 'LIFE_NOT_FOUND')
            if (!hasNonEmptyText(workspace.sharedMemoryContent) || !hasNonEmptyText(workspace.sharedMemorySummary)) {
              throw new HttpError(
                400,
                '发布前需要先补全共享记忆正文和摘要。',
                'INVALID_LIFE_WORKSPACE_STATE',
              )
            }
            const requestWithContext = withAdminContext({
              accountId: auth.account.accountId,
              lifeId,
              requestBody: {
                ...(body ?? {}),
                lifeId,
                reason: hasNonEmptyText((body as { reason?: unknown } | null)?.reason)
                  ? (body as { reason: string }).reason
                  : '从后台直接执行生命整包发布',
              },
              sessionId: auth.session.sessionId,
            })
            const result = await modules.admin.publishLifeWorkspace(requestWithContext as never)
            sendJson(response, 200, result)
            return
          }

          if (request.method === 'POST' && segments[5] === 'preview') {
            const body = await readJsonBody(request)
            const requestWithContext = withAdminContext({
              accountId: auth.account.accountId,
              lifeId,
              requestBody: {
                ...(body ?? {}),
                lifeId,
              },
              sessionId: auth.session.sessionId,
            })
            const result = await modules.admin.previewLife(requestWithContext as never)
            sendJson(response, 200, result)
            return
          }

          if (request.method === 'POST' && segments[5] === 'release-bundle') {
            const body = await readJsonBody(request)
            const requestWithContext = withAdminContext({
              accountId: auth.account.accountId,
              lifeId,
              requestBody: {
                ...(body ?? {}),
                lifeId,
              },
              sessionId: auth.session.sessionId,
            })
            const result = await modules.admin.generateReleaseBundle(requestWithContext as never)
            sendJson(response, 200, result)
            return
          }

          if (request.method === 'GET' && segments[5] === 'release-records') {
            const result = await modules.admin.listReleaseRecords(lifeId)
            sendJson(response, 200, result)
            return
          }

          if (request.method === 'GET' && segments[5] === 'rollback-records') {
            const result = await modules.admin.listRollbackRecords(lifeId)
            sendJson(response, 200, result)
            return
          }

          if (request.method === 'GET' && segments[5] === 'preview-scenarios') {
            const result = await modules.admin.listPreviewScenarios(lifeId, 20)
            sendJson(response, 200, result)
            return
          }

          if (request.method === 'POST' && segments[5] === 'rollback') {
            const body = await readJsonBody(request)
            const requestWithContext = withAdminContext({
              accountId: auth.account.accountId,
              lifeId,
              requestBody: {
                ...(body ?? {}),
                lifeId,
              },
              sessionId: auth.session.sessionId,
            })
            const result = await modules.admin.rollbackLife(requestWithContext as never)
            sendJson(response, 200, result)
            return
          }
        }
      }

      sendNotFound(response)
    }
    catch (error) {
      if (error instanceof HttpError) {
        sendJson(response, error.statusCode, {
          error: error.code,
          message: error.message,
        })
        return
      }

      const validationMessage = getValidationErrorMessage(error)
      if (validationMessage) {
        sendJson(response, 400, {
          error: 'VALIDATION_ERROR',
          message: validationMessage,
        })
        return
      }

      const message = error instanceof Error ? error.message : 'Unknown error'
      sendJson(response, 500, {
        error: 'INTERNAL_SERVER_ERROR',
        message,
      })
    }
  })

  return {
    close: async () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.close((error) => {
          if (error)
            rejectClose(error)
          else
            resolveClose()
        })
      }),
    listen: async () => {
      const host = options.host ?? '127.0.0.1'
      const port = options.port ?? 8787

      await new Promise<void>((resolveListen, rejectListen) => {
        server.listen(port, host, () => resolveListen())
        server.once('error', rejectListen)
      })

      const address = server.address()
      const resolvedPort = typeof address === 'object' && address ? address.port : port

      return {
        baseUrl: `http://${host}:${resolvedPort}`,
      }
    },
  }
}
