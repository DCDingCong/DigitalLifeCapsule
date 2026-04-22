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
    auraClass: 'theme-default',
    boundaryStateLabel: '未标注',
    cameFromReentry: false,
    continuationHint: '',
    errorMessage: '',
    fromPage: 'lives',
    intimacyScore: 0,
    isAvailable: true,
    isLoading: false,
    lifeId: '',
    lifeInitial: '',
    lifeLabel: '',
    primaryLabel: '开始聊天',
    recoveryHint: '',
    relationStateLabel: '尚未建立',
    relationSubcopy: '',
    tagline: '',
    topicSummary: '',
    topicSummaryCopy: '',
  },
  onLoad(options) {
    this.setData({
      cameFromReentry: options.reentry === 'true',
      fromPage: options.from === 'recent' ? 'recent' : 'lives',
      lifeId: options.lifeId || '',
    })
  },
  onShow() {
    if (!runtime.ensureLoggedIn())
      return
    this.loadLifeHome()
  },
  async loadLifeHome() {
    if (!this.data.lifeId)
      return

    this.setData({
      errorMessage: '',
      isLoading: true,
    })

    try {
      const globalData = getApp().globalData
      await ensureLivesLoaded()

      const storedSession = runtime.getStoredSession(this.data.lifeId, globalData.userId)
      const currentLife = runtime.getCurrentLife(this.data.lifeId) || {
        isAvailable: true,
        lifeId: this.data.lifeId,
        summary: '',
      }

      globalData.currentLifeId = this.data.lifeId

      const context = runtime.buildRequestContext(this.data.lifeId, storedSession && storedSession.sessionId)
      const [relationResult, memoryResult] = await Promise.all([
        api.readRelation({ context }),
        api.readContextMemories({ context, limit: 3 }),
      ])

      this.setData({
        auraClass: display.getLifeAuraClass(this.data.lifeId),
        boundaryStateLabel: display.getBoundaryStateLabel(
          relationResult.relation && relationResult.relation.boundaryState,
        ),
        continuationHint: display.getContinuationHint({
          lifeSummary: currentLife.summary,
          memories: memoryResult,
          relation: relationResult.relation,
        }),
        intimacyScore: relationResult.relation && relationResult.relation.intimacyScore
          ? relationResult.relation.intimacyScore
          : 0,
        isAvailable: currentLife.isAvailable !== false,
        lifeInitial: display.getLifeInitial(this.data.lifeId),
        lifeLabel: display.getLifeLabel({
          displayName: currentLife.displayName,
          lifeId: this.data.lifeId,
        }),
        primaryLabel: display.getHomePrimaryLabel(Boolean(storedSession)),
        recoveryHint: display.getRecoveryHint({
          hasSession: Boolean(storedSession),
          reentry: this.data.cameFromReentry,
        }),
        relationStateLabel: display.getRelationStateLabel(
          relationResult.relation && relationResult.relation.relationshipState,
        ),
        relationSubcopy: relationResult.relation && relationResult.relation.intimacyScore
          ? `边界状态 ${display.getBoundaryStateLabel(relationResult.relation.boundaryState)}，亲密度 ${relationResult.relation.intimacyScore}。`
          : `边界状态 ${display.getBoundaryStateLabel(relationResult.relation && relationResult.relation.boundaryState)}。`,
        tagline: display.getLifeTagline({
          lifeId: this.data.lifeId,
          summary: currentLife.summary,
        }),
        topicSummary: display.pickTopicSummary(memoryResult),
        topicSummaryCopy: display.pickTopicSummary(memoryResult)
          ? `你们最近停在“${display.pickTopicSummary(memoryResult)}”附近，可以从那句没说完的话继续。`
          : '当前还没有明确的未完话题，也可以从一句很轻的话开始重新靠近。',
      })
    }
    catch (error) {
      this.setData({
        errorMessage: (error && error.message) || '生命主页加载失败，请稍后再试。',
      })
    }
    finally {
      this.setData({
        isLoading: false,
      })
    }
  },
  goBack() {
    wx.switchTab({
      url: this.data.fromPage === 'recent' ? '/pages/recent' : '/pages/lives',
    })
  },
  openChat() {
    wx.navigateTo({
      url: `/pages/chat?lifeId=${encodeURIComponent(this.data.lifeId)}&from=${this.data.fromPage}${this.data.cameFromReentry ? '&reentry=true' : ''}`,
    })
  },
})
