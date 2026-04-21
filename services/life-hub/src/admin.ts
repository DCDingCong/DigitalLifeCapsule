import type { AdminPublishConfigRequest, AdminPublishConfigResponse, AdminSensitiveReadRequest, AdminSensitiveReadResponse, AuditLogRepository, LifeCapabilityConfigRepository } from '@digital-life-capsule/life-customer-contracts'
import {

  parseAdminPublishConfigRequest,
  parseAdminSensitiveReadRequest,
} from '@digital-life-capsule/life-customer-contracts'
import { createAuditLog } from '@digital-life-capsule/life-customer-domain'

function ensureAdmin(actorRole: string) {
  if (actorRole !== 'platform-admin')
    throw new Error('Only platform-admin can perform this action.')
}

export function createAdminModule(deps: {
  auditLogRepository: AuditLogRepository
  lifeCapabilityConfigRepository: LifeCapabilityConfigRepository
}) {
  return {
    async publishConfig(input: AdminPublishConfigRequest): Promise<AdminPublishConfigResponse> {
      const request = parseAdminPublishConfigRequest(input)

      ensureAdmin(request.context.actorRole)
      await deps.lifeCapabilityConfigRepository.publish(request.config)

      const auditLog = createAuditLog({
        action: 'publish',
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        logId: `audit:${request.context.requestId}:publish`,
        reason: request.reason,
        targetId: request.config.configId,
        targetType: 'LifeCapabilityConfig',
      })
      await deps.auditLogRepository.append(auditLog)

      return {
        auditLog,
        published: true,
      }
    },
    async sensitiveRead(input: AdminSensitiveReadRequest): Promise<AdminSensitiveReadResponse> {
      const request = parseAdminSensitiveReadRequest(input)

      ensureAdmin(request.context.actorRole)

      const auditLog = createAuditLog({
        action: request.action,
        actor: request.context.userId,
        actorRole: request.context.actorRole,
        logId: `audit:${request.context.requestId}:${request.action}`,
        reason: request.reason,
        targetId: request.targetId,
        targetType: request.targetType,
      })
      await deps.auditLogRepository.append(auditLog)

      return {
        auditLog,
        canRead: true,
      }
    },
  }
}
