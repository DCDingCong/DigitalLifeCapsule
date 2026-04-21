import type { MemoryReadRequest, MemoryReadResponse, PrivateLifeMemoryRepository, SharedLifeMemoryRepository } from '@digital-life-capsule/life-customer-contracts'
import {

  parseMemoryReadRequest,
} from '@digital-life-capsule/life-customer-contracts'

export function createMemoryModule(deps: {
  privateLifeMemoryRepository: PrivateLifeMemoryRepository
  sharedLifeMemoryRepository: SharedLifeMemoryRepository
}) {
  return {
    async readContext(input: MemoryReadRequest): Promise<MemoryReadResponse> {
      const request = parseMemoryReadRequest(input)
      const limit = request.limit ?? 5

      const [sharedMemories, privateMemories] = await Promise.all([
        deps.sharedLifeMemoryRepository.listPublishedByLifeId(request.context.lifeId, limit),
        deps.privateLifeMemoryRepository.listByLifeUser(request.context.lifeId, request.context.userId, limit),
      ])

      return {
        privateMemories,
        sharedMemories,
      }
    },
  }
}
