import type { StudioPagePackageId } from './page-packages'

import { STUDIO_PAGE_PACKAGES } from './page-packages'

export type StudioAdminRole = 'platform-admin'

export type StudioFieldCategory
  = | 'platform-secret'
    | 'platform-config'
    | 'life-config'
    | 'private-sensitive'

export type StudioFieldResource
  = | 'provider-secret'
    | 'platform-config'
    | 'life-profile'
    | 'shared-memory'
    | 'private-memory'
    | 'private-relation'
    | 'release-record'
    | 'rollback-record'
    | 'audit-log'

export interface StudioPagePermission {
  canApprove: boolean
  canView: boolean
  canWrite: boolean
}

export interface StudioFieldPermission {
  auditRequired: boolean
  canApprove: boolean
  canView: boolean
  canWrite: boolean
  category: StudioFieldCategory
  fieldId: string
  resource: StudioFieldResource
}

export interface StudioNavigationItem {
  packageId: StudioPagePackageId
  pages: string[]
  summary: string
}

const DEFAULT_PAGE_PERMISSION: StudioPagePermission = {
  canApprove: true,
  canView: true,
  canWrite: true,
}

export const STUDIO_FIELD_PERMISSION_TABLE: StudioFieldPermission[] = [
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'platform-secret',
    fieldId: 'maskedConfig',
    resource: 'provider-secret',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'platform-config',
    fieldId: 'config',
    resource: 'platform-config',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'life-config',
    fieldId: 'gatewayRouteProfileId',
    resource: 'life-profile',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'life-config',
    fieldId: 'voiceExpressionProfileId',
    resource: 'life-profile',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'life-config',
    fieldId: 'governanceProfileId',
    resource: 'life-profile',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'life-config',
    fieldId: 'sharedMemoryContent',
    resource: 'shared-memory',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: false,
    category: 'private-sensitive',
    fieldId: 'privateMemoryContent',
    resource: 'private-memory',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: false,
    category: 'private-sensitive',
    fieldId: 'privateRelationBoundaryState',
    resource: 'private-relation',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: false,
    category: 'private-sensitive',
    fieldId: 'diffJson',
    resource: 'release-record',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: false,
    category: 'private-sensitive',
    fieldId: 'reason',
    resource: 'audit-log',
  },
]

export function getStudioPagePermission(_role: StudioAdminRole, _packageId: StudioPagePackageId): StudioPagePermission {
  return DEFAULT_PAGE_PERMISSION
}

export function getStudioFieldPermission(
  _role: StudioAdminRole,
  resource: StudioFieldResource,
  fieldId: string,
): StudioFieldPermission {
  const result = STUDIO_FIELD_PERMISSION_TABLE.find(item => item.resource === resource && item.fieldId === fieldId)
  if (!result)
    throw new Error(`Unknown studio field permission: ${resource}.${fieldId}`)

  return result
}

export function createStudioNavigation(role: StudioAdminRole): StudioNavigationItem[] {
  return STUDIO_PAGE_PACKAGES
    .filter(item => getStudioPagePermission(role, item.id).canView)
    .map(item => ({
      packageId: item.id,
      pages: item.pages.map(page => page.id),
      summary: item.summary,
    }))
}
