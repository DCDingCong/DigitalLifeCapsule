import type { StudioPagePackageId } from './page-packages'
import type { StudioAdminRole } from './permissions'

export type StudioWorkflowAction
  = | 'approve-publish'
    | 'draft-edit'
    | 'read-sensitive'
    | 'rollback'
    | 'submit-approval'

export interface StudioWorkflowStep {
  action: StudioWorkflowAction
  by: StudioAdminRole
  summary: string
}

export interface StudioWorkflowDefinition {
  observerFirst: boolean
  packageId: StudioPagePackageId
  steps: StudioWorkflowStep[]
}

export const STUDIO_LIFECYCLE_WORKFLOWS: StudioWorkflowDefinition[] = [
  {
    observerFirst: true,
    packageId: 'life-management',
    steps: [
      { action: 'draft-edit', by: 'platform-operator', summary: '运营编辑生命展示资料与草稿状态。' },
      { action: 'submit-approval', by: 'platform-operator', summary: '运营提交发布申请并等待管理员审核。' },
      { action: 'approve-publish', by: 'platform-admin', summary: '管理员审核并发布生命配置。' },
      { action: 'rollback', by: 'platform-admin', summary: '管理员在高风险场景下执行回滚。' },
    ],
  },
  {
    observerFirst: true,
    packageId: 'shared-memory-management',
    steps: [
      { action: 'draft-edit', by: 'platform-operator', summary: '运营维护共享记忆草稿。' },
      { action: 'submit-approval', by: 'platform-operator', summary: '运营提交共享记忆发布申请。' },
      { action: 'approve-publish', by: 'platform-admin', summary: '管理员批准共享记忆进入已发布状态。' },
      { action: 'rollback', by: 'platform-admin', summary: '管理员对错误发布执行回滚。' },
    ],
  },
  {
    observerFirst: true,
    packageId: 'proactive-strategy-management',
    steps: [
      { action: 'draft-edit', by: 'platform-operator', summary: '运营调整主动节奏与表现策略。' },
      { action: 'submit-approval', by: 'platform-operator', summary: '运营提交高影响策略变更。' },
      { action: 'approve-publish', by: 'platform-admin', summary: '管理员审核策略变更。' },
      { action: 'rollback', by: 'platform-admin', summary: '管理员在异常触达后回滚策略。' },
    ],
  },
  {
    observerFirst: false,
    packageId: 'config-gateway',
    steps: [
      { action: 'draft-edit', by: 'platform-admin', summary: '管理员维护模型、网关与高风险配置。' },
      { action: 'approve-publish', by: 'platform-admin', summary: '管理员直接完成配置发布。' },
      { action: 'rollback', by: 'platform-admin', summary: '管理员回滚有风险的配置版本。' },
    ],
  },
  {
    observerFirst: true,
    packageId: 'audit-sensitive-access',
    steps: [
      { action: 'read-sensitive', by: 'platform-admin', summary: '管理员带理由读取私有敏感数据。' },
      { action: 'rollback', by: 'platform-admin', summary: '管理员根据审计结果回滚错误发布。' },
    ],
  },
]

export const STUDIO_ROLLOUT_ORDER: StudioPagePackageId[] = [
  'life-management',
  'shared-memory-management',
  'proactive-strategy-management',
  'config-gateway',
  'audit-sensitive-access',
]

export function getStudioWorkflow(packageId: StudioPagePackageId): StudioWorkflowDefinition {
  const result = STUDIO_LIFECYCLE_WORKFLOWS.find(item => item.packageId === packageId)
  if (!result)
    throw new Error(`Unknown studio workflow: ${packageId}`)

  return result
}
