import type { StudioPagePackageId } from './page-packages'
import type { StudioAdminRole } from './permissions'

export type StudioWorkflowAction
  = | 'login'
    | 'draft-edit'
    | 'preview'
    | 'generate-release-bundle'
    | 'publish'
    | 'observe'
    | 'read-sensitive'
    | 'rollback'

export interface StudioWorkflowStep {
  action: StudioWorkflowAction
  by: StudioAdminRole
  summary: string
}

export interface StudioWorkflowDefinition {
  packageId: StudioPagePackageId
  steps: StudioWorkflowStep[]
}

export const STUDIO_LIFECYCLE_WORKFLOWS: StudioWorkflowDefinition[] = [
  {
    packageId: 'dashboard',
    steps: [
      { action: 'login', by: 'platform-admin', summary: '后台管理员通过正式账号登录后台。' },
      { action: 'observe', by: 'platform-admin', summary: '在控制台首页查看待办、审计和最近动态。' },
    ],
  },
  {
    packageId: 'life-management',
    steps: [
      { action: 'draft-edit', by: 'platform-admin', summary: '创建生命、编辑生命资料、共享记忆与生命级配置。' },
      { action: 'preview', by: 'platform-admin', summary: '进入真实预览，确认生命主页、会话和主动消息表现。' },
      { action: 'generate-release-bundle', by: 'platform-admin', summary: '生成待发布包并查看差异。' },
      { action: 'publish', by: 'platform-admin', summary: '执行生命整包发布。' },
      { action: 'rollback', by: 'platform-admin', summary: '必要时按生命整包执行回滚。' },
    ],
  },
  {
    packageId: 'config-center',
    steps: [
      { action: 'draft-edit', by: 'platform-admin', summary: '创建和维护 Provider、网关、语音和治理档案草稿。' },
      { action: 'publish', by: 'platform-admin', summary: '将平台级配置档案发布为可引用版本。' },
      { action: 'observe', by: 'platform-admin', summary: '观察生命引用情况和配置发布状态。' },
    ],
  },
  {
    packageId: 'shared-memory',
    steps: [
      { action: 'draft-edit', by: 'platform-admin', summary: '查看和完善生命本体共享记忆。' },
      { action: 'publish', by: 'platform-admin', summary: '将共享记忆纳入生命发布整包。' },
    ],
  },
  {
    packageId: 'relations',
    steps: [
      { action: 'observe', by: 'platform-admin', summary: '查看用户关系与风险状态。' },
      { action: 'read-sensitive', by: 'platform-admin', summary: '按理由发起敏感读取并留下完整审计。' },
    ],
  },
  {
    packageId: 'sessions',
    steps: [
      { action: 'observe', by: 'platform-admin', summary: '查看会话、主动消息与运行摘要。' },
      { action: 'preview', by: 'platform-admin', summary: '执行真实链路预览，确认会话和主动消息输出。' },
    ],
  },
  {
    packageId: 'publish-center',
    steps: [
      { action: 'generate-release-bundle', by: 'platform-admin', summary: '生成待发布包与差异。' },
      { action: 'publish', by: 'platform-admin', summary: '执行发布并写入发布记录。' },
      { action: 'rollback', by: 'platform-admin', summary: '从发布记录中执行生命整包回滚。' },
    ],
  },
  {
    packageId: 'audit-center',
    steps: [
      { action: 'observe', by: 'platform-admin', summary: '查看审计中心留痕和敏感操作。' },
      { action: 'read-sensitive', by: 'platform-admin', summary: '在必要时结合审计记录复核高风险操作。' },
    ],
  },
]

export const STUDIO_ROLLOUT_ORDER: StudioPagePackageId[] = [
  'dashboard',
  'life-management',
  'config-center',
  'shared-memory',
  'relations',
  'sessions',
  'publish-center',
  'audit-center',
]

export function getStudioWorkflow(packageId: StudioPagePackageId): StudioWorkflowDefinition {
  const result = STUDIO_LIFECYCLE_WORKFLOWS.find(item => item.packageId === packageId)
  if (!result)
    throw new Error(`Unknown studio workflow: ${packageId}`)

  return result
}
