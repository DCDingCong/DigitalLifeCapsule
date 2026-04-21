import type { AdminAccountProfile, AdminSessionProfile, LifeDirectoryEntry } from '@digital-life-capsule/life-customer-contracts'

import { createClientRequestContext, createLifeHubClient } from '@digital-life-capsule/life-hub-client'
import { reactive } from 'vue'

const defaultApiBaseUrl = typeof window === 'undefined'
  ? 'http://127.0.0.1:8787'
  : `${window.location.protocol}//${window.location.hostname}:8787`

const STUDIO_SESSION_STORAGE_KEY = 'digital-life-capsule.life-studio.admin-session'

interface StoredStudioSession {
  accessToken: string
  account: AdminAccountProfile
  session: AdminSessionProfile
}

function readStoredSession(): StoredStudioSession | null {
  if (typeof window === 'undefined')
    return null

  const raw = window.localStorage.getItem(STUDIO_SESSION_STORAGE_KEY)
  if (!raw)
    return null

  try {
    return JSON.parse(raw) as StoredStudioSession
  }
  catch {
    window.localStorage.removeItem(STUDIO_SESSION_STORAGE_KEY)
    return null
  }
}

function writeStoredSession(input: StoredStudioSession | null) {
  if (typeof window === 'undefined')
    return

  if (!input) {
    window.localStorage.removeItem(STUDIO_SESSION_STORAGE_KEY)
    return
  }

  window.localStorage.setItem(STUDIO_SESSION_STORAGE_KEY, JSON.stringify(input))
}

export const studioState = reactive({
  accessToken: '',
  account: null as AdminAccountProfile | null,
  currentLifeId: '',
  isAuthenticated: false,
  lives: [] as LifeDirectoryEntry[],
  session: null as AdminSessionProfile | null,
})

export const studioClient = createLifeHubClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? defaultApiBaseUrl,
  tokenGetter: () => studioState.accessToken || undefined,
})

let restorePromise: Promise<void> | null = null

function applyStudioSession(input: StoredStudioSession | null) {
  studioState.accessToken = input?.accessToken ?? ''
  studioState.account = input?.account ?? null
  studioState.session = input?.session ?? null
  studioState.isAuthenticated = Boolean(input?.accessToken && input.account && input.session)
}

function persistStudioSession() {
  if (studioState.accessToken && studioState.account && studioState.session) {
    writeStoredSession({
      accessToken: studioState.accessToken,
      account: studioState.account,
      session: studioState.session,
    })
    return
  }

  writeStoredSession(null)
}

export async function loginStudio(input: {
  password: string
  username: string
}) {
  const result = await studioClient.loginAdmin(input)
  applyStudioSession({
    accessToken: result.accessToken,
    account: result.account,
    session: result.session,
  })
  persistStudioSession()
  return result
}

export async function logoutStudio() {
  try {
    if (studioState.isAuthenticated)
      await studioClient.logoutAdmin()
  }
  finally {
    applyStudioSession(null)
    persistStudioSession()
  }
}

export async function restoreStudioSession() {
  if (restorePromise)
    return restorePromise

  restorePromise = (async () => {
    const stored = readStoredSession()
    if (!stored) {
      applyStudioSession(null)
      return
    }

    applyStudioSession(stored)

    try {
      const current = await studioClient.getCurrentAdmin()
      applyStudioSession({
        accessToken: stored.accessToken,
        account: current.account,
        session: current.session,
      })
      persistStudioSession()
    }
    catch {
      applyStudioSession(null)
      persistStudioSession()
    }
  })()

  try {
    await restorePromise
  }
  finally {
    restorePromise = null
  }
}

export async function bootstrapStudioLives() {
  if (!studioState.isAuthenticated)
    return

  studioState.lives = await studioClient.getAdminLifeWorkspaces()
}

export function createStudioContext(lifeId: string) {
  return createClientRequestContext({
    actorRole: 'platform-admin',
    channel: 'web',
    lifeId,
    userId: studioState.account?.accountId ?? 'admin-default',
  })
}
