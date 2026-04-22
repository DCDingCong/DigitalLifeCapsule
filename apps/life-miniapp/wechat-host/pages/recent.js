const api = require('../utils/api')
const display = require('../utils/display')
const runtime = require('../utils/runtime')

async function ensureLivesLoaded() {
  const globalData = getApp().globalData
  if (runtime.getLives().length > 0)
    return runtime.getLives()
  const lives = await api.listLives(globalData.userId)
  return runtime.setLives(lives)
}

Page({
  data: {
    continuationItems: [],
    errorMessage: '',
    isLoading: false,
    notificationPermissionLabel: display.getNotificationPermissionLabel('unknown'),
    notificationSummary: display.getNotificationSummary({
      permission: 'unknown',
      proactiveNotificationsEnabled: false,
    }),
    spotlightItem: null,
  },
  onShow() {
    if (!runtime.ensureLoggedIn())
      return
    runtime.syncCustomTabBar(this, 1)
    this.loadRecentSessions()
  },
  async loadRecentSessions() {
    this.setData({
      continuationItems: [],
      errorMessage: '',
      isLoading: true,
      spotlightItem: null,
    })

    try {
      const globalData = getApp().globalData
      await ensureLivesLoaded()

      const preferences = runtime.getPreferences()
      const sessions = runtime.listStoredSessions(globalData.userId)

      const recentItems = await Promise.all(sessions.map(async (session, index) => {
        try {
          const context = runtime.buildRequestContext(session.lifeId, session.sessionId)
          const [relationResult, memoryResult] = await Promise.all([
            api.readRelation({ context }),
            api.readContextMemories({ context, limit: 3 }),
          ])

          return {
            auraClass: display.getLifeAuraClass(session.lifeId),
            energyLabel: index === 0 ? '最近信号' : '继续连接',
            lifeId: session.lifeId,
            lifeInitial: display.getLifeInitial(session.lifeId),
            lifeLabel: display.findLifeLabel(session.lifeId, runtime.getLives()),
            savedAtLabel: display.formatSavedAt(session.savedAt),
            sessionId: session.sessionId,
            summary: display.getContinuationHint({
              lifeSummary: (runtime.getCurrentLife(session.lifeId) || {}).summary,
              memories: memoryResult,
              relation: relationResult.relation,
            }),
            tagline: display.getLifeTagline({
              lifeId: session.lifeId,
              summary: (runtime.getCurrentLife(session.lifeId) || {}).summary,
            }),
          }
        }
        catch {
          return {
            auraClass: display.getLifeAuraClass(session.lifeId),
            energyLabel: index === 0 ? '最近信号' : '继续连接',
            lifeId: session.lifeId,
            lifeInitial: display.getLifeInitial(session.lifeId),
            lifeLabel: display.findLifeLabel(session.lifeId, runtime.getLives()),
            savedAtLabel: display.formatSavedAt(session.savedAt),
            sessionId: session.sessionId,
            summary: '这段关系可以继续回到生命主页，再慢慢接上。',
            tagline: display.getLifeTagline({
              lifeId: session.lifeId,
              summary: (runtime.getCurrentLife(session.lifeId) || {}).summary,
            }),
          }
        }
      }))

      const spotlightItem = recentItems.length > 0 ? recentItems[0] : null
      const continuationItems = recentItems.length > 1 ? recentItems.slice(1) : []

      this.setData({
        continuationItems,
        notificationPermissionLabel: display.getNotificationPermissionLabel(preferences.notificationPermission),
        notificationSummary: display.getNotificationSummary({
          permission: preferences.notificationPermission,
          proactiveNotificationsEnabled: preferences.proactiveNotificationsEnabled,
        }),
        spotlightItem,
      })
    }
    catch (error) {
      this.setData({
        errorMessage: (error && error.message) || '最近互动加载失败。',
      })
    }
    finally {
      this.setData({
        isLoading: false,
      })
    }
  },
  openAccount() {
    wx.switchTab({
      url: '/pages/account',
    })
  },
  openLifeDirectory() {
    wx.switchTab({
      url: '/pages/lives',
    })
  },
  openLifeHome(event) {
    const { lifeId } = event.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/life?lifeId=${encodeURIComponent(lifeId)}&from=recent&reentry=true`,
    })
  },
  openRecentChat(event) {
    const { lifeId } = event.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/chat?lifeId=${encodeURIComponent(lifeId)}&from=recent&reentry=true`,
    })
  },
})
