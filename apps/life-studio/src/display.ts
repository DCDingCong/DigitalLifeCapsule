import type { StudioPagePackageId } from './page-packages'
import type { StudioAdminRole, StudioFieldCategory, StudioFieldResource } from './permissions'

const LIFE_NAME_MAP: Record<string, string> = {
  'life-aurora': '极光 Aurora',
  'life-mori': '森语 Mori',
  'life-solace': '澄怀 Solace',
}

const ROLE_LABELS: Record<StudioAdminRole, string> = {
  'platform-admin': '后台管理员',
}

const PACKAGE_LABELS: Record<StudioPagePackageId, string> = {
  'audit-center': '审计中心',
  'config-center': '配置中台',
  'dashboard': '控制台',
  'life-management': '生命管理',
  'publish-center': '发布中心',
  'relations': '用户关系',
  'sessions': '会话与主动消息',
  'shared-memory': '共享记忆',
}

const FIELD_CATEGORY_LABELS: Record<StudioFieldCategory, string> = {
  'life-config': '生命级配置',
  'platform-config': '平台配置',
  'platform-secret': '平台密钥',
  'private-sensitive': '私有敏感数据',
}

const FIELD_RESOURCE_LABELS: Record<StudioFieldResource, string> = {
  'audit-log': '审计记录',
  'life-profile': '生命对象',
  'platform-config': '平台配置档案',
  'private-memory': '私有记忆',
  'private-relation': '私有关系',
  'provider-secret': 'Provider 密钥档案',
  'release-record': '发布记录',
  'rollback-record': '回滚记录',
  'shared-memory': '共享记忆',
}

const FIELD_LABELS: Record<string, string> = {
  config: '配置内容',
  diffJson: '差异内容',
  gatewayRouteProfileId: '网关与模型路由',
  governanceProfileId: '治理与主动策略模板',
  maskedConfig: '已托管密钥摘要',
  privateMemoryContent: '私有记忆内容',
  privateRelationBoundaryState: '私有关系边界',
  reason: '操作原因',
  sharedMemoryContent: '共享记忆内容',
  voiceExpressionProfileId: '语音与表达档案',
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'approve': '审批',
  'archive': '归档',
  'create': '创建',
  'login': '登录后台',
  'logout': '退出后台',
  'preview': '执行预览',
  'publish': '发布',
  'read-sensitive': '敏感读取',
  'rollback': '执行回滚',
  'toggle-availability': '切换上下线',
  'update': '更新',
}

const TARGET_TYPE_LABELS: Record<string, string> = {
  AdminAccount: '后台账号',
  AdminLifeWorkspace: '生命工作区',
  LifeCapabilityConfig: '生命能力配置',
  LifeReleaseBundle: '生命待发布包',
  LifeReleaseRecord: '生命发布记录',
  LifeRollbackRecord: '生命回滚记录',
  LifeUserRelation: '用户关系',
  PlatformConfigProfile: '平台配置档案',
  PreviewScenario: '预览场景',
  ProviderSecretProfile: 'Provider 密钥档案',
  SharedLifeMemory: '共享记忆',
}

const RELATION_STATE_LABELS: Record<string, string> = {
  'steady-support': '稳定陪伴',
}

const BOUNDARY_STATE_LABELS: Record<string, string> = {
  warm: '温和开放',
}

const STATUS_LABELS: Record<string, string> = {
  active: '生效中',
  archived: '已归档',
  draft: '草稿',
  failed: '失败',
  published: '已发布',
  revoked: '已撤销',
  success: '成功',
  suspended: '已停用',
}

const PROVIDER_TYPE_LABELS: Record<string, string> = {
  'gateway-provider': '网关服务',
  'model-provider': '模型服务',
  'voice-provider': '语音服务',
}

const PLATFORM_KIND_LABELS: Record<string, string> = {
  'gateway-route': '网关与模型路由',
  'governance-template': '治理与主动策略模板',
  'voice-expression': '语音与表达档案',
}

const PREVIEW_SCENARIO_LABELS: Record<string, string> = {
  'life-card': '生命主页预览',
  'proactive-message': '主动消息预览',
  'session-turn': '会话回复预览',
}
const PERSONA_MODE_LABELS: Record<string, string> = {
  engaging: '交流中',
  observing: '观察中',
  reflecting: '自省中',
  supporting: '支持中',
}
const PERSONA_STABILITY_LABELS: Record<string, string> = {
  steady: '稳定',
  strained: '紧绷',
  warming: '升温',
}
const GOVERNANCE_RISK_LABELS: Record<string, string> = {
  high: '高风险',
  low: '低风险',
  medium: '中风险',
}
const GOVERNANCE_BUFFER_LABELS: Record<string, string> = {
  boundary: '边界保护',
  cooldown: '冷却窗口',
  none: '常规运行',
  repair: '修复窗口',
}
const GOVERNANCE_INTIMACY_CAP_LABELS: Record<string, string> = {
  hold: '保持不推进',
  normal: '正常推进',
  slow: '缓慢推进',
}
const GOVERNANCE_REFUSAL_MODE_LABELS: Record<string, string> = {
  firm: '坚定拒绝',
  none: '无额外拒绝',
  soft: '温和拒绝',
}
const INTERPRETATION_UNCERTAINTY_LABELS: Record<string, string> = {
  high: '高不确定',
  low: '低不确定',
  medium: '中等不确定',
}
const VOICE_PACK_SOURCE_LABELS: Record<string, string> = {
  builtin: '内置语音包',
  'provider-reference': 'Provider 引用',
  'user-imported': '用户导入',
}

export function getStudioRoleLabel(role: StudioAdminRole) {
  return ROLE_LABELS[role]
}

export function getStudioLifeLabel(input: { displayName?: null | string, lifeId: string }) {
  return LIFE_NAME_MAP[input.lifeId] ?? input.displayName ?? input.lifeId
}

export function getStudioPackageLabel(packageId: StudioPagePackageId) {
  return PACKAGE_LABELS[packageId] ?? packageId
}

export function getStudioFieldCategoryLabel(category: StudioFieldCategory) {
  return FIELD_CATEGORY_LABELS[category] ?? category
}

export function getStudioFieldResourceLabel(resource: StudioFieldResource) {
  return FIELD_RESOURCE_LABELS[resource] ?? resource
}

export function getStudioFieldLabel(fieldId: string) {
  return FIELD_LABELS[fieldId] ?? fieldId
}

export function getStudioAuditActionLabel(action: string) {
  return AUDIT_ACTION_LABELS[action] ?? action
}

export function getStudioTargetTypeLabel(targetType: string) {
  return TARGET_TYPE_LABELS[targetType] ?? targetType
}

export function getStudioRelationStateLabel(value?: null | string) {
  if (!value)
    return '未建立'

  return RELATION_STATE_LABELS[value] ?? value
}

export function getStudioBoundaryStateLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return BOUNDARY_STATE_LABELS[value] ?? value
}

export function getStudioStatusLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return STATUS_LABELS[value] ?? value
}

export function getStudioProviderTypeLabel(value: string) {
  return PROVIDER_TYPE_LABELS[value] ?? value
}

export function getStudioPlatformKindLabel(value: string) {
  return PLATFORM_KIND_LABELS[value] ?? value
}

export function getStudioPreviewScenarioLabel(value: string) {
  return PREVIEW_SCENARIO_LABELS[value] ?? value
}

export function getStudioPersonaStateLabel(input: { mode: string, stability: string }) {
  const mode = PERSONA_MODE_LABELS[input.mode] ?? input.mode
  const stability = PERSONA_STABILITY_LABELS[input.stability] ?? input.stability
  return `${mode} / ${stability}`
}

export function getStudioGovernanceRiskLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return GOVERNANCE_RISK_LABELS[value] ?? value
}

export function getStudioGovernanceBufferLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return GOVERNANCE_BUFFER_LABELS[value] ?? value
}

export function getStudioGovernanceIntimacyCapLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return GOVERNANCE_INTIMACY_CAP_LABELS[value] ?? value
}

export function getStudioGovernanceRefusalModeLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return GOVERNANCE_REFUSAL_MODE_LABELS[value] ?? value
}

export function getStudioInterpretationUncertaintyLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return INTERPRETATION_UNCERTAINTY_LABELS[value] ?? value
}

export function getStudioVoicePackSourceLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return VOICE_PACK_SOURCE_LABELS[value] ?? value
}

export function getStudioVoiceAssetPackageSourceLabel(value?: null | string) {
  if (!value)
    return '未标注'

  return {
    'imported-package': '导入资产包',
    'local-package': '本地资产包',
    'sample-import': '样本导入',
  }[value] ?? value
}
