import type { StudioPagePackageId } from './page-packages'
import { STUDIO_PAGE_PACKAGES } from './page-packages'

export type StudioAdminRole = 'platform-admin' | 'platform-operator'

export type StudioFieldCategory
  = | 'audited-config'
    | 'private-sensitive'
    | 'public-config'

export type StudioFieldResource
  = | 'audit-log'
    | 'config-gateway'
    | 'life-profile'
    | 'private-memory'
    | 'private-relation'
    | 'proactive-strategy'
    | 'shared-memory'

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

const PAGE_PERMISSION_MATRIX: Record<StudioPagePackageId, Record<StudioAdminRole, StudioPagePermission>> = {
  'audit-sensitive-access': {
    'platform-admin': { canApprove: true, canView: true, canWrite: false },
    'platform-operator': { canApprove: false, canView: false, canWrite: false },
  },
  'config-gateway': {
    'platform-admin': { canApprove: true, canView: true, canWrite: true },
    'platform-operator': { canApprove: false, canView: false, canWrite: false },
  },
  'life-management': {
    'platform-admin': { canApprove: true, canView: true, canWrite: true },
    'platform-operator': { canApprove: false, canView: true, canWrite: true },
  },
  'proactive-strategy-management': {
    'platform-admin': { canApprove: true, canView: true, canWrite: true },
    'platform-operator': { canApprove: false, canView: true, canWrite: true },
  },
  'shared-memory-management': {
    'platform-admin': { canApprove: true, canView: true, canWrite: true },
    'platform-operator': { canApprove: false, canView: true, canWrite: true },
  },
}

export const STUDIO_FIELD_PERMISSION_TABLE: StudioFieldPermission[] = [
  {
    auditRequired: false,
    canApprove: false,
    canView: true,
    canWrite: true,
    category: 'public-config',
    fieldId: 'displayName',
    resource: 'life-profile',
  },
  {
    auditRequired: false,
    canApprove: false,
    canView: true,
    canWrite: true,
    category: 'public-config',
    fieldId: 'summary',
    resource: 'life-profile',
  },
  {
    auditRequired: true,
    canApprove: false,
    canView: true,
    canWrite: true,
    category: 'audited-config',
    fieldId: 'publishStatus',
    resource: 'life-profile',
  },
  {
    auditRequired: true,
    canApprove: false,
    canView: true,
    canWrite: true,
    category: 'audited-config',
    fieldId: 'content',
    resource: 'shared-memory',
  },
  {
    auditRequired: true,
    canApprove: false,
    canView: true,
    canWrite: true,
    category: 'audited-config',
    fieldId: 'keywords',
    resource: 'shared-memory',
  },
  {
    auditRequired: true,
    canApprove: false,
    canView: true,
    canWrite: true,
    category: 'audited-config',
    fieldId: 'deliveryPacing',
    resource: 'proactive-strategy',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'audited-config',
    fieldId: 'gatewayProfile',
    resource: 'config-gateway',
  },
  {
    auditRequired: true,
    canApprove: true,
    canView: true,
    canWrite: true,
    category: 'audited-config',
    fieldId: 'modelRouting',
    resource: 'config-gateway',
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
    fieldId: 'reason',
    resource: 'audit-log',
  },
]

export function getStudioPagePermission(role: StudioAdminRole, packageId: StudioPagePackageId): StudioPagePermission {
  const result = PAGE_PERMISSION_MATRIX[packageId][role]
  if (!result)
    throw new Error(`Unknown studio page permission: ${role}.${packageId}`)

  return result
}

export function getStudioFieldPermission(
  role: StudioAdminRole,
  resource: StudioFieldResource,
  fieldId: string,
): StudioFieldPermission {
  const result = STUDIO_FIELD_PERMISSION_TABLE.find(item => item.resource === resource && item.fieldId === fieldId)
  if (!result)
    throw new Error(`Unknown studio field permission: ${resource}.${fieldId}`)

  if (result.category === 'private-sensitive' && role !== 'platform-admin') {
    return {
      ...result,
      canApprove: false,
      canView: false,
      canWrite: false,
    }
  }

  if (result.category === 'audited-config' && role === 'platform-operator') {
    return {
      ...result,
      canApprove: false,
    }
  }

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
