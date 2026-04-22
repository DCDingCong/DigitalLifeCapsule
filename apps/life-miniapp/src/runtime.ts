import type { LifeDirectoryEntry } from '@digital-life-capsule/life-customer-contracts'

import { createClientRequestContext, createLifeHubClient } from '@digital-life-capsule/life-hub-client'
import { reactive } from 'vue'

export type MiniappNotificationPermission = 'denied' | 'granted' | 'unknown'

export interface MiniappStoredSession {
  lifeId: string
  savedAt: string
  sessionId: string
  userId: string
}

export interface MiniappUserPreferences {
  notificationPermission: MiniappNotificationPermission
  proactiveNotificationsEnabled: boolean
  systemNotificationsEnabled: boolean
}

interface MiniappIdentitySnapshot {
  channelUserId: string
  displayName: string
  userId: string
}

const IDENTITY_STORAGE_KEY = 'life-miniapp:identity'
const SESSION_KEY_PREFIX = 'life-miniapp:session:'
const PREFERENCES_KEY_PREFIX = 'life-miniapp:preferences:'
const defaultApiBaseUrl = typeof window === 'undefined'
  ? 'http://127.0.0.1:8787'
  : `${window.location.protocol}//${window.location.hostname}:8787`

export const miniappClient = createLifeHubClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? defaultApiBaseUrl,
})

export const miniappState = reactive({
  channel: 'wechat-miniapp' as const,
  channelUserId: 'wx-user-1',
  currentLifeId: '',
  displayName: '',
  healthStatus: 'checking',
  lives: [] as LifeDirectoryEntry[],
  userId: '',
})

function createDefaultPreferences(): MiniappUserPreferences {
  return {
    notificationPermission: 'unknown',
    proactiveNotificationsEnabled: false,
    systemNotificationsEnabled: false,
  }
}

export const miniappPreferences = reactive<MiniappUserPreferences>(createDefaultPreferences())

export function setMiniappIdentity(input: {
  channelUserId: string
  displayName?: string
  userId: string
}) {
  miniappState.channelUserId = input.channelUserId
  miniappState.displayName = input.displayName ?? ''
  miniappState.userId = input.userId
  window.localStorage.setItem(
    IDENTITY_STORAGE_KEY,
    JSON.stringify({
      channelUserId: miniappState.channelUserId,
      displayName: miniappState.displayName,
      userId: miniappState.userId,
    } satisfies MiniappIdentitySnapshot),
  )
  loadMiniappPreferences(input.userId)
}

export function clearMiniappIdentity() {
  miniappState.channelUserId = 'wx-user-1'
  miniappState.currentLifeId = ''
  miniappState.displayName = ''
  miniappState.lives = []
  miniappState.userId = ''
  window.localStorage.removeItem(IDENTITY_STORAGE_KEY)
  Object.assign(miniappPreferences, createDefaultPreferences())
}

export function restoreMiniappIdentity() {
  if (miniappState.userId)
    return true

  const rawValue = window.localStorage.getItem(IDENTITY_STORAGE_KEY)
  if (!rawValue)
    return false

  try {
    const parsed = JSON.parse(rawValue) as Partial<MiniappIdentitySnapshot>
    if (!parsed.userId || !parsed.channelUserId)
      return false

    miniappState.channelUserId = parsed.channelUserId
    miniappState.displayName = parsed.displayName ?? ''
    miniappState.userId = parsed.userId
    loadMiniappPreferences(parsed.userId)
    return true
  }
  catch {
    return false
  }
}

export function buildMiniappContext(lifeId: string, existingSessionId?: string) {
  if (!miniappState.userId)
    throw new Error('Miniapp user is not ready.')

  return createClientRequestContext({
    actorRole: 'user',
    channel: miniappState.channel,
    lifeId,
    sessionId: existingSessionId,
    userId: miniappState.userId,
  })
}

function createStorageKey(lifeId: string, userId: string) {
  return `${SESSION_KEY_PREFIX}${lifeId}:${userId}`
}

function createPreferencesStorageKey(userId: string) {
  return `${PREFERENCES_KEY_PREFIX}${userId}`
}

export function loadStoredSession(lifeId: string, userId: string) {
  const rawValue = window.localStorage.getItem(createStorageKey(lifeId, userId))
  if (!rawValue)
    return null

  return JSON.parse(rawValue) as MiniappStoredSession
}

export function listStoredSessions(userId: string) {
  return Object.keys(window.localStorage)
    .filter(key => key.startsWith(SESSION_KEY_PREFIX) && key.endsWith(`:${userId}`))
    .map((key) => {
      const rawValue = window.localStorage.getItem(key)
      return rawValue ? JSON.parse(rawValue) as MiniappStoredSession : null
    })
    .filter((item): item is MiniappStoredSession => item !== null)
    .sort((left, right) => right.savedAt.localeCompare(left.savedAt))
}

export function persistStoredSession(input: {
  lifeId: string
  sessionId: string
  userId: string
}) {
  const payload: MiniappStoredSession = {
    lifeId: input.lifeId,
    savedAt: new Date().toISOString(),
    sessionId: input.sessionId,
    userId: input.userId,
  }
  window.localStorage.setItem(createStorageKey(input.lifeId, input.userId), JSON.stringify(payload))
}

export function loadMiniappPreferences(userId: string) {
  const rawValue = window.localStorage.getItem(createPreferencesStorageKey(userId))
  if (!rawValue) {
    Object.assign(miniappPreferences, createDefaultPreferences())
    return miniappPreferences
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<MiniappUserPreferences>
    Object.assign(miniappPreferences, createDefaultPreferences(), parsed)
  }
  catch {
    Object.assign(miniappPreferences, createDefaultPreferences())
  }

  return miniappPreferences
}

export function persistMiniappPreferences(input: Partial<MiniappUserPreferences>) {
  if (!miniappState.userId)
    return

  Object.assign(miniappPreferences, input)
  window.localStorage.setItem(
    createPreferencesStorageKey(miniappState.userId),
    JSON.stringify(miniappPreferences),
  )
}

export function resolveMiniappHomePath(userId: string) {
  return listStoredSessions(userId).length > 0 ? '/recent' : '/lives'
}
