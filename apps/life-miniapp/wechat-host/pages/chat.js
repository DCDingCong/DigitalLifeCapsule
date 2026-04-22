const api = require('../utils/api')
const display = require('../utils/display')
const runtime = require('../utils/runtime')

function createMessage(role, content) {
  return {
    content,
    id: `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    role,
  }
}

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
    cameFromReentry: false,
    continuationHint: '',
    draft: '',
    errorMessage: '',
    fromPage: 'lives',
    isLoading: false,
    isSending: false,
    lifeId: '',
    lifeInitial: '',
    lifeLabel: '',
    messages: [],
    showContextToast: false,
    reentryHint: '',
    scrollIntoView: '',
    tagline: '',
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
    this.loadChatContext(true)
  },
  onUnload() {
    if (this.toastTimer)
      clearTimeout(this.toastTimer)
  },
  onDraftInput(event) {
    this.setData({
      draft: event.detail.value,
    })
  },
  startContextToast() {
    this.setData({
      showContextToast: true,
    })

    if (this.toastTimer)
      clearTimeout(this.toastTimer)

    this.toastTimer = setTimeout(() => {
      this.setData({
        showContextToast: false,
      })
    }, 3000)
  },
  async loadChatContext(showToast) {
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
        lifeId: this.data.lifeId,
        summary: '',
      }

      globalData.currentLifeId = this.data.lifeId

      const context = runtime.buildRequestContext(this.data.lifeId, storedSession && storedSession.sessionId)
      const [relationResult, memoryResult] = await Promise.all([
        api.readRelation({ context }),
        api.readContextMemories({ context, limit: 3 }),
      ])

      const nextState = {
        auraClass: display.getLifeAuraClass(this.data.lifeId),
        continuationHint: display.getContinuationHint({
          lifeSummary: currentLife.summary,
          memories: memoryResult,
          relation: relationResult.relation,
        }),
        lifeInitial: display.getLifeInitial(this.data.lifeId),
        lifeLabel: display.getLifeLabel({
          displayName: currentLife.displayName,
          lifeId: this.data.lifeId,
        }),
        reentryHint: display.getRecoveryHint({
          hasSession: Boolean(storedSession),
          reentry: this.data.cameFromReentry,
        }),
        tagline: display.getLifeTagline({
          lifeId: this.data.lifeId,
          summary: currentLife.summary,
        }),
      }

      if (!this.data.messages.length) {
        const openingMessage = createMessage(
          'assistant',
          display.getChatOpeningLine({
            hasSession: Boolean(storedSession),
            lifeLabel: nextState.lifeLabel,
            memories: memoryResult,
            relation: relationResult.relation,
          }),
        )
        nextState.messages = [openingMessage]
        nextState.scrollIntoView = openingMessage.id
      }

      this.setData(nextState)
      if (showToast)
        this.startContextToast()
    }
    catch (error) {
      this.setData({
        errorMessage: (error && error.message) || '会话语境加载失败，请稍后再试。',
      })
    }
    finally {
      this.setData({
        isLoading: false,
      })
    }
  },
  goBack() {
    wx.redirectTo({
      url: `/pages/life?lifeId=${encodeURIComponent(this.data.lifeId)}&from=${this.data.fromPage}${this.data.cameFromReentry ? '&reentry=true' : ''}`,
    })
  },
  openLifeHome() {
    wx.redirectTo({
      url: `/pages/life?lifeId=${encodeURIComponent(this.data.lifeId)}&from=${this.data.fromPage}${this.data.cameFromReentry ? '&reentry=true' : ''}`,
    })
  },
  async sendTurn() {
    const userMessage = (this.data.draft || '').trim()
    if (!userMessage)
      return

    const pendingMessage = createMessage('user', userMessage)
    const nextMessages = this.data.messages.concat([pendingMessage])

    this.setData({
      draft: '',
      errorMessage: '',
      isSending: true,
      messages: nextMessages,
      scrollIntoView: pendingMessage.id,
    })

    try {
      const globalData = getApp().globalData
      const storedSession = runtime.getStoredSession(this.data.lifeId, globalData.userId)
      const context = runtime.buildRequestContext(this.data.lifeId, storedSession && storedSession.sessionId)
      const response = await api.sendTurn({
        context,
        userMessage,
      })

      runtime.persistSession({
        lifeId: this.data.lifeId,
        sessionId: response.session.sessionId,
        userId: globalData.userId,
      })

      const replyMessage = createMessage('assistant', response.reply)
      this.setData({
        messages: this.data.messages.concat([replyMessage]),
        scrollIntoView: replyMessage.id,
      })

      await this.loadChatContext(false)
    }
    catch (error) {
      this.setData({
        errorMessage: (error && error.message) || '发送失败，请稍后重试。',
      })
    }
    finally {
      this.setData({
        isSending: false,
      })
    }
  },
})
