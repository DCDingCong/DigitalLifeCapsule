import type { PrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import type { LifePresentationPolicy } from './presentation-policy'

import { createPrivateMemoryEntry } from '@digital-life-capsule/life-memory'

export interface LifeSpeechPlaybackPlan {
  delayMs: number
  presenceLabel: string
  rate: number
}

export function resolveLifeSpeechPresenceLabel(policy: LifePresentationPolicy): string {
  if (policy.pacingMode === 'repair-soft') {
    return 'repair-soft'
  }

  if (policy.pacingMode === 'hesitant' || policy.callbackMode === 'none') {
    return 'quiet-watch'
  }

  if (policy.pacingMode === 'light-delay') {
    return 'light-presence'
  }

  return 'steady-company'
}

export function resolveLifeSpeechPlaybackPlan(input: {
  baseRate: number
  policy: LifePresentationPolicy
  source: 'proactive' | 'reply'
}): LifeSpeechPlaybackPlan {
  const presenceLabel = resolveLifeSpeechPresenceLabel(input.policy)

  if (input.policy.pacingMode === 'repair-soft') {
    return {
      delayMs: input.source === 'proactive' ? 400 : 0,
      presenceLabel,
      rate: Math.max(0.85, input.baseRate - 0.08),
    }
  }

  if (input.policy.pacingMode === 'light-delay') {
    return {
      delayMs: input.source === 'proactive' ? 1200 : 400,
      presenceLabel,
      rate: Math.max(0.88, input.baseRate - 0.04),
    }
  }

  if (input.policy.pacingMode === 'hesitant') {
    return {
      delayMs: input.source === 'proactive' ? 900 : 250,
      presenceLabel,
      rate: Math.max(0.86, input.baseRate - 0.06),
    }
  }

  return {
    delayMs: 0,
    presenceLabel,
    rate: input.baseRate,
  }
}

export function createLifeSpeechPresenceMemoryEntry(input: {
  lifeId: string
  plan: LifeSpeechPlaybackPlan
  policy: LifePresentationPolicy
  source: 'proactive' | 'reply'
  sourceSessionId?: null | string
  text: string
}): PrivateMemoryEntry | null {
  const trimmedText = input.text.trim()

  if (!trimmedText) {
    return null
  }

  const shouldWrite = input.source === 'proactive' || input.policy.pacingMode !== 'steady'

  if (!shouldWrite) {
    return null
  }

  const clippedText = trimmedText.length > 36 ? `${trimmedText.slice(0, 36)}...` : trimmedText

  return createPrivateMemoryEntry({
    content: `Speech presence: ${input.plan.presenceLabel}; source=${input.source}; preview=${clippedText}`,
    importanceScore: input.source === 'proactive' ? 3 : 2,
    kind: 'relationship',
    lifeId: input.lifeId,
    retention: 'short-term',
    sourceSessionId: input.sourceSessionId ?? undefined,
    summary: `Speech presence ${input.plan.presenceLabel} for ${input.source} playback`,
  })
}
