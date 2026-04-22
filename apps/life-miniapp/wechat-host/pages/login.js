const api = require('../utils/api')
const runtime = require('../utils/runtime')

function requestWechatProfile() {
  return new Promise((resolve, reject) => {
    if (typeof wx.getUserProfile !== 'function') {
      resolve(null)
      return
    }

    wx.getUserProfile({
      desc: '用于登录并恢复你的数字生命连接',
      success: resolve,
      fail: reject,
    })
  })
}

Page({
  data: {
    isSubmitting: false,
    message: '',
    subtitle: '在一切变动与相遇之中，仍被辨认为同一者。',
  },
  onShow() {
    const globalData = getApp().globalData
    if (globalData.userId) {
      wx.switchTab({
        url: runtime.resolveHomePath(globalData.userId),
      })
      return
    }
  },
  async authorizeAndEnter() {
    this.setData({
      isSubmitting: true,
      message: '',
    })

    try {
      const profile = await requestWechatProfile()
      const profileName = profile && profile.userInfo ? profile.userInfo.nickName : ''
      const channelUserId = getApp().globalData.channelUserId || 'wx-user-1'

      const identity = await api.resolveIdentity({
        channel: 'wechat-miniapp',
        channelUserId,
      })

      if (identity.bindingStatus !== 'bound' || !identity.user) {
        this.setData({
          message: '当前微信身份还没有绑定到平台账号，请先完成绑定后再进入。',
        })
        return
      }

      runtime.setIdentity({
        channelUserId,
        displayName: identity.user.displayName || profileName,
        userId: identity.user.userId,
      })

      const lives = await api.listLives(identity.user.userId)
      runtime.setLives(lives)

      wx.switchTab({
        url: runtime.resolveHomePath(identity.user.userId),
      })
    }
    catch (error) {
      if (error && error.errMsg && String(error.errMsg).includes('getUserProfile:fail')) {
        this.setData({
          message: '需要完成微信授权后，才能登录并进入数字生命。',
        })
        return
      }

      this.setData({
        message: (error && error.message) || '登录失败，请稍后再试。',
      })
    }
    finally {
      this.setData({
        isSubmitting: false,
      })
    }
  },
})
