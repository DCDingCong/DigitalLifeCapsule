import type { LifeDirectoryEntry } from '@digital-life-capsule/life-customer-contracts'

import { createClientRequestContext, createLifeHubClient } from '@digital-life-capsule/life-hub-client'
import { reactive } from 'vue'

export interface MiniappStoredSession {
  lifeId: string
  savedAt: string
  sessionId: string
  userId: string
}

const SESSION_KEY_PREFIX = 'life-miniapp:session:'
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

export function setMiniappIdentity(input: {
  channelUserId: string
  displayName?: string
  userId: string
}) {
  miniappState.channelUserId = input.channelUserId
  miniappState.displayName = input.displayName ?? ''
  miniappState.userId = input.userId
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
