const api = require('../utils/api')
const display = require('../utils/display')
const runtime = require('../utils/runtime')

function buildLifeCards() {
  const globalData = getApp().globalData
  const recentSessions = runtime.listStoredSessions(globalData.userId)
  const recentSessionMap = {}
  recentSessions.forEach((session) => {
    recentSessionMap[session.lifeId] = session
  })

  return runtime.getLives().map((life) => {
    const hasStoredSession = Boolean(recentSessionMap[life.lifeId])
    return {
      actionHint: hasStoredSession
        ? '沿着上次停下来的情绪继续。'
        : '先看看这位生命的语境，再决定怎么开口。',
      auraClass: display.getLifeAuraClass(life.lifeId),
      hasStoredSession,
      isAvailable: life.isAvailable,
      lifeId: life.lifeId,
      lifeInitial: display.getLifeInitial(life.lifeId),
      lifeLabel: display.getLifeLabel({
        displayName: life.displayName,
        lifeId: life.lifeId,
      }),
      presenceLabel: display.getLifePresenceLabel({
        hasStoredSession,
        isAvailable: life.isAvailable,
      }),
      presenceTone: display.getLifePresenceTone({
        hasStoredSession,
        isAvailable: life.isAvailable,
      }),
      primaryLabel: display.getLifeActionLabel({
        hasStoredSession,
        isAvailable: life.isAvailable,
      }),
      summary: life.summary,
      tagline: display.getLifeTagline({
        lifeId: life.lifeId,
        summary: life.summary,
      }),
    }
  })
}

Page({
  data: {
    displayName: '',
    errorMessage: '',
    isLoading: false,
    lifeCards: [],
  },
  onShow() {
    if (!runtime.ensureLoggedIn())
      return
    runtime.syncCustomTabBar(this, 0)
    this.loadLives()
  },
  async loadLives() {
    const globalData = getApp().globalData
    this.setData({
      displayName: globalData.displayName || globalData.userId,
      errorMessage: '',
      isLoading: true,
    })

    try {
      const lives = await api.listLives(globalData.userId)
      runtime.setLives(lives)
      this.setData({
        lifeCards: buildLifeCards(),
      })
    }
    catch (error) {
      this.setData({
        errorMessage: (error && error.message) || '生命目录加载失败。',
        lifeCards: buildLifeCards(),
      })
    }
    finally {
      this.setData({
        isLoading: false,
      })
    }
  },
  openLifeHome(event) {
    const { lifeId } = event.currentTarget.dataset
    getApp().globalData.currentLifeId = lifeId
    wx.navigateTo({
      url: `/pages/life?lifeId=${encodeURIComponent(lifeId)}&from=lives`,
    })
  },
  openPrimaryAction(event) {
    const { available, lifeId } = event.currentTarget.dataset
    const isAvailable = available === true || available === 'true'
    if (!isAvailable)
      return

    const globalData = getApp().globalData
    getApp().globalData.currentLifeId = lifeId

    const storedSession = runtime.getStoredSession(lifeId, globalData.userId)
    if (storedSession) {
      wx.navigateTo({
        url: `/pages/chat?lifeId=${encodeURIComponent(lifeId)}&from=lives`,
      })
      return
    }

    wx.navigateTo({
      url: `/pages/life?lifeId=${encodeURIComponent(lifeId)}&from=lives`,
    })
  },
})
