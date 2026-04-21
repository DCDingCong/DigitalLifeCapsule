import type { StudioAdminRole, StudioNavigationItem } from './permissions'

import { createStudioNavigation, getStudioPagePermission } from './permissions'

export interface StudioEntryPoint {
  defaultPackageId: StudioNavigationItem['packageId']
  role: StudioAdminRole
}

export function getStudioEntryPoint(role: StudioAdminRole): StudioEntryPoint {
  const navigation = createStudioNavigation(role)
  const defaultItem = navigation[0]
  if (!defaultItem)
    throw new Error(`No available studio navigation for role: ${role}`)

  return {
    defaultPackageId: defaultItem.packageId,
    role,
  }
}

export function canStudioRoleAccessPackage(role: StudioAdminRole, packageId: StudioNavigationItem['packageId']): boolean {
  return getStudioPagePermission(role, packageId).canView
}
