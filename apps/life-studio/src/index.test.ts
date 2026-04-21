import { describe, expect, it } from 'vitest'

import {
  createStudioNavigation,
  getStudioEntryPoint,
  getStudioFieldPermission,
  getStudioPagePermission,
  getStudioWorkflow,
  STUDIO_PAGE_PACKAGES,
  STUDIO_ROLLOUT_ORDER,
} from './index'

describe('life-studio navigation and permissions', () => {
  it('shows operator navigation without sensitive audit and gateway packages', () => {
    const navigation = createStudioNavigation('platform-operator')

    expect(navigation.map(item => item.packageId)).toEqual([
      'life-management',
      'shared-memory-management',
      'proactive-strategy-management',
    ])
  })

  it('shows admin navigation including config and audit packages', () => {
    const navigation = createStudioNavigation('platform-admin')

    expect(navigation.map(item => item.packageId)).toEqual(STUDIO_PAGE_PACKAGES.map(item => item.id))
    expect(getStudioEntryPoint('platform-admin').defaultPackageId).toBe('life-management')
  })

  it('blocks operator from reading private sensitive fields', () => {
    const permission = getStudioFieldPermission('platform-operator', 'private-memory', 'privateMemoryContent')

    expect(permission.canView).toBe(false)
    expect(permission.canWrite).toBe(false)
    expect(permission.auditRequired).toBe(true)
  })

  it('allows admin to read private sensitive fields but keeps them read-only', () => {
    const permission = getStudioFieldPermission('platform-admin', 'private-memory', 'privateMemoryContent')

    expect(permission.canView).toBe(true)
    expect(permission.canWrite).toBe(false)
    expect(permission.category).toBe('private-sensitive')
  })

  it('keeps audited config visible to operator but approval-only for admin', () => {
    const fieldPermission = getStudioFieldPermission('platform-operator', 'shared-memory', 'content')
    const pagePermission = getStudioPagePermission('platform-admin', 'shared-memory-management')

    expect(fieldPermission.canView).toBe(true)
    expect(fieldPermission.canApprove).toBe(false)
    expect(pagePermission.canApprove).toBe(true)
  })
})

describe('life-studio workflows and rollout', () => {
  it('defines observer-first life-management workflow with approval and rollback', () => {
    const workflow = getStudioWorkflow('life-management')

    expect(workflow.observerFirst).toBe(true)
    expect(workflow.steps.map(step => step.action)).toEqual([
      'draft-edit',
      'submit-approval',
      'approve-publish',
      'rollback',
    ])
  })

  it('keeps config-gateway as admin-only writable package', () => {
    const workflow = getStudioWorkflow('config-gateway')
    const permission = getStudioPagePermission('platform-operator', 'config-gateway')

    expect(workflow.steps.map(step => step.by)).toEqual([
      'platform-admin',
      'platform-admin',
      'platform-admin',
    ])
    expect(permission.canView).toBe(false)
  })

  it('rolls out observer packages before sensitive audit packages', () => {
    expect(STUDIO_ROLLOUT_ORDER).toEqual([
      'life-management',
      'shared-memory-management',
      'proactive-strategy-management',
      'config-gateway',
      'audit-sensitive-access',
    ])
  })
})
