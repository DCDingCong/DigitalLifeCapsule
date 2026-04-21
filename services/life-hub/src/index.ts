import type {
  AdminAccountRepository,
  AdminSessionRepository,
  AuditLogRepository,
  ChannelIdentityRepository,
  ConversationSessionRepository,
  LifeCapabilityConfigRepository,
  LifeConfigDraftRepository,
  LifeUserRelationRepository,
  PlatformConfigProfileRepository,
  PreviewScenarioRepository,
  PrivateLifeMemoryRepository,
  ProviderSecretProfileRepository,
  SessionReplyGenerator,
  SharedLifeMemoryRepository,
} from '@digital-life-capsule/life-customer-contracts'

import { LIFE_HUB_MODULE_CONTRACTS } from '@digital-life-capsule/life-customer-contracts'

import { createAdminModule } from './admin.js'
import { createIdentityModule } from './identity.js'
import { createMemoryModule } from './memory.js'
import { createDemoReplyGenerator, createFileBackedPersistence, createSqliteBackedPersistence } from './persistence.js'
import { createRelationModule } from './relation.js'
import { createSessionModule } from './session.js'

export function createLifeHubModules(deps: {
  adminAccountRepository: AdminAccountRepository
  adminLifeWorkspaceStore: ReturnType<typeof createSqliteBackedPersistence>['adminLifeWorkspaceStore']
  adminSessionRepository: AdminSessionRepository
  auditLogRepository: AuditLogRepository
  channelIdentityRepository: ChannelIdentityRepository
  conversationSessionRepository: ConversationSessionRepository
  lifeCapabilityConfigRepository: LifeCapabilityConfigRepository
  lifeConfigDraftRepository: LifeConfigDraftRepository
  lifeReleaseRepository: ReturnType<typeof createSqliteBackedPersistence>['lifeReleaseRepository']
  lifeUserRelationRepository: LifeUserRelationRepository
  platformConfigProfileRepository: PlatformConfigProfileRepository
  previewScenarioRepository: PreviewScenarioRepository
  privateLifeMemoryRepository: PrivateLifeMemoryRepository
  providerSecretProfileRepository: ProviderSecretProfileRepository
  replyGenerator: SessionReplyGenerator
  sharedLifeMemoryRepository: SharedLifeMemoryRepository
}) {
  return {
    admin: createAdminModule({
      adminAccountRepository: deps.adminAccountRepository,
      adminLifeWorkspaceStore: deps.adminLifeWorkspaceStore,
      adminSessionRepository: deps.adminSessionRepository,
      auditLogRepository: deps.auditLogRepository,
      conversationSessionRepository: deps.conversationSessionRepository,
      lifeCapabilityConfigRepository: deps.lifeCapabilityConfigRepository,
      lifeConfigDraftRepository: deps.lifeConfigDraftRepository,
      lifeReleaseRepository: deps.lifeReleaseRepository,
      lifeUserRelationRepository: deps.lifeUserRelationRepository,
      platformConfigProfileRepository: deps.platformConfigProfileRepository,
      previewScenarioRepository: deps.previewScenarioRepository,
      privateLifeMemoryRepository: deps.privateLifeMemoryRepository,
      providerSecretProfileRepository: deps.providerSecretProfileRepository,
      replyGenerator: deps.replyGenerator,
      sharedLifeMemoryRepository: deps.sharedLifeMemoryRepository,
    }),
    identity: createIdentityModule({
      channelIdentityRepository: deps.channelIdentityRepository,
    }),
    memory: createMemoryModule({
      privateLifeMemoryRepository: deps.privateLifeMemoryRepository,
      sharedLifeMemoryRepository: deps.sharedLifeMemoryRepository,
    }),
    metadata: LIFE_HUB_MODULE_CONTRACTS,
    relation: createRelationModule({
      lifeUserRelationRepository: deps.lifeUserRelationRepository,
    }),
    session: createSessionModule({
      conversationSessionRepository: deps.conversationSessionRepository,
      lifeUserRelationRepository: deps.lifeUserRelationRepository,
      privateLifeMemoryRepository: deps.privateLifeMemoryRepository,
      replyGenerator: deps.replyGenerator,
      sharedLifeMemoryRepository: deps.sharedLifeMemoryRepository,
    }),
  }
}

export {
  createDemoReplyGenerator,
  createFileBackedPersistence,
  createSqliteBackedPersistence,
}
