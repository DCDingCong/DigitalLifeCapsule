import type { LifeUserRelationRepository, RelationReadRequest, RelationReadResponse } from '@digital-life-capsule/life-customer-contracts'
import {

  parseRelationReadRequest,
} from '@digital-life-capsule/life-customer-contracts'

export function createRelationModule(deps: {
  lifeUserRelationRepository: LifeUserRelationRepository
}) {
  return {
    async read(input: RelationReadRequest): Promise<RelationReadResponse> {
      const request = parseRelationReadRequest(input)
      const relation = await deps.lifeUserRelationRepository.getByLifeUser(
        request.context.lifeId,
        request.context.userId,
      )

      return {
        relation,
      }
    },
  }
}
