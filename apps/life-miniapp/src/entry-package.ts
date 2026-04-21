export type LaunchPlatform = 'desktop' | 'web' | 'wechat-miniapp'
export type MiniappServiceModule = 'identity' | 'memory' | 'relation' | 'session'

export type MiniappPageId
  = | 'account-settings'
    | 'chat'
    | 'life-directory'
    | 'life-home'
    | 'login'
    | 'recent-interactions'

export type MiniappCapability
  = | 'chat'
    | 'life-directory'
    | 'life-home'
    | 'login'
    | 'notification-settings'
    | 'proactive-reentry'
    | 'recent-interactions'

export interface MiniappPageDefinition {
  id: MiniappPageId
  path: string
  summary: string
}

export interface MiniappLaunchPackage {
  desktopScope: readonly string[]
  miniappCapabilities: readonly MiniappCapability[]
  platform: 'wechat-miniapp'
  requiredServiceModules: readonly MiniappServiceModule[]
  rolloutOrder: readonly LaunchPlatform[]
  webAuxiliaryScope: readonly string[]
  wechatPages: readonly MiniappPageDefinition[]
}

export const C9_ROLLOUT_ORDER: readonly LaunchPlatform[] = [
  'wechat-miniapp',
  'web',
  'desktop',
]

export const MINIAPP_PAGES: readonly MiniappPageDefinition[] = [
  { id: 'login', path: '/pages/login/index', summary: '统一账号登录入口' },
  { id: 'life-directory', path: '/pages/life-directory/index', summary: '生命列表与选择入口' },
  { id: 'recent-interactions', path: '/pages/recent-interactions/index', summary: '最近关系继续与主动消息回流入口' },
  { id: 'life-home', path: '/pages/life-home/index', summary: '生命主页与关系延续提示' },
  { id: 'chat', path: '/pages/chat/index', summary: '会话主界面' },
  { id: 'account-settings', path: '/pages/account-settings/index', summary: '基础通知与账号设置' },
]

export const MINIAPP_CAPABILITIES: readonly MiniappCapability[] = [
  'login',
  'life-directory',
  'recent-interactions',
  'life-home',
  'chat',
  'proactive-reentry',
  'notification-settings',
]

export const MINIAPP_REQUIRED_SERVICE_MODULES: readonly MiniappServiceModule[] = [
  'identity',
  'session',
  'relation',
  'memory',
]

export const WEB_AUXILIARY_SCOPE: readonly string[] = [
  '生命列表与生命主页对齐访问',
  '最近互动与主动消息回流对齐访问',
  '基础会话继续',
  '账号与通知设置对齐',
  '后台运营入口',
]

export const DESKTOP_DEFERRED_SCOPE: readonly string[] = [
  '长会话增强',
  '语音与表现层增强',
  '沉浸式运行体验',
]

export function createMiniappLaunchPackage(): MiniappLaunchPackage {
  return {
    desktopScope: DESKTOP_DEFERRED_SCOPE,
    miniappCapabilities: MINIAPP_CAPABILITIES,
    platform: 'wechat-miniapp',
    requiredServiceModules: MINIAPP_REQUIRED_SERVICE_MODULES,
    rolloutOrder: C9_ROLLOUT_ORDER,
    webAuxiliaryScope: WEB_AUXILIARY_SCOPE,
    wechatPages: MINIAPP_PAGES,
  }
}
