import type { ChannelIdentityRepository, IdentityResolveRequest, IdentityResolveResponse } from '@digital-life-capsule/life-customer-contracts'
import {

  parseIdentityResolveRequest,
} from '@digital-life-capsule/life-customer-contracts'

export function createIdentityModule(deps: {
  channelIdentityRepository: ChannelIdentityRepository
}) {
  return {
    async resolve(input: IdentityResolveRequest): Promise<IdentityResolveResponse> {
      const request = parseIdentityResolveRequest(input)
      const user = await deps.channelIdentityRepository.findUserByChannelIdentity(
        request.channel,
        request.channelUserId,
      )

      return {
        bindingStatus: user ? 'bound' : 'missing',
        channel: request.channel,
        user,
      }
    },
  }
}
