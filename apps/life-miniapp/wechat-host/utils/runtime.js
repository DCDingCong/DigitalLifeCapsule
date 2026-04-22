const IDENTITY_STORAGE_KEY = 'life-miniapp:identity'
const SESSION_KEY_PREFIX = 'life-miniapp:session:'
const PREFERENCES_KEY_PREFIX = 'life-miniapp:preferences:'
const LIVES_KEY_PREFIX = 'life-miniapp:lives:'
const API_BASE_URL_KEY = 'life-miniapp:api-base-url'
const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8787'

function createDefaultPreferences() {
  return {
    notificationPermission: 'unknown',
    proactiveNotificationsEnabled: false,
    systemNotificationsEnabled: false,
  }
}

function createDefaultGlobalData() {
  return {
    apiBaseUrl: DEFAULT_API_BASE_URL,
    channel: 'wechat-miniapp',
    channelUserId: 'wx-user-1',
    currentLifeId: '',
    displayName: '',
    healthStatus: 'checking',
    lives: [],
    preferences: createDefaultPreferences(),
    userId: '',
  }
}

function getGlobalData() {
  const app = getApp()
  if (!app.globalData)
    app.globalData = createDefaultGlobalData()
  return app.globalData
}

function safeReadStorage(key) {
  try {
    return wx.getStorageSync(key)
  }
  catch {
    return ''
  }
}

function createLivesStorageKey(userId) {
  return `${LIVES_KEY_PREFIX}${userId}`
}

function createSessionStorageKey(lifeId, userId) {
  return `${SESSION_KEY_PREFIX}${lifeId}:${userId}`
}

function createPreferencesStorageKey(userId) {
  return `${PREFERENCES_KEY_PREFIX}${userId}`
}

function normalizeApiBaseUrl(value) {
  const rawValue = typeof value === 'string' ? value.trim() : ''
  if (!rawValue)
    return DEFAULT_API_BASE_URL
  return rawValue.replace(/\/+$/, '')
}

function loadLives(userId) {
  const rawValue = safeReadStorage(createLivesStorageKey(userId))
  return Array.isArray(rawValue) ? rawValue : []
}

function loadPreferences(userId) {
  const rawValue = safeReadStorage(createPreferencesStorageKey(userId))
  if (!rawValue || typeof rawValue !== 'object')
    return createDefaultPreferences()
  return Object.assign(createDefaultPreferences(), rawValue)
}

function hydrateApp(app) {
  const globalData = createDefaultGlobalData()
  globalData.apiBaseUrl = normalizeApiBaseUrl(safeReadStorage(API_BASE_URL_KEY))

  const identity = safeReadStorage(IDENTITY_STORAGE_KEY)
  if (identity && typeof identity === 'object' && identity.userId && identity.channelUserId) {
    globalData.channelUserId = identity.channelUserId
    globalData.displayName = identity.displayName || ''
    globalData.userId = identity.userId
    globalData.preferences = loadPreferences(identity.userId)
    globalData.lives = loadLives(identity.userId)
  }

  app.globalData = Object.assign(createDefaultGlobalData(), globalData)
  return app.globalData
}

function setApiBaseUrl(value) {
  const normalizedValue = normalizeApiBaseUrl(value)
  wx.setStorageSync(API_BASE_URL_KEY, normalizedValue)
  getGlobalData().apiBaseUrl = normalizedValue
  return normalizedValue
}

function getApiBaseUrl() {
  return normalizeApiBaseUrl(getGlobalData().apiBaseUrl || safeReadStorage(API_BASE_URL_KEY))
}

function setIdentity(input) {
  const globalData = getGlobalData()
  globalData.channelUserId = input.channelUserId
  globalData.displayName = input.displayName || ''
  globalData.userId = input.userId
  wx.setStorageSync(IDENTITY_STORAGE_KEY, {
    channelUserId: globalData.channelUserId,
    displayName: globalData.displayName,
    userId: globalData.userId,
  })
  globalData.preferences = loadPreferences(input.userId)
  globalData.lives = loadLives(input.userId)
  return globalData
}

function clearIdentity() {
  const globalData = getGlobalData()
  globalData.channelUserId = 'wx-user-1'
  globalData.currentLifeId = ''
  globalData.displayName = ''
  globalData.lives = []
  globalData.preferences = createDefaultPreferences()
  globalData.userId = ''
  wx.removeStorageSync(IDENTITY_STORAGE_KEY)
  return globalData
}

function isLoggedIn() {
  return Boolean(getGlobalData().userId)
}

function ensureLoggedIn() {
  if (isLoggedIn())
    return true
  wx.reLaunch({ url: '/pages/login' })
  return false
}

function setLives(lives) {
  const globalData = getGlobalData()
  const nextLives = Array.isArray(lives) ? lives : []
  globalData.lives = nextLives
  if (globalData.userId)
    wx.setStorageSync(createLivesStorageKey(globalData.userId), nextLives)
  return nextLives
}

function getLives() {
  const globalData = getGlobalData()
  return Array.isArray(globalData.lives) ? globalData.lives : []
}

function getCurrentLife(lifeId) {
  return getLives().find(life => life.lifeId === lifeId) || null
}

function persistPreferences(patch) {
  const globalData = getGlobalData()
  if (!globalData.userId)
    return createDefaultPreferences()

  const nextPreferences = Object.assign(
    createDefaultPreferences(),
    globalData.preferences || {},
    patch || {},
  )
  globalData.preferences = nextPreferences
  wx.setStorageSync(createPreferencesStorageKey(globalData.userId), nextPreferences)
  return nextPreferences
}

function getPreferences() {
  const globalData = getGlobalData()
  if (!globalData.userId)
    return createDefaultPreferences()
  globalData.preferences = loadPreferences(globalData.userId)
  return globalData.preferences
}

function persistSession(input) {
  const payload = {
    lifeId: input.lifeId,
    savedAt: new Date().toISOString(),
    sessionId: input.sessionId,
    userId: input.userId,
  }
  wx.setStorageSync(createSessionStorageKey(input.lifeId, input.userId), payload)
  return payload
}

function getStoredSession(lifeId, userId) {
  const rawValue = safeReadStorage(createSessionStorageKey(lifeId, userId))
  if (!rawValue || typeof rawValue !== 'object')
    return null
  return rawValue
}

function listStoredSessions(userId) {
  const storageInfo = wx.getStorageInfoSync()
  const keys = Array.isArray(storageInfo.keys) ? storageInfo.keys : []
  return keys
    .filter(key => key.indexOf(SESSION_KEY_PREFIX) === 0 && key.endsWith(`:${userId}`))
    .map((key) => {
      const rawValue = safeReadStorage(key)
      return rawValue && typeof rawValue === 'object' ? rawValue : null
    })
    .filter(Boolean)
    .sort((left, right) => right.savedAt.localeCompare(left.savedAt))
}

function createId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function buildRequestContext(lifeId, existingSessionId) {
  const globalData = getGlobalData()
  if (!globalData.userId)
    throw new Error('Miniapp user is not ready.')

  return {
    actorRole: 'user',
    channel: globalData.channel,
    lifeId,
    requestId: createId('req'),
    sessionId: existingSessionId || createId('session'),
    traceId: createId('trace'),
    userId: globalData.userId,
  }
}

function resolveHomePath(userId) {
  return listStoredSessions(userId).length > 0 ? '/pages/recent' : '/pages/lives'
}

function syncCustomTabBar(page, selected) {
  if (!page || typeof page.getTabBar !== 'function')
    return

  const tabBar = page.getTabBar()
  if (!tabBar)
    return

  tabBar.setData({
    selected,
  })
}

module.exports = {
  DEFAULT_API_BASE_URL,
  buildRequestContext,
  clearIdentity,
  createDefaultGlobalData,
  createDefaultPreferences,
  ensureLoggedIn,
  getApiBaseUrl,
  getCurrentLife,
  getGlobalData,
  getLives,
  getPreferences,
  getStoredSession,
  hydrateApp,
  isLoggedIn,
  listStoredSessions,
  persistPreferences,
  persistSession,
  resolveHomePath,
  setApiBaseUrl,
  setIdentity,
  setLives,
  syncCustomTabBar,
}
