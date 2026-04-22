import type {
  AdminAccountProfile,
  AdminAccountRepository,
  AdminArchivePlatformConfigProfileRequest,
  AdminArchivePlatformConfigProfileResponse,
  AdminArchiveProviderSecretProfileRequest,
  AdminArchiveProviderSecretProfileResponse,
  AdminCreateLifeWorkspaceRequest,
  AdminCurrentAdminResponse,
  AdminGenerateReleaseBundleRequest,
  AdminGenerateReleaseBundleResponse,
  AdminLifePreviewRequest,
  AdminLifePreviewResponse,
  AdminLifeWorkspace,
  AdminLifeWorkspaceSummary,
  AdminLoginRequest,
  AdminLoginResponse,
  AdminLogoutResponse,
  AdminPlatformConfigDraftInput,
  AdminProactiveMessageRecord,
  AdminPublishConfigRequest,
  AdminPublishConfigResponse,
  AdminPublishLifeWorkspaceRequest,
  AdminPublishLifeWorkspaceResponse,
  AdminPublishPlatformConfigProfileRequest,
  AdminPublishPlatformConfigProfileResponse,
  AdminPublishProviderSecretProfileRequest,
  AdminPublishProviderSecretProfileResponse,
  AdminRelationDetailResponse,
  AdminRollbackLifeRequest,
  AdminRollbackLifeResponse,
  AdminSensitiveReadRequest,
  AdminSensitiveReadResponse,
  AdminSessionProfile,
  AdminSessionRepository,
  AdminUpdateLifeWorkspaceRequest,
  AdminUpdateProactiveMessageRequest,
  AdminUpdateProactiveMessageResponse,
  AdminUpsertLifeWorkspaceResponse,
  AdminUpsertPlatformConfigProfileRequest,
  AdminUpsertPlatformConfigProfileResponse,
  AdminUpsertProviderSecretProfileRequest,
  AdminUpsertProviderSecretProfileResponse,
  AdminWorkbenchResponse,
  AuditLogRepository,
  ConversationSessionRepository,
  LifeCapabilityConfigRepository,
  LifeConfigDraftRepository,
  LifeReleaseRepository,
  LifeUserRelationRepository,
  PlatformConfigProfileRepository,
  PreviewScenarioRepository,
  PrivateLifeMemoryRepository,
  ProviderSecretProfileRepository,
  SessionReplyGenerator,
  SharedLifeMemoryRepository,
} from '@digital-life-capsule/life-customer-contracts'
import type {
  AdminAccount,
  AdminSession,
  LifeCapabilityConfig,
  LifeReleaseBundle,
  LifeUserRelation,
  PlatformConfigProfile,
  ProviderSecretProfile,
  SharedLifeMemory,
} from '@digital-life-capsule/life-customer-domain'
import {
  parseAdminArchivePlatformConfigProfileRequest,
  parseAdminArchiveProviderSecretProfileRequest,
  parseAdminCreateLifeWorkspaceRequest,
  parseAdminGenerateReleaseBundleRequest,
  parseAdminLifePreviewRequest,
  parseAdminLoginRequest,
  parseAdminPublishConfigRequest,
  parseAdminPublishLifeWorkspaceRequest,
  parseAdminPublishPlatformConfigProfileRequest,
  parseAdminPublishProviderSecretProfileRequest,
  parseAdminRollbackLifeRequest,
  parseAdminSensitiveReadRequest,
  parseAdminUpdateLifeWorkspaceRequest,
  parseAdminUpdateProactiveMessageRequest,
  parseAdminUpsertPlatformConfigProfileRequest,
  parseAdminUpsertProviderSecretProfileRequest,
} from '@digital-life-capsule/life-customer-contracts'
import {
  createAdminSession,
  createAuditLog,
  createLifeReleaseBundle,
  createLifeReleaseRecord,
  createLifeRollbackRecord,
  createPreviewScenario,
} from '@digital-life-capsule/life-customer-domain'

import { createAccessToken, hashAccessToken, verifyPassword } from './security.js'

interface LifeReleaseSnapshot {
  lifeId: string
  platformProfiles: {
    gatewayRouteProfile: PlatformConfigProfile | null
    governanceProfile: PlatformConfigProfile | null
    voiceExpressionProfile: PlatformConfigProfile | null
  }
  publishedConfig: LifeCapabilityConfig | null
  sharedMemories: SharedLifeMemory[]
  workspace: AdminLifeWorkspace
}

function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function ensureAdmin(actorRole: string) {
  if (actorRole !== 'platform-admin')
    throw new Error('Only platform-admin can perform this action.')
}

function toAdminAccountProfile(account: AdminAccount): AdminAccountProfile {
  return {
    accountId: account.accountId,
    createdAt: account.createdAt,
    displayName: account.displayName,
    status: account.status,
    updatedAt: account.updatedAt,
    username: account.username,
  }
}

function toAdminSessionProfile(session: AdminSession): AdminSessionProfile {
  return {
    accountId: session.accountId,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
    lastSeenAt: session.lastSeenAt,
    sessionId: session.sessionId,
    status: session.status,
  }
}

function toJson(value: unknown) {
  return JSON.stringify(value, null, 2)
}

function parseSecretConfigJson(input: string) {
  const parsed = JSON.parse(input) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('Provider 密钥配置必须是 JSON 对象。')

  const record = parsed as Record<string, unknown>

  return Object.fromEntries(
    Object.entries(record).flatMap(([key, value]) => {
      if (typeof value !== 'string')
        throw new Error(`Provider 密钥配置字段 ${key} 必须是字符串。`)

      const normalizedKey = key.trim()
      return normalizedKey ? [[normalizedKey, value] as const] : []
    }),
  ) as Record<string, string>
}

function buildDiffJson(previousValue: unknown, nextValue: unknown) {
  return toJson({
    next: nextValue,
    previous: previousValue,
  })
}

function parseReleaseSnapshot(bundle: LifeReleaseBundle): LifeReleaseSnapshot {
  return JSON.parse(bundle.snapshotJson) as LifeReleaseSnapshot
}

function buildProactiveRecord(input: { relation: LifeUserRelation }): AdminProactiveMessageRecord {
  const { relation } = input
  return {
    operatorNote: relation.proactiveContext?.operatorNote ?? '',
    recommendedAction: relation.proactiveContext?.lastSuggestedAction ?? '继续观察当前关系信号',
    relationId: relation.relationId,
    relationshipState: relation.relationshipState ?? '未建立',
    suggestedPacing: relation.proactiveContext?.deliveryPacing ?? '继续观察',
    userId: relation.userId,
  }
}

export function createAdminModule(deps: {
  adminAccountRepository: AdminAccountRepository
  adminLifeWorkspaceStore: {
    createDraft: (workspace: AdminLifeWorkspace) => Promise<AdminLifeWorkspace>
    getByLifeId: (lifeId: string) => Promise<AdminLifeWorkspace | null>
    getWorkbench: () => Promise<AdminWorkbenchResponse>
    listAll: () => Promise<AdminLifeWorkspaceSummary[]>
    listPendingPublishes: () => Promise<AdminLifeWorkspaceSummary[]>
    publish: (lifeId: string) => Promise<AdminLifeWorkspace>
    update: (workspace: AdminLifeWorkspace) => Promise<AdminLifeWorkspace>
  }
  adminSessionRepository: AdminSessionRepository
  auditLogRepository: AuditLogRepository
  conversationSessionRepository: ConversationSessionRepository
  lifeCapabilityConfigRepository: LifeCapabilityConfigRepository
  lifeConfigDraftRepository: LifeConfigDraftRepository
  lifeReleaseRepository: LifeReleaseRepository
  lifeUserRelationRepository: LifeUserRelationRepository
  platformConfigProfileRepository: PlatformConfigProfileRepository
  previewScenarioRepository: PreviewScenarioRepository
  privateLifeMemoryRepository: PrivateLifeMemoryRepository
  providerSecretProfileRepository: ProviderSecretProfileRepository
  replyGenerator: SessionReplyGenerator
  sharedLifeMemoryRepository: SharedLifeMemoryRepository
}) {
  async function appendAuditLog(input: {
    action: Parameters<typeof createAuditLog>[0]['action']
    actor: string
    actorRole: Parameters<typeof createAuditLog>[0]['actorRole']
    reason: string
    requestId: string
    targetId: string
    targetType: string
  }) {
    const auditLog = createAuditLog({
      action: input.action,
      actor: input.actor,
      actorRole: input.actorRole,
      logId: `audit:${input.requestId}:${input.action}:${input.targetId}`,
      reason: input.reason,
      targetId: input.targetId,
      targetType: input.targetType,
    })
    await deps.auditLogRepository.append(auditLog)
    return auditLog
  }

  async function resolveAdminByAccessToken(accessToken: string) {
    const tokenHash = hashAccessToken(accessToken)
    const session = await deps.adminSessionRepository.getByTokenHash(tokenHash)
    if (!session || session.status !== 'active')
      throw new Error('Admin session is missing or revoked.')

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      await deps.adminSessionRepository.revoke(session.sessionId)
      throw new Error('Admin session has expired.')
    }

    const account = await deps.adminAccountRepository.getById(session.accountId)
    if (!account || account.status !== 'active')
      throw new Error('Admin account is unavailable.')

    await deps.adminSessionRepository.touch(session.sessionId)
    const touched = await deps.adminSessionRepository.getBySessionId(session.sessionId)

    return {
      account,
      session: touched ?? session,
    }
  }

  async function loadPlatformProfiles(workspace: AdminLifeWorkspace) {
    const [gatewayRouteProfile, voiceExpressionProfile, governanceProfile] = await Promise.all([
      workspace.configDraft.gatewayRouteProfileId
        ? deps.platformConfigProfileRepository.getById(workspace.configDraft.gatewayRouteProfileId)
        : Promise.resolve(null),
      workspace.configDraft.voiceExpressionProfileId
        ? deps.platformConfigProfileRepository.getById(workspace.configDraft.voiceExpressionProfileId)
        : Promise.resolve(null),
      workspace.configDraft.governanceProfileId
        ? deps.platformConfigProfileRepository.getById(workspace.configDraft.governanceProfileId)
        : Promise.resolve(null),
    ])

    return {
      gatewayRouteProfile,
      governanceProfile,
      voiceExpressionProfile,
    }
  }

  async function createReleaseBundleSnapshot(lifeId: string, actor: string, summary?: string) {
    const workspace = await deps.adminLifeWorkspaceStore.getByLifeId(lifeId)
    if (!workspace)
      throw new Error(`Unknown life workspace: ${lifeId}`)

    const [publishedConfig, sharedMemories, platformProfiles] = await Promise.all([
      deps.lifeCapabilityConfigRepository.getPublishedByLifeId(lifeId),
      deps.sharedLifeMemoryRepository.listPublishedByLifeId(lifeId),
      loadPlatformProfiles(workspace),
    ])

    const snapshot: LifeReleaseSnapshot = {
      lifeId,
      platformProfiles,
      publishedConfig,
      sharedMemories,
      workspace,
    }

    const bundle = createLifeReleaseBundle({
      bundleId: createId(`bundle-${lifeId}`),
      createdBy: actor,
      lifeId,
      snapshotJson: toJson(snapshot),
      summary: summary ?? `${workspace.displayName} 发布包`,
    })
    await deps.lifeReleaseRepository.upsertBundle(bundle)

    return {
      bundle,
      snapshot,
      workspace,
    }
  }

  async function getLatestReleaseSnapshot(lifeId: string) {
    const [latestRecord] = await deps.lifeReleaseRepository.listReleaseRecordsByLifeId(lifeId, 1)
    if (!latestRecord)
      return null

    const bundle = await deps.lifeReleaseRepository.getBundleById(latestRecord.bundleId)
    if (!bundle)
      return null

    return {
      bundle,
      record: latestRecord,
      snapshot: parseReleaseSnapshot(bundle),
    }
  }

  async function createLifePreview(request: AdminLifePreviewRequest, auditActor: string) {
    const workspace = await deps.adminLifeWorkspaceStore.getByLifeId(request.lifeId)
    if (!workspace)
      throw new Error(`Unknown life workspace: ${request.lifeId}`)

    const { bundle, snapshot } = await createReleaseBundleSnapshot(
      request.lifeId,
      auditActor,
      `${workspace.displayName} 预览包`,
    )

    const previewUserId = request.userId ?? 'preview-user'
    const relation = request.relationId
      ? await deps.lifeUserRelationRepository.getByRelationId(request.relationId)
      : await deps.lifeUserRelationRepository.getByLifeUser(request.lifeId, previewUserId)

    const privateMemories = await deps.privateLifeMemoryRepository.listByLifeUser(request.lifeId, previewUserId, 5)

    let sessionReply: string | null = null
    let proactiveMessage: string | null = null

    if (request.scenarioType === 'session-turn') {
      sessionReply = await deps.replyGenerator.generateReply({
        privateMemories,
        relation,
        request: {
          context: request.context,
          userMessage: request.message?.trim() || '请继续刚才没说完的话题。',
        },
        sharedMemories: snapshot.sharedMemories,
      })
    }

    if (request.scenarioType === 'proactive-message') {
      const pacing = relation?.proactiveContext?.deliveryPacing ?? '继续观察'
      const action = relation?.proactiveContext?.lastSuggestedAction ?? '先以低压方式承接未完话题'
      proactiveMessage = `${workspace.displayName} 预览：${action}。当前建议节奏：${pacing}。`
    }

    const previewOutput = {
      configDraft: workspace.configDraft,
      lifeCardSummary: workspace.summary,
      lifeCardTitle: workspace.displayName,
      proactiveMessage,
      sessionReply,
    }

    const preview = createPreviewScenario({
      inputJson: toJson(request),
      lifeId: request.lifeId,
      outputJson: toJson(previewOutput),
      scenarioId: createId(`preview-${request.lifeId}`),
      scenarioType: request.scenarioType,
      status: 'succeeded',
      summary: `${workspace.displayName} ${request.scenarioType} 预览`,
    })
    await deps.previewScenarioRepository.create(preview)

    return {
      bundle,
      lifeCardSummary: workspace.summary,
      lifeCardTitle: workspace.displayName,
      preview,
      proactiveMessage,
      sessionReply,
    }
  }

  return {
    async archivePlatformConfigProfile(input: AdminArchivePlatformConfigProfileRequest): Promise<AdminArchivePlatformConfigProfileResponse> {
      const request = parseAdminArchivePlatformConfigProfileRequest(input)
      ensureAdmin(request.context.actorRole)

      const profile = await deps.platformConfigProfileRepository.archive(request.profileId)
      const auditLog = await appendAuditLog({
        action: 'archive',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.profileId,
        targetType: 'PlatformConfigProfile',
      })

      return { auditLog, profile }
    },

    async archiveProviderSecretProfile(input: AdminArchiveProviderSecretProfileRequest): Promise<AdminArchiveProviderSecretProfileResponse> {
      const request = parseAdminArchiveProviderSecretProfileRequest(input)
      ensureAdmin(request.context.actorRole)

      const profile = await deps.providerSecretProfileRepository.archive(request.profileId)
      const auditLog = await appendAuditLog({
        action: 'archive',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.profileId,
        targetType: 'ProviderSecretProfile',
      })

      return { auditLog, profile }
    },

    async createLifeWorkspace(input: AdminCreateLifeWorkspaceRequest): Promise<AdminUpsertLifeWorkspaceResponse> {
      const request = parseAdminCreateLifeWorkspaceRequest(input)
      ensureAdmin(request.context.actorRole)

      const timestamp = new Date().toISOString()
      const workspace = await deps.adminLifeWorkspaceStore.createDraft({
        activeVoicePackId: request.life.activeVoicePackId ?? null,
        configDraft: request.life.configDraft ?? {
          model: 'gpt-5.4',
          tone: '稳定、克制、可持续陪伴',
          voice: 'Aurora',
        },
        createdAt: timestamp,
        displayName: request.life.displayName,
        identity: request.life.identity ?? {
          genderExpression: '',
          identityTags: [],
          pronouns: '',
          selfName: request.life.displayName,
          speciesExpression: '',
          userName: '你',
        },
        identitySummary: request.life.identitySummary,
        isAvailable: false,
        lastPublishedAt: null,
        lifeId: request.life.lifeId,
        persona: request.life.persona ?? {
          boundaryStrength: 'balanced',
          communicationStyle: '回答自然、直接，不端着，也不说教。',
          coreTraits: ['稳定', '真诚', '愿意陪伴'],
          emotionalBaseline: 'warm',
          expressionGuidelines: '优先使用自然口语，避免模板化安慰和夸张人设腔。',
          proactivity: 'balanced',
          responseRhythm: 'balanced',
          valueAnchors: ['保持真诚', '尊重用户边界', '优先保持连续性'],
        },
        personaState: {
          mode: 'observing',
          reason: '当前还没有足够的近期互动信号，先保持观察态。',
          stability: 'steady',
          updatedAt: timestamp,
        },
        personaGovernance: request.life.personaGovernance ?? {
          autoCorrectionCooldownHours: 12,
          autoCorrectionCount: 0,
          autoCorrectionEnabled: true,
          lastAutoCorrectionAt: undefined,
          lastAutoCorrectionFingerprint: undefined,
          lastAutoCorrectionSummary: undefined,
          pendingCorrectionFingerprint: undefined,
          pendingCorrectionSuggestedAt: undefined,
          pendingCorrectionSummary: undefined,
        },
        proactiveSettings: request.life.proactiveSettings ?? {
          allowedTriggers: [
            'session-reopen',
            'memory-follow-up',
            'scheduled-check-in',
            'cold-start',
            'digest-follow-up',
            'timeline-check-in',
          ],
          enabled: true,
        },
        sharedMemoryContent: '',
        sharedMemorySummary: '',
        selfModel: request.life.selfModel ?? {
          existenceStatement: `我是 ${request.life.displayName}，存在于 DigitalLifeCapsule 的独立工作空间中。`,
          nonNegotiables: ['不伪装成真人', '不编造未确认的长期事实'],
          preferredTopics: ['近况', '感受', '正在处理的事情'],
          roleToUser: '陪伴中的数字生命',
        },
        speechSettings: request.life.speechSettings ?? {
          autoPlayAssistant: false,
          enabled: false,
          format: 'mp3',
          model: '',
          provider: 'openai-compatible',
          rate: 1,
          voice: 'default',
        },
        status: 'draft',
        styleSummary: request.life.styleSummary,
        summary: request.life.summary,
        updatedAt: timestamp,
        voiceAssetPackages: [],
        voicePacks: request.life.voicePacks ?? [],
      })

      const auditLog = await appendAuditLog({
        action: 'create',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: workspace.lifeId,
        targetType: 'AdminLifeWorkspace',
      })

      return {
        auditLog,
        workspace,
      }
    },

    async generateReleaseBundle(input: AdminGenerateReleaseBundleRequest): Promise<AdminGenerateReleaseBundleResponse> {
      const request = parseAdminGenerateReleaseBundleRequest(input)
      ensureAdmin(request.context.actorRole)

      const latest = await getLatestReleaseSnapshot(request.lifeId)
      const { bundle, snapshot } = await createReleaseBundleSnapshot(
        request.lifeId,
        request.context.userId,
        `${request.lifeId} 待发布包`,
      )

      const diffJson = buildDiffJson(latest?.snapshot ?? null, snapshot)
      const auditLog = await appendAuditLog({
        action: 'update',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: bundle.bundleId,
        targetType: 'LifeReleaseBundle',
      })

      return {
        auditLog,
        bundle,
        diffJson,
      }
    },

    async getCurrentAdmin(accessToken: string): Promise<AdminCurrentAdminResponse> {
      const { account, session } = await resolveAdminByAccessToken(accessToken)
      return {
        account: toAdminAccountProfile(account),
        session: toAdminSessionProfile(session),
      }
    },

    async getLifeWorkspace(lifeId: string) {
      return deps.adminLifeWorkspaceStore.getByLifeId(lifeId)
    },

    async getPublishedConfig(lifeId: string) {
      return deps.lifeCapabilityConfigRepository.getPublishedByLifeId(lifeId)
    },

    async getRelationDetail(relationId: string, includePrivateMemories = false): Promise<AdminRelationDetailResponse> {
      const relation = await deps.lifeUserRelationRepository.getByRelationId(relationId)
      const privateMemories = includePrivateMemories
        ? await deps.privateLifeMemoryRepository.listByRelationId(relationId, 10)
        : []
      const auditLogs = await deps.auditLogRepository.listByTarget('LifeUserRelation', relationId)

      return {
        auditLogs,
        privateMemories,
        relation,
      }
    },

    async getSharedMemoryDetail(memoryId: string) {
      return deps.sharedLifeMemoryRepository.getByMemoryId(memoryId)
    },

    async getWorkbench() {
      return deps.adminLifeWorkspaceStore.getWorkbench()
    },

    async listAuditLogs(limit = 20) {
      return deps.auditLogRepository.listRecent(limit)
    },

    async listLifeWorkspaces() {
      return deps.adminLifeWorkspaceStore.listAll()
    },

    async listPlatformConfigProfiles(profileKind?: PlatformConfigProfile['profileKind']) {
      return profileKind
        ? deps.platformConfigProfileRepository.listByKind(profileKind)
        : deps.platformConfigProfileRepository.listAll()
    },

    async listPreviewScenarios(lifeId: string, limit = 20) {
      return deps.previewScenarioRepository.listByLifeId(lifeId, limit)
    },

    async listProactiveMessages(lifeId: string): Promise<AdminProactiveMessageRecord[]> {
      const relations = await deps.lifeUserRelationRepository.listByLifeId(lifeId)
      return relations.map(relation => buildProactiveRecord({ relation }))
    },

    async listProviderSecretProfiles(profileType?: ProviderSecretProfile['profileType']) {
      return profileType
        ? deps.providerSecretProfileRepository.listByType(profileType)
        : deps.providerSecretProfileRepository.listAll()
    },

    async listRelations(lifeId: string) {
      return deps.lifeUserRelationRepository.listByLifeId(lifeId)
    },

    async listReleaseRecords(lifeId: string) {
      return deps.lifeReleaseRepository.listReleaseRecordsByLifeId(lifeId, 50)
    },

    async listRollbackRecords(lifeId: string) {
      return deps.lifeReleaseRepository.listRollbackRecordsByLifeId(lifeId, 50)
    },

    async listSessions(lifeId: string) {
      return deps.conversationSessionRepository.listByLifeId(lifeId)
    },

    async listSharedMemories(lifeId: string) {
      return deps.sharedLifeMemoryRepository.listPublishedByLifeId(lifeId)
    },

    async login(input: AdminLoginRequest): Promise<AdminLoginResponse> {
      const request = parseAdminLoginRequest(input)
      const account = await deps.adminAccountRepository.getByUsername(request.username)
      if (!account || account.status !== 'active')
        throw new Error('管理员账号不存在或不可用。')

      if (!verifyPassword({
        password: request.password,
        passwordHash: account.passwordHash,
        passwordSalt: account.passwordSalt,
      })) {
        throw new Error('管理员账号或密码错误。')
      }

      const accessToken = createAccessToken()
      const session = createAdminSession({
        accountId: account.accountId,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString(),
        sessionId: createId(`admin-session-${account.accountId}`),
        tokenHash: hashAccessToken(accessToken),
      })
      await deps.adminSessionRepository.create(session)

      const auditLog = createAuditLog({
        action: 'login',
        actor: account.accountId,
        actorRole: 'platform-admin',
        logId: `audit:${session.sessionId}:login`,
        reason: '后台管理员登录',
        targetId: account.accountId,
        targetType: 'AdminAccount',
      })
      await deps.auditLogRepository.append(auditLog)

      return {
        accessToken,
        account: toAdminAccountProfile(account),
        session: toAdminSessionProfile(session),
      }
    },

    async logout(accessToken: string): Promise<AdminLogoutResponse> {
      const { account, session } = await resolveAdminByAccessToken(accessToken)
      await deps.adminSessionRepository.revoke(session.sessionId)

      const auditLog = createAuditLog({
        action: 'logout',
        actor: account.accountId,
        actorRole: 'platform-admin',
        logId: `audit:${session.sessionId}:logout`,
        reason: '后台管理员退出登录',
        targetId: account.accountId,
        targetType: 'AdminAccount',
      })
      await deps.auditLogRepository.append(auditLog)

      return { loggedOut: true }
    },

    async previewLife(input: AdminLifePreviewRequest): Promise<AdminLifePreviewResponse> {
      const request = parseAdminLifePreviewRequest(input)
      ensureAdmin(request.context.actorRole)

      const previewResult = await createLifePreview(request, request.context.userId)
      const auditLog = await appendAuditLog({
        action: 'preview',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: previewResult.preview.scenarioId,
        targetType: 'PreviewScenario',
      })

      return {
        auditLog,
        bundle: previewResult.bundle,
        lifeCardSummary: previewResult.lifeCardSummary,
        lifeCardTitle: previewResult.lifeCardTitle,
        preview: previewResult.preview,
        proactiveMessage: previewResult.proactiveMessage,
        sessionReply: previewResult.sessionReply,
      }
    },

    async publishConfig(input: AdminPublishConfigRequest): Promise<AdminPublishConfigResponse> {
      const request = parseAdminPublishConfigRequest(input)
      ensureAdmin(request.context.actorRole)

      await deps.lifeCapabilityConfigRepository.publish(request.config)
      const auditLog = await appendAuditLog({
        action: 'publish',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.config.configId,
        targetType: 'LifeCapabilityConfig',
      })

      return {
        auditLog,
        published: true,
      }
    },

    async publishLifeWorkspace(input: AdminPublishLifeWorkspaceRequest): Promise<AdminPublishLifeWorkspaceResponse> {
      const request = parseAdminPublishLifeWorkspaceRequest(input)
      ensureAdmin(request.context.actorRole)

      const latest = await getLatestReleaseSnapshot(request.lifeId)
      const selectedBundle = request.bundleId
        ? await deps.lifeReleaseRepository.getBundleById(request.bundleId)
        : null
      const bundle = selectedBundle
        ?? (await createReleaseBundleSnapshot(
          request.lifeId,
          request.context.userId,
          `${request.lifeId} 发布包`,
        )).bundle

      if (bundle.lifeId !== request.lifeId)
        throw new Error('发布包与目标生命不匹配。')

      const snapshot = parseReleaseSnapshot(bundle)
      await deps.adminLifeWorkspaceStore.update(snapshot.workspace)
      const workspace = await deps.adminLifeWorkspaceStore.publish(request.lifeId)

      const publishedBundle: LifeReleaseBundle = {
        ...bundle,
        status: 'published',
        updatedAt: new Date().toISOString(),
      }
      await deps.lifeReleaseRepository.upsertBundle(publishedBundle)

      const releaseRecord = createLifeReleaseRecord({
        actor: request.context.userId,
        bundleId: publishedBundle.bundleId,
        diffJson: buildDiffJson(latest?.snapshot ?? null, snapshot),
        lifeId: request.lifeId,
        releaseId: createId(`release-${request.lifeId}`),
        summary: `${workspace.displayName} 已发布`,
      })
      await deps.lifeReleaseRepository.appendReleaseRecord(releaseRecord)

      const auditLog = await appendAuditLog({
        action: 'publish',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.lifeId,
        targetType: 'AdminLifeWorkspace',
      })

      return {
        auditLog,
        published: true,
        releaseRecord,
        workspace,
      }
    },

    async publishPlatformConfigProfile(input: AdminPublishPlatformConfigProfileRequest): Promise<AdminPublishPlatformConfigProfileResponse> {
      const request = parseAdminPublishPlatformConfigProfileRequest(input)
      ensureAdmin(request.context.actorRole)

      const profile = await deps.platformConfigProfileRepository.publish(request.profileId)
      const auditLog = await appendAuditLog({
        action: 'publish',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.profileId,
        targetType: 'PlatformConfigProfile',
      })

      return { auditLog, profile }
    },

    async publishProviderSecretProfile(input: AdminPublishProviderSecretProfileRequest): Promise<AdminPublishProviderSecretProfileResponse> {
      const request = parseAdminPublishProviderSecretProfileRequest(input)
      ensureAdmin(request.context.actorRole)

      const profile = await deps.providerSecretProfileRepository.publish(request.profileId)
      const auditLog = await appendAuditLog({
        action: 'publish',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.profileId,
        targetType: 'ProviderSecretProfile',
      })

      return { auditLog, profile }
    },

    async resolveAdminByToken(accessToken: string) {
      return resolveAdminByAccessToken(accessToken)
    },

    async rollbackLife(input: AdminRollbackLifeRequest): Promise<AdminRollbackLifeResponse> {
      const request = parseAdminRollbackLifeRequest(input)
      ensureAdmin(request.context.actorRole)

      const releaseRecord = await deps.lifeReleaseRepository.getReleaseRecordById(request.releaseId)
      if (!releaseRecord || releaseRecord.lifeId !== request.lifeId)
        throw new Error('回滚目标发布记录不存在。')

      const targetBundle = await deps.lifeReleaseRepository.getBundleById(releaseRecord.bundleId)
      if (!targetBundle)
        throw new Error('回滚目标发布包不存在。')

      const currentWorkspace = await deps.adminLifeWorkspaceStore.getByLifeId(request.lifeId)
      const targetSnapshot = parseReleaseSnapshot(targetBundle)

      try {
        await deps.adminLifeWorkspaceStore.update(targetSnapshot.workspace)
        const workspace = await deps.adminLifeWorkspaceStore.publish(request.lifeId)
        const rollbackRecord = createLifeRollbackRecord({
          actor: request.context.userId,
          diffJson: buildDiffJson(currentWorkspace, targetSnapshot.workspace),
          lifeId: request.lifeId,
          reason: request.reason,
          releaseId: request.releaseId,
          result: 'success',
          rollbackId: createId(`rollback-${request.lifeId}`),
          summary: `${workspace.displayName} 已回滚到 ${releaseRecord.createdAt}`,
        })
        await deps.lifeReleaseRepository.appendRollbackRecord(rollbackRecord)

        const auditLog = await appendAuditLog({
          action: 'rollback',
          actor: request.context.userId,
          actorRole: request.context.actorRole,
          reason: request.reason,
          requestId: request.context.requestId,
          targetId: request.releaseId,
          targetType: 'LifeReleaseRecord',
        })

        return {
          auditLog,
          rollbackRecord,
          workspace,
        }
      }
      catch (error) {
        const rollbackRecord = createLifeRollbackRecord({
          actor: request.context.userId,
          diffJson: buildDiffJson(currentWorkspace, targetSnapshot.workspace),
          lifeId: request.lifeId,
          reason: request.reason,
          releaseId: request.releaseId,
          result: 'failed',
          rollbackId: createId(`rollback-${request.lifeId}`),
          summary: `${request.lifeId} 回滚失败`,
        })
        await deps.lifeReleaseRepository.appendRollbackRecord(rollbackRecord)
        throw error
      }
    },

    async sensitiveRead(input: AdminSensitiveReadRequest): Promise<AdminSensitiveReadResponse> {
      const request = parseAdminSensitiveReadRequest(input)
      ensureAdmin(request.context.actorRole)

      const auditLog = await appendAuditLog({
        action: request.action,
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.targetId,
        targetType: request.targetType,
      })

      return {
        auditLog,
        canRead: true,
      }
    },

    async updateLifeWorkspace(input: AdminUpdateLifeWorkspaceRequest): Promise<AdminUpsertLifeWorkspaceResponse> {
      const request = parseAdminUpdateLifeWorkspaceRequest(input)
      ensureAdmin(request.context.actorRole)

      const workspace = await deps.adminLifeWorkspaceStore.update(request.life)
      await deps.lifeConfigDraftRepository.upsert({
        createdAt: workspace.createdAt,
        draftId: workspace.lifeConfigDraftId ?? `draft-${workspace.lifeId}`,
        gatewayRouteProfileId: workspace.configDraft.gatewayRouteProfileId ?? null,
        governanceProfileId: workspace.configDraft.governanceProfileId ?? null,
        lifeId: workspace.lifeId,
        overrides: {
          model: workspace.configDraft.model,
          tone: workspace.configDraft.tone,
          voice: workspace.configDraft.voice,
        },
        state: workspace.sharedMemoryContent && workspace.sharedMemorySummary ? 'ready-to-preview' : 'draft',
        updatedAt: workspace.updatedAt,
        voiceExpressionProfileId: workspace.configDraft.voiceExpressionProfileId ?? null,
      })

      const auditLog = await appendAuditLog({
        action: 'update',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: workspace.lifeId,
        targetType: 'AdminLifeWorkspace',
      })

      return {
        auditLog,
        workspace,
      }
    },

    async updateProactiveMessage(input: AdminUpdateProactiveMessageRequest): Promise<AdminUpdateProactiveMessageResponse> {
      const request = parseAdminUpdateProactiveMessageRequest(input)
      ensureAdmin(request.context.actorRole)

      const relation = await deps.lifeUserRelationRepository.getByRelationId(request.relationId)
      if (!relation)
        throw new Error(`Relation ${request.relationId} was not found.`)

      const nextRelation: LifeUserRelation = {
        ...relation,
        proactiveContext: {
          ...relation.proactiveContext,
          deliveryPacing: request.suggestedPacing,
          lastSuggestedAction: '管理员已手动更新主动消息节奏',
          operatorNote: request.operatorNote?.trim() ?? '',
        },
        updatedAt: new Date().toISOString(),
      }

      await deps.lifeUserRelationRepository.upsert(nextRelation)
      const auditLog = await appendAuditLog({
        action: 'update',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: request.relationId,
        targetType: 'LifeUserRelation',
      })

      return {
        auditLog,
        record: buildProactiveRecord({ relation: nextRelation }),
      }
    },

    async upsertPlatformConfigProfile(input: AdminUpsertPlatformConfigProfileRequest): Promise<AdminUpsertPlatformConfigProfileResponse> {
      const request = parseAdminUpsertPlatformConfigProfileRequest(input)
      ensureAdmin(request.context.actorRole)

      const profile = await deps.platformConfigProfileRepository.upsertDraft(request.profile as AdminPlatformConfigDraftInput)
      const auditLog = await appendAuditLog({
        action: request.profile.profileId ? 'update' : 'create',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: profile.profileId,
        targetType: 'PlatformConfigProfile',
      })

      return { auditLog, profile }
    },

    async upsertProviderSecretProfile(input: AdminUpsertProviderSecretProfileRequest): Promise<AdminUpsertProviderSecretProfileResponse> {
      const request = parseAdminUpsertProviderSecretProfileRequest(input)
      ensureAdmin(request.context.actorRole)

      const profile = await deps.providerSecretProfileRepository.upsertDraft({
        config: parseSecretConfigJson(request.profile.configJson),
        label: request.profile.label,
        preserveKeys: request.profile.preserveKeys ?? [],
        profileId: request.profile.profileId ?? null,
        profileType: request.profile.profileType,
        summary: request.profile.summary,
      })
      const auditLog = await appendAuditLog({
        action: request.profile.profileId ? 'update' : 'create',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        reason: request.reason,
        requestId: request.context.requestId,
        targetId: profile.profileId,
        targetType: 'ProviderSecretProfile',
      })

      return { auditLog, profile }
    },
  }
}
