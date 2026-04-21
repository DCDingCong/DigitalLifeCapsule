export type StudioPagePackageId
  = | 'audit-sensitive-access'
    | 'config-gateway'
    | 'life-management'
    | 'proactive-strategy-management'
    | 'shared-memory-management'

export type StudioPageId
  = | 'audit-log-list'
    | 'gateway-config-detail'
    | 'gateway-config-list'
    | 'life-detail'
    | 'life-list'
    | 'life-publish-history'
    | 'private-relation-review'
    | 'private-memory-review'
    | 'proactive-strategy-detail'
    | 'proactive-strategy-list'
    | 'shared-memory-detail'
    | 'shared-memory-list'

export interface StudioPageDefinition {
  id: StudioPageId
  path: string
  summary: string
}

export interface StudioPagePackageDefinition {
  id: StudioPagePackageId
  observerFirst: boolean
  pages: StudioPageDefinition[]
  summary: string
}

export const STUDIO_PAGE_PACKAGES: StudioPagePackageDefinition[] = [
  {
    id: 'life-management',
    observerFirst: true,
    pages: [
      { id: 'life-list', path: '/lives', summary: '生命列表与状态概览' },
      { id: 'life-detail', path: '/lives/:lifeId', summary: '生命详情与基础展示资料' },
      { id: 'life-publish-history', path: '/lives/:lifeId/releases', summary: '生命发布、审批与回滚历史' },
    ],
    summary: '管理生命展示信息、状态和发布历史',
  },
  {
    id: 'shared-memory-management',
    observerFirst: true,
    pages: [
      { id: 'shared-memory-list', path: '/shared-memory', summary: '共享记忆列表与版本状态' },
      { id: 'shared-memory-detail', path: '/shared-memory/:memoryId', summary: '共享记忆详情与发布记录' },
    ],
    summary: '维护生命本体共享记忆与稳定背景设定',
  },
  {
    id: 'proactive-strategy-management',
    observerFirst: true,
    pages: [
      { id: 'proactive-strategy-list', path: '/proactive-strategies', summary: '主动策略列表与当前运行摘要' },
      { id: 'proactive-strategy-detail', path: '/proactive-strategies/:strategyId', summary: '主动策略详情与节奏配置' },
    ],
    summary: '维护主动消息、节奏与表现策略',
  },
  {
    id: 'config-gateway',
    observerFirst: false,
    pages: [
      { id: 'gateway-config-list', path: '/configs', summary: '模型与网关配置列表' },
      { id: 'gateway-config-detail', path: '/configs/:configId', summary: '模型、网关与治理配置详情' },
    ],
    summary: '维护模型、网关与高风险公共配置',
  },
  {
    id: 'audit-sensitive-access',
    observerFirst: true,
    pages: [
      { id: 'audit-log-list', path: '/audit-logs', summary: '审计记录总览与检索' },
      { id: 'private-memory-review', path: '/audit-logs/private-memory/:targetId', summary: '私有记忆敏感访问复核' },
      { id: 'private-relation-review', path: '/audit-logs/private-relation/:targetId', summary: '私有关系敏感访问复核' },
    ],
    summary: '记录并复核敏感访问、审批和回滚行为',
  },
]

export function getStudioPagePackage(id: StudioPagePackageId): StudioPagePackageDefinition {
  const result = STUDIO_PAGE_PACKAGES.find(item => item.id === id)
  if (!result)
    throw new Error(`Unknown studio page package: ${id}`)

  return result
}
