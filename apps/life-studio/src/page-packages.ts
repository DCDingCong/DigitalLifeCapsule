export type StudioPagePackageId
  = | 'dashboard'
    | 'life-management'
    | 'config-center'
    | 'shared-memory'
    | 'relations'
    | 'sessions'
    | 'publish-center'
    | 'audit-center'

export type StudioPageId
  = | 'dashboard-home'
    | 'life-list'
    | 'life-detail'
    | 'life-create'
    | 'life-availability'
    | 'life-voice-assets'
    | 'shared-memory-list'
    | 'shared-memory-detail'
    | 'relation-list'
    | 'relation-detail'
    | 'session-list'
    | 'config-center-home'
    | 'capability-config'
    | 'provider-secret-list'
    | 'model-route-list'
    | 'voice-profile-list'
    | 'governance-profile-list'
    | 'preview'
    | 'publish-center-home'
    | 'release-record-list'
    | 'rollback-record-list'
    | 'rollback-execute'
    | 'audit-log-list'

export interface StudioPageDefinition {
  id: StudioPageId
  path: string
  summary: string
}

export interface StudioPagePackageDefinition {
  id: StudioPagePackageId
  pages: StudioPageDefinition[]
  summary: string
}

export const STUDIO_PAGE_PACKAGES: StudioPagePackageDefinition[] = [
  {
    id: 'dashboard',
    pages: [
      { id: 'dashboard-home', path: '/dashboard', summary: '查看后台总览、待办事项与最近动态。' },
    ],
    summary: '后台管理员控制台首页。',
  },
  {
    id: 'life-management',
    pages: [
      { id: 'life-list', path: '/lives', summary: '查看全部生命对象和当前状态。' },
      { id: 'life-create', path: '/lives/new', summary: '创建新的虚拟生命草稿。' },
      { id: 'life-detail', path: '/lives/:lifeRef', summary: '编辑生命资料、共享记忆草稿与生命级配置。' },
      { id: 'life-availability', path: '/lives/:lifeRef/availability', summary: '管理生命上下线与对外可用状态。' },
      { id: 'life-voice-assets', path: '/lives/:lifeRef/voice-assets', summary: '查看生命级语音资产包、关联语音包与样本清单。' },
    ],
    summary: '管理生命对象、草稿与上线状态。',
  },
  {
    id: 'config-center',
    pages: [
      { id: 'config-center-home', path: '/config-center', summary: '查看配置中台总览与正式发布状态。' },
      { id: 'capability-config', path: '/config-center/capability-config', summary: '维护生命级能力配置草稿与正式发布。' },
      { id: 'provider-secret-list', path: '/config-center/provider-secrets', summary: '维护 Provider 与密钥档案。' },
      { id: 'model-route-list', path: '/config-center/model-routes', summary: '维护网关与模型路由档案。' },
      { id: 'voice-profile-list', path: '/config-center/voice-profiles', summary: '维护语音与表达档案。' },
      { id: 'governance-profile-list', path: '/config-center/governance', summary: '维护治理与主动策略模板。' },
    ],
    summary: '统一管理平台级配置档案。',
  },
  {
    id: 'shared-memory',
    pages: [
      { id: 'shared-memory-list', path: '/shared-memories', summary: '查看生命级共享记忆列表。' },
      { id: 'shared-memory-detail', path: '/shared-memories/:memoryId', summary: '查看共享记忆详情与发布状态。' },
    ],
    summary: '管理生命本体共享记忆。',
  },
  {
    id: 'relations',
    pages: [
      { id: 'relation-list', path: '/relations', summary: '查看用户关系列表与敏感风险提示。' },
      { id: 'relation-detail', path: '/relations/:relationId', summary: '查看关系详情、私有记忆与敏感复核。' },
    ],
    summary: '管理用户关系与私有记忆复核。',
  },
  {
    id: 'sessions',
    pages: [
      { id: 'session-list', path: '/sessions', summary: '查看会话、主动消息与运行观察。' },
      { id: 'preview', path: '/preview/:lifeRef', summary: '执行真实链路预览并查看输出。' },
    ],
    summary: '查看会话、主动消息与真实预览。',
  },
  {
    id: 'publish-center',
    pages: [
      { id: 'publish-center-home', path: '/publish-center', summary: '生成待发布包并执行发布。' },
      { id: 'release-record-list', path: '/release-records/:lifeRef', summary: '查看生命发布记录与差异。' },
      { id: 'rollback-record-list', path: '/rollback-records/:lifeRef', summary: '查看生命回滚记录与结果。' },
      { id: 'rollback-execute', path: '/rollback-execute/:lifeRef/:releaseId', summary: '执行生命整包回滚。' },
    ],
    summary: '完成发布、记录与回滚闭环。',
  },
  {
    id: 'audit-center',
    pages: [
      { id: 'audit-log-list', path: '/audit-center', summary: '查看后台审计留痕与敏感操作。' },
    ],
    summary: '查看审计与敏感操作留痕。',
  },
]

export function getStudioPagePackage(id: StudioPagePackageId): StudioPagePackageDefinition {
  const result = STUDIO_PAGE_PACKAGES.find(item => item.id === id)
  if (!result)
    throw new Error(`Unknown studio page package: ${id}`)

  return result
}
