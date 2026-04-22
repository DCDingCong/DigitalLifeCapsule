import { describe, expect, it } from 'vitest'

import {
  findMiniappLifeLabel,
  formatMiniappSavedAt,
  getMiniappChatOpeningLine,
  getMiniappBoundaryStateLabel,
  getMiniappHealthStatusLabel,
  getMiniappLifeActionLabel,
  getMiniappNotificationPermissionLabel,
  getMiniappRelationStateLabel,
  getMiniappRecoveryHint,
} from './display'
import {
  C9_ROLLOUT_ORDER,
  CHANNEL_SESSION_RECOVERY_POLICY,
  createMiniappLaunchPackage,
  MINIAPP_CAPABILITIES,
  MINIAPP_PAGES,
  PROACTIVE_REENTRY_POLICY,
  resolveProactiveReentryTarget,
  WEB_AUXILIARY_SCOPE,
} from './index'

describe('life-miniapp launch package', () => {
  it('keeps rollout order as miniapp first, web second, desktop deferred', () => {
    expect(C9_ROLLOUT_ORDER).toEqual([
      'wechat-miniapp',
      'web',
      'desktop',
    ])
  })

  it('defines the full miniapp first-launch page set and capabilities', () => {
    const launchPackage = createMiniappLaunchPackage()

    expect(launchPackage.platform).toBe('wechat-miniapp')
    expect(launchPackage.wechatPages.map(page => page.id)).toEqual(MINIAPP_PAGES.map(page => page.id))
    expect(launchPackage.miniappCapabilities).toEqual(MINIAPP_CAPABILITIES)
    expect(launchPackage.requiredServiceModules).toEqual([
      'identity',
      'session',
      'relation',
      'memory',
    ])
  })

  it('keeps web as auxiliary access scope rather than primary launch path', () => {
    expect(WEB_AUXILIARY_SCOPE).toEqual([
      '生命列表与生命主页对齐访问',
      '最近互动与主动消息回流对齐访问',
      '基础会话继续',
      '账号与通知设置对齐',
      '后台运营入口',
    ])
  })
})

describe('life-miniapp display labels', () => {
  it('renders relation, boundary and health values as Chinese-friendly labels', () => {
    expect(getMiniappRelationStateLabel('steady-support')).toBe('稳定陪伴')
    expect(getMiniappBoundaryStateLabel('warm')).toBe('温和开放')
    expect(getMiniappHealthStatusLabel('ok')).toBe('服务正常')
  })

  it('formats stored session display with life label and local time', () => {
    expect(findMiniappLifeLabel('life-aurora', [])).toBe('极光 Aurora')
    expect(formatMiniappSavedAt('2026-04-21T12:34:56.000Z')).toMatch(/\d{2}\/\d{2}/)
  })

  it('keeps user-facing action, notification and recovery copy aligned with the formal miniapp pages', () => {
    expect(getMiniappLifeActionLabel({
      hasStoredSession: true,
      isAvailable: true,
    })).toBe('继续聊天')
    expect(getMiniappNotificationPermissionLabel('granted')).toBe('已允许')
    expect(getMiniappRecoveryHint({
      hasSession: true,
      reentry: true,
    })).toBe('我们已经帮你回到最近一次聊天现场。')
  })

  it('uses gentle opening lines instead of raw technical copy in chat', () => {
    expect(getMiniappChatOpeningLine({
      hasSession: true,
      lifeLabel: '极光 Aurora',
      memories: {
        privateMemories: [{
          content: 'demo',
          createdAt: '2026-04-21T00:00:00.000Z',
          keywords: [],
          lifeId: 'life-aurora',
          memoryId: 'pm-demo',
          relationId: 'life-aurora:user-demo',
          retention: 'long-term',
          status: 'active',
          summary: '用户偏好夜间慢聊。',
          updatedAt: '2026-04-21T00:00:00.000Z',
          userId: 'user-demo',
        }],
        sharedMemories: [],
      },
      relation: null,
    })).toContain('用户偏好夜间慢聊。')
  })
})

describe('life-miniapp multi-end recovery policies', () => {
  it('uses unified keys for cross-end session recovery', () => {
    expect(CHANNEL_SESSION_RECOVERY_POLICY.contextKeys).toEqual([
      'lifeId',
      'userId',
      'sessionId',
      'channel',
    ])
    expect(CHANNEL_SESSION_RECOVERY_POLICY.fallbackOrder).toEqual([
      'chat',
      'life-home',
      'recent-interactions',
    ])
  })

  it('keeps proactive reentry constrained to miniapp and web in first launch', () => {
    expect(PROACTIVE_REENTRY_POLICY.channels).toEqual([
      'wechat-miniapp',
      'web',
    ])
    expect(PROACTIVE_REENTRY_POLICY.notificationConstraints).toHaveLength(4)
  })

  it('routes proactive reentry to chat when full context is restorable', () => {
    expect(resolveProactiveReentryTarget({
      hasLifeContext: true,
      hasSessionContext: true,
      lifeAvailable: true,
    })).toBe('chat')
  })

  it('routes proactive reentry to life-home when only life context remains', () => {
    expect(resolveProactiveReentryTarget({
      hasLifeContext: true,
      hasSessionContext: false,
      lifeAvailable: true,
    })).toBe('life-home')
  })

  it('routes proactive reentry to recent interactions when life is unavailable', () => {
    expect(resolveProactiveReentryTarget({
      hasLifeContext: false,
      hasSessionContext: false,
      lifeAvailable: false,
    })).toBe('recent-interactions')
  })
})
