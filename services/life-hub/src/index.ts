import type {
  AuditLogRepository,
  ChannelIdentityRepository,
  ConversationSessionRepository,
  LifeCapabilityConfigRepository,
  LifeUserRelationRepository,
  PrivateLifeMemoryRepository,
  SessionReplyGenerator,
  SharedLifeMemoryRepository,
} from '@digital-life-capsule/life-customer-contracts'

import { LIFE_HUB_MODULE_CONTRACTS } from '@digital-life-capsule/life-customer-contracts'

import { createAdminModule } from './admin'
import { createIdentityModule } from './identity'
import { createMemoryModule } from './memory'
import { createRelationModule } from './relation'
import { createSessionModule } from './session'

export function createLifeHubModules(deps: {
  auditLogRepository: AuditLogRepository
  channelIdentityRepository: ChannelIdentityRepository
  conversationSessionRepository: ConversationSessionRepository
  lifeCapabilityConfigRepository: LifeCapabilityConfigRepository
  lifeUserRelationRepository: LifeUserRelationRepository
  privateLifeMemoryRepository: PrivateLifeMemoryRepository
  replyGenerator: SessionReplyGenerator
  sharedLifeMemoryRepository: SharedLifeMemoryRepository
}) {
  return {
    admin: createAdminModule({
      auditLogRepository: deps.auditLogRepository,
      lifeCapabilityConfigRepository: deps.lifeCapabilityConfigRepository,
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
