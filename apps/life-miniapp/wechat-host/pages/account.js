const display = require('../utils/display')
const runtime = require('../utils/runtime')

function buildViewModel() {
  const globalData = getApp().globalData
  const preferences = runtime.getPreferences()
  return {
    channelUserId: globalData.channelUserId,
    displayName: globalData.displayName || '演示用户',
    displayInitial: (globalData.displayName || globalData.userId || '演').slice(0, 1),
    notificationPermissionLabel: display.getNotificationPermissionLabel(preferences.notificationPermission),
    notificationSummary: display.getNotificationSummary({
      permission: preferences.notificationPermission,
      proactiveNotificationsEnabled: preferences.proactiveNotificationsEnabled,
    }),
    proactiveNotificationsEnabled: preferences.proactiveNotificationsEnabled,
    systemNotificationsEnabled: preferences.systemNotificationsEnabled,
    userId: globalData.userId,
  }
}

Page({
  data: buildViewModel(),
  onShow() {
    if (!runtime.ensureLoggedIn())
      return
    runtime.syncCustomTabBar(this, 2)
    this.setData(buildViewModel())
  },
  enableNotifications() {
    runtime.persistPreferences({
      notificationPermission: 'granted',
      proactiveNotificationsEnabled: true,
      systemNotificationsEnabled: true,
    })
    this.setData(buildViewModel())
  },
  openSystemSettings() {
    wx.openSetting({
      complete: () => {
        runtime.persistPreferences({
          notificationPermission: 'granted',
          systemNotificationsEnabled: true,
        })
        this.setData(buildViewModel())
      },
    })
  },
  onSystemSwitchChange(event) {
    const nextValue = Boolean(event.detail.value)
    const preferences = runtime.getPreferences()
    runtime.persistPreferences({
      notificationPermission: nextValue ? 'granted' : 'denied',
      proactiveNotificationsEnabled: nextValue ? preferences.proactiveNotificationsEnabled : false,
      systemNotificationsEnabled: nextValue,
    })
    this.setData(buildViewModel())
  },
  onProactiveSwitchChange(event) {
    const nextValue = Boolean(event.detail.value)
    const preferences = runtime.getPreferences()
    if (preferences.notificationPermission !== 'granted') {
      wx.showToast({
        icon: 'none',
        title: '请先开启系统通知',
      })
      this.setData(buildViewModel())
      return
    }

    runtime.persistPreferences({
      proactiveNotificationsEnabled: nextValue,
    })
    this.setData(buildViewModel())
  },
  goRecent() {
    wx.switchTab({
      url: '/pages/recent',
    })
  },
  logout() {
    runtime.clearIdentity()
    wx.reLaunch({
      url: '/pages/login',
    })
  },
})
