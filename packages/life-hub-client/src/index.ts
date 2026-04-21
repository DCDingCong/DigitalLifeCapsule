import type {
  AdminArchivePlatformConfigProfileResponse,
  AdminArchiveProviderSecretProfileResponse,
  AdminCreateLifeWorkspaceRequest,
  AdminCurrentAdminResponse,
  AdminGenerateReleaseBundleResponse,
  AdminLifePreviewResponse,
  AdminLifeWorkspace,
  AdminLoginRequest,
  AdminLoginResponse,
  AdminLogoutResponse,
  AdminProactiveMessageRecord,
  AdminPublishConfigRequest,
  AdminPublishConfigResponse,
  AdminPublishLifeWorkspaceRequest,
  AdminPublishLifeWorkspaceResponse,
  AdminPublishPlatformConfigProfileResponse,
  AdminPublishProviderSecretProfileResponse,
  AdminRelationDetailResponse,
  AdminRollbackLifeResponse,
  AdminSensitiveReadRequest,
  AdminSensitiveReadResponse,
  AdminUpdateLifeWorkspaceRequest,
  AdminUpdateProactiveMessageRequest,
  AdminUpdateProactiveMessageResponse,
  AdminUpsertLifeWorkspaceResponse,
  AdminUpsertPlatformConfigProfileRequest,
  AdminUpsertPlatformConfigProfileResponse,
  AdminUpsertProviderSecretProfileRequest,
  AdminUpsertProviderSecretProfileResponse,
  AdminWorkbenchResponse,
  IdentityResolveRequest,
  IdentityResolveResponse,
  LifeDirectoryEntry,
  MemoryReadRequest,
  MemoryReadResponse,
  RelationReadRequest,
  RelationReadResponse,
  RequestContext,
  SessionTurnRequest,
  SessionTurnResponse,
} from '@digital-life-capsule/life-customer-contracts'
import type {
  AuditLog,
  ConversationSession,
  LifeCapabilityConfig,
  LifeReleaseRecord,
  LifeRollbackRecord,
  LifeUserRelation,
  PlatformConfigProfile,
  PreviewScenario,
  ProviderSecretProfile,
  SharedLifeMemory,
} from '@digital-life-capsule/life-customer-domain'

export interface LifeHubAdminDashboard {
  auditLogs: AuditLog[]
  config: LifeCapabilityConfig | null
  relation: LifeUserRelation | null
}

export interface LifeHubClientOptions {
  baseUrl: string
  fetchImpl?: typeof fetch
  tokenGetter?: () => string | null | undefined
}

function createId(prefix: string) {
  const randomPart = Math.random().toString(36).slice(2, 10)
  return `${prefix}-${randomPart}`
}

function joinUrl(baseUrl: string, pathname: string) {
  return new URL(pathname, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`).toString()
}

async function readJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(errorText || `Request failed with status ${response.status}`)
  }

  return response.json() as Promise<T>
}

export function createClientRequestContext(input: {
  actorRole: RequestContext['actorRole']
  channel: RequestContext['channel']
  lifeId: string
  sessionId?: string
  userId: string
}): RequestContext {
  return {
    actorRole: input.actorRole,
    channel: input.channel,
    lifeId: input.lifeId,
    requestId: createId('req'),
    sessionId: input.sessionId ?? createId('session'),
    traceId: createId('trace'),
    userId: input.userId,
  }
}

export function createLifeHubClient(options: LifeHubClientOptions) {
  const fetchImpl = options.fetchImpl ?? fetch

  function createHeaders(extraHeaders?: HeadersInit) {
    const headers = new Headers(extraHeaders)
    headers.set('content-type', 'application/json')

    const accessToken = options.tokenGetter?.()
    if (accessToken)
      headers.set('authorization', `Bearer ${accessToken}`)

    return headers
  }

  async function get<T>(pathname: string) {
    const response = await fetchImpl(joinUrl(options.baseUrl, pathname), {
      headers: createHeaders(),
    })

    return readJsonResponse<T>(response)
  }

  async function post<T>(pathname: string, body: unknown) {
    const response = await fetchImpl(joinUrl(options.baseUrl, pathname), {
      body: JSON.stringify(body),
      headers: createHeaders(),
      method: 'POST',
    })

    return readJsonResponse<T>(response)
  }

  return {
    async archivePlatformConfigProfile(profileId: string, reason: string, context: RequestContext) {
      return post<AdminArchivePlatformConfigProfileResponse>(
        `/api/v1/admin/platform-configs/${encodeURIComponent(profileId)}/archive`,
        { context, profileId, reason },
      )
    },
    async archiveProviderSecretProfile(profileId: string, reason: string, context: RequestContext) {
      return post<AdminArchiveProviderSecretProfileResponse>(
        `/api/v1/admin/provider-secrets/${encodeURIComponent(profileId)}/archive`,
        { context, profileId, reason },
      )
    },
    async createLifeWorkspace(request: AdminCreateLifeWorkspaceRequest) {
      return post<AdminUpsertLifeWorkspaceResponse>('/api/v1/admin/lives', request)
    },
    async generateReleaseBundle(lifeId: string, input: {
      context: RequestContext
      reason: string
    }) {
      return post<AdminGenerateReleaseBundleResponse>(
        `/api/v1/admin/lives/${encodeURIComponent(lifeId)}/release-bundle`,
        { ...input, lifeId },
      )
    },
    async getAdminDashboard(input: {
      lifeId: string
      targetId?: string
      targetType?: string
      userId?: string
    }) {
      const params = new URLSearchParams({ lifeId: input.lifeId })
      if (input.targetId)
        params.set('targetId', input.targetId)
      if (input.targetType)
        params.set('targetType', input.targetType)
      if (input.userId)
        params.set('userId', input.userId)

      return get<LifeHubAdminDashboard>(`/api/v1/admin/dashboard?${params.toString()}`)
    },
    async getAdminLifeWorkspace(lifeId: string) {
      return get<AdminLifeWorkspace>(`/api/v1/admin/lives/${encodeURIComponent(lifeId)}`)
    },
    async getAdminLifeWorkspaces() {
      return get<AdminWorkbenchResponse['lives']>('/api/v1/admin/lives')
    },
    async getAdminWorkbench() {
      return get<AdminWorkbenchResponse>('/api/v1/admin/workbench')
    },
    async getAdminProactiveMessages(lifeId: string) {
      return get<AdminProactiveMessageRecord[]>(`/api/v1/admin/proactive-messages?lifeId=${encodeURIComponent(lifeId)}`)
    },
    async getAdminRelationDetail(relationId: string, includePrivateMemories = false) {
      const suffix = includePrivateMemories ? '?includePrivateMemories=true' : ''
      return get<AdminRelationDetailResponse>(`/api/v1/admin/relations/${encodeURIComponent(relationId)}${suffix}`)
    },
    async getAdminRelations(lifeId: string) {
      return get<LifeUserRelation[]>(`/api/v1/admin/relations?lifeId=${encodeURIComponent(lifeId)}`)
    },
    async getAdminSessions(lifeId: string) {
      return get<ConversationSession[]>(`/api/v1/admin/sessions?lifeId=${encodeURIComponent(lifeId)}`)
    },
    async getAdminSharedMemories(lifeId: string) {
      return get<SharedLifeMemory[]>(`/api/v1/admin/shared-memories?lifeId=${encodeURIComponent(lifeId)}`)
    },
    async getAuditCenter(limit = 20) {
      return get<AuditLog[]>(`/api/v1/admin/audit-center?limit=${limit}`)
    },
    async getAuditLogs(input: {
      targetId: string
      targetType: string
    }) {
      const params = new URLSearchParams({
        targetId: input.targetId,
        targetType: input.targetType,
      })
      return get<AuditLog[]>(`/api/v1/admin/audit-logs?${params.toString()}`)
    },
    async getCurrentAdmin() {
      return get<AdminCurrentAdminResponse>('/api/v1/admin/auth/me')
    },
    async getHealth() {
      return get<{ status: string, timestamp: string }>('/health')
    },
    async getPlatformConfigProfiles(profileKind?: PlatformConfigProfile['profileKind']) {
      const params = new URLSearchParams()
      if (profileKind)
        params.set('profileKind', profileKind)

      const suffix = params.size > 0 ? `?${params.toString()}` : ''
      return get<PlatformConfigProfile[]>(`/api/v1/admin/platform-configs${suffix}`)
    },
    async getPreviewScenarios(lifeId: string) {
      return get<PreviewScenario[]>(`/api/v1/admin/lives/${encodeURIComponent(lifeId)}/preview-scenarios`)
    },
    async getProviderSecretProfiles(profileType?: ProviderSecretProfile['profileType']) {
      const params = new URLSearchParams()
      if (profileType)
        params.set('profileType', profileType)

      const suffix = params.size > 0 ? `?${params.toString()}` : ''
      return get<ProviderSecretProfile[]>(`/api/v1/admin/provider-secrets${suffix}`)
    },
    async getPublishedConfig(lifeId: string) {
      return get<LifeCapabilityConfig | null>(`/api/v1/admin/config/${encodeURIComponent(lifeId)}`)
    },
    async getReleaseRecords(lifeId: string) {
      return get<LifeReleaseRecord[]>(`/api/v1/admin/lives/${encodeURIComponent(lifeId)}/release-records`)
    },
    async getRollbackRecords(lifeId: string) {
      return get<LifeRollbackRecord[]>(`/api/v1/admin/lives/${encodeURIComponent(lifeId)}/rollback-records`)
    },
    async getSharedMemoryDetail(memoryId: string) {
      return get<SharedLifeMemory>(`/api/v1/admin/shared-memories/${encodeURIComponent(memoryId)}`)
    },
    async getWorkbench() {
      return get<AdminWorkbenchResponse>('/api/v1/admin/workbench')
    },
    async listLives(userId?: string) {
      const params = new URLSearchParams()
      if (userId)
        params.set('userId', userId)

      const suffix = params.size > 0 ? `?${params.toString()}` : ''
      return get<LifeDirectoryEntry[]>(`/api/v1/lives${suffix}`)
    },
    async loginAdmin(request: AdminLoginRequest) {
      return post<AdminLoginResponse>('/api/v1/admin/auth/login', request)
    },
    async logoutAdmin() {
      return post<AdminLogoutResponse>('/api/v1/admin/auth/logout', {})
    },
    async previewLife(lifeId: string, input: {
      context: RequestContext
      message?: string
      reason: string
      relationId?: string | null
      scenarioType: 'life-card' | 'proactive-message' | 'session-turn'
      userId?: string | null
    }) {
      return post<AdminLifePreviewResponse>(
        `/api/v1/admin/lives/${encodeURIComponent(lifeId)}/preview`,
        { ...input, lifeId },
      )
    },
    async publishConfig(request: AdminPublishConfigRequest) {
      return post<AdminPublishConfigResponse>('/api/v1/admin/publish-config', request)
    },
    async publishLifeWorkspace(request: AdminPublishLifeWorkspaceRequest) {
      return post<AdminPublishLifeWorkspaceResponse>(`/api/v1/admin/lives/${encodeURIComponent(request.lifeId)}/publish`, request)
    },
    async publishPlatformConfigProfile(profileId: string, reason: string, context: RequestContext) {
      return post<AdminPublishPlatformConfigProfileResponse>(
        `/api/v1/admin/platform-configs/${encodeURIComponent(profileId)}/publish`,
        { context, profileId, reason },
      )
    },
    async publishProviderSecretProfile(profileId: string, reason: string, context: RequestContext) {
      return post<AdminPublishProviderSecretProfileResponse>(
        `/api/v1/admin/provider-secrets/${encodeURIComponent(profileId)}/publish`,
        { context, profileId, reason },
      )
    },
    async readContextMemories(request: MemoryReadRequest) {
      return post<MemoryReadResponse>('/api/v1/memories/read', request)
    },
    async readRelation(request: RelationReadRequest) {
      return post<RelationReadResponse>('/api/v1/relations/read', request)
    },
    async resolveIdentity(request: IdentityResolveRequest) {
      return post<IdentityResolveResponse>('/api/v1/identity/resolve', request)
    },
    async rollbackLife(lifeId: string, input: {
      context: RequestContext
      reason: string
      releaseId: string
    }) {
      return post<AdminRollbackLifeResponse>(
        `/api/v1/admin/lives/${encodeURIComponent(lifeId)}/rollback`,
        { ...input, lifeId },
      )
    },
    async sensitiveRead(request: AdminSensitiveReadRequest) {
      return post<AdminSensitiveReadResponse>('/api/v1/admin/sensitive-read', request)
    },
    async sendTurn(request: SessionTurnRequest) {
      return post<SessionTurnResponse>('/api/v1/sessions/turn', request)
    },
    async updateAdminProactiveMessage(request: AdminUpdateProactiveMessageRequest) {
      return post<AdminUpdateProactiveMessageResponse>(`/api/v1/admin/proactive-messages/${encodeURIComponent(request.relationId)}`, request)
    },
    async updateLifeWorkspace(lifeId: string, request: AdminUpdateLifeWorkspaceRequest) {
      return post<AdminUpsertLifeWorkspaceResponse>(`/api/v1/admin/lives/${encodeURIComponent(lifeId)}`, request)
    },
    async upsertPlatformConfigProfile(request: AdminUpsertPlatformConfigProfileRequest) {
      return post<AdminUpsertPlatformConfigProfileResponse>('/api/v1/admin/platform-configs', request)
    },
    async upsertProviderSecretProfile(request: AdminUpsertProviderSecretProfileRequest) {
      return post<AdminUpsertProviderSecretProfileResponse>('/api/v1/admin/provider-secrets', request)
    },
  }
}
