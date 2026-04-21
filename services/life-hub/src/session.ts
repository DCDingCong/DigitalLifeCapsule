import type { ConversationSessionRepository, LifeUserRelationRepository, MemoryReadResponse, PrivateLifeMemoryRepository, SessionReplyGenerator, SessionTurnRequest, SessionTurnResponse, SharedLifeMemoryRepository } from '@digital-life-capsule/life-customer-contracts'
import {

  parseSessionTurnRequest,
} from '@digital-life-capsule/life-customer-contracts'
import { createConversationSession } from '@digital-life-capsule/life-customer-domain'

export function createSessionModule(deps: {
  conversationSessionRepository: ConversationSessionRepository
  lifeUserRelationRepository: LifeUserRelationRepository
  privateLifeMemoryRepository: PrivateLifeMemoryRepository
  replyGenerator: SessionReplyGenerator
  sharedLifeMemoryRepository: SharedLifeMemoryRepository
}) {
  async function readMemories(input: SessionTurnRequest): Promise<MemoryReadResponse> {
    const [sharedMemories, privateMemories] = await Promise.all([
      deps.sharedLifeMemoryRepository.listPublishedByLifeId(input.context.lifeId, 5),
      deps.privateLifeMemoryRepository.listByLifeUser(input.context.lifeId, input.context.userId, 5),
    ])

    return {
      privateMemories,
      sharedMemories,
    }
  }

  return {
    async handleTurn(input: SessionTurnRequest): Promise<SessionTurnResponse> {
      const request = parseSessionTurnRequest(input)
      const [relation, memoryResult, existingSession] = await Promise.all([
        deps.lifeUserRelationRepository.getByLifeUser(request.context.lifeId, request.context.userId),
        readMemories(request),
        deps.conversationSessionRepository.getBySessionId(request.context.sessionId),
      ])

      const session = existingSession ?? createConversationSession({
        channel: request.context.channel,
        lifeId: request.context.lifeId,
        sessionId: request.context.sessionId,
        userId: request.context.userId,
      })
      await deps.conversationSessionRepository.upsert(session)

      const reply = await deps.replyGenerator.generateReply({
        privateMemories: memoryResult.privateMemories,
        relation,
        request,
        sharedMemories: memoryResult.sharedMemories,
      })

      return {
        relation,
        reply,
        session,
        usedPrivateMemoryIds: memoryResult.privateMemories.map(item => item.memoryId),
        usedSharedMemoryIds: memoryResult.sharedMemories.map(item => item.memoryId),
      }
    },
  }
}
