import { describe, expect, it } from 'vitest'

import {
  createStudioNavigation,
  getStudioAuditActionLabel,
  getStudioEntryPoint,
  getStudioFieldCategoryLabel,
  getStudioFieldLabel,
  getStudioFieldPermission,
  getStudioFieldResourceLabel,
  getStudioLifeLabel,
  getStudioPackageLabel,
  getStudioPagePermission,
  getStudioPlatformKindLabel,
  getStudioPreviewScenarioLabel,
  getStudioProviderTypeLabel,
  getStudioRoleLabel,
  getStudioTargetTypeLabel,
  getStudioWorkflow,
  STUDIO_PAGE_PACKAGES,
  STUDIO_ROLLOUT_ORDER,
} from './index'

describe('life-studio navigation and permissions', () => {
  it('shows a single formal admin navigation set', () => {
    const navigation = createStudioNavigation('platform-admin')

    expect(navigation.map(item => item.packageId)).toEqual(STUDIO_PAGE_PACKAGES.map(item => item.id))
    expect(getStudioEntryPoint('platform-admin').defaultPackageId).toBe('dashboard')
  })

  it('keeps all formal packages visible and writable for the single admin role', () => {
    const permission = getStudioPagePermission('platform-admin', 'config-center')

    expect(permission.canView).toBe(true)
    expect(permission.canWrite).toBe(true)
    expect(permission.canApprove).toBe(true)
  })

  it('marks private sensitive fields as audited but read-only', () => {
    const permission = getStudioFieldPermission('platform-admin', 'private-memory', 'privateMemoryContent')

    expect(permission.canView).toBe(true)
    expect(permission.canWrite).toBe(false)
    expect(permission.auditRequired).toBe(true)
    expect(permission.category).toBe('private-sensitive')
  })
})

describe('life-studio workflows and rollout', () => {
  it('defines life management as full draft-preview-publish-rollback workflow', () => {
    const workflow = getStudioWorkflow('life-management')

    expect(workflow.steps.map(step => step.action)).toEqual([
      'draft-edit',
      'preview',
      'generate-release-bundle',
      'publish',
      'rollback',
    ])
  })

  it('keeps config center ahead of publish center and audit center in rollout order', () => {
    expect(STUDIO_ROLLOUT_ORDER).toEqual([
      'dashboard',
      'life-management',
      'config-center',
      'shared-memory',
      'relations',
      'sessions',
      'publish-center',
      'audit-center',
    ])
  })

  it('renders studio labels in Chinese-friendly form', () => {
    expect(getStudioRoleLabel('platform-admin')).toBe('后台管理员')
    expect(getStudioPackageLabel('life-management')).toBe('生命管理')
    expect(getStudioLifeLabel({ lifeId: 'life-aurora' })).toBe('极光 Aurora')
    expect(getStudioFieldResourceLabel('provider-secret')).toBe('Provider 密钥档案')
    expect(getStudioFieldCategoryLabel('private-sensitive')).toBe('私有敏感数据')
    expect(getStudioFieldLabel('gatewayRouteProfileId')).toBe('网关与模型路由')
    expect(getStudioTargetTypeLabel('LifeUserRelation')).toBe('用户关系')
    expect(getStudioAuditActionLabel('read-sensitive')).toBe('敏感读取')
    expect(getStudioProviderTypeLabel('voice-provider')).toBe('语音服务')
    expect(getStudioPlatformKindLabel('voice-expression')).toBe('语音与表达档案')
    expect(getStudioPreviewScenarioLabel('session-turn')).toBe('会话回复预览')
  })
})
