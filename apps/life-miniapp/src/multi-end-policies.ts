export type ProactiveReentryResult = 'chat' | 'life-home' | 'recent-interactions'

export interface ChannelSessionRecoveryPolicy {
  contextKeys: readonly string[]
  fallbackOrder: readonly ProactiveReentryResult[]
  rule: string
}

export interface ProactiveReentryPolicy {
  channels: readonly ('web' | 'wechat-miniapp')[]
  notificationConstraints: readonly string[]
  recoveryPriority: readonly ProactiveReentryResult[]
}

export const CHANNEL_SESSION_RECOVERY_POLICY: ChannelSessionRecoveryPolicy = {
  contextKeys: ['lifeId', 'userId', 'sessionId', 'channel'],
  fallbackOrder: ['chat', 'life-home', 'recent-interactions'],
  rule: '优先恢复完整关系上下文；若 session 不完整，则保留 lifeId + userId 进入生命主页；若生命不可继续，则回到最近互动页。',
}

export const PROACTIVE_REENTRY_POLICY: ProactiveReentryPolicy = {
  channels: ['wechat-miniapp', 'web'],
  notificationConstraints: [
    '通知只携带生命标识、回流入口和必要摘要，不携带私有敏感全文。',
    '点击通知后优先恢复 `lifeId + userId + sessionId + channel`。',
    '若 session 不可恢复，必须退回生命主页或最近互动，而不是新建错误关系。',
    'Desktop 暂不承担首发主动通知主通道。',
  ],
  recoveryPriority: ['chat', 'life-home', 'recent-interactions'],
}

export function resolveProactiveReentryTarget(input: {
  hasLifeContext: boolean
  hasSessionContext: boolean
  lifeAvailable: boolean
}): ProactiveReentryResult {
  if (input.hasSessionContext && input.lifeAvailable)
    return 'chat'

  if (input.hasLifeContext && input.lifeAvailable)
    return 'life-home'

  return 'recent-interactions'
}
