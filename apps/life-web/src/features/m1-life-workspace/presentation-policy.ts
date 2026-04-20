import type {
  CreateTemporaryAssistantReplySliceInput,
  LifeInteractionGovernanceSummary,
  LifeInterpretationSummary,
  LifeRecord,
  ProactiveInteractionTaskRecord,
} from '@digital-life-capsule/life-core'
import type { RelationshipStateRecord } from '@digital-life-capsule/life-relationship'

import { splitTemporaryAssistantReplyContent } from '@digital-life-capsule/life-core'

export interface LifePresentationPolicy {
  callbackMode: 'none' | 'light' | 'anchored'
  expressionDistance: 'direct' | 'softened' | 'implicit'
  imperfectionBudget: 'none' | 'low' | 'medium'
  pacingMode: 'steady' | 'hesitant' | 'light-delay' | 'repair-soft'
  randomnessSeed: string
}

export interface ResolveLifePresentationPolicyInput {
  interactionGovernance?: LifeInteractionGovernanceSummary | null
  interpretationSummary?: LifeInterpretationSummary | null
  life: LifeRecord
  relationshipState?: RelationshipStateRecord | null
  task?: ProactiveInteractionTaskRecord | null
}

export interface LifeSpeechAutoPlayDecision {
  policy: LifePresentationPolicy
  reason:
    | 'busy'
    | 'disabled'
    | 'inactive-life'
    | 'light-delay'
    | 'ok'
    | 'risk-guarded'
  shouldAutoPlay: boolean
}

export interface ResolveLifeSpeechAutoPlayDecisionInput extends ResolveLifePresentationPolicyInput {
  autoPlayEnabled: boolean
  selectedLifeActive: boolean
  source: 'proactive' | 'reply'
}

function buildRandomnessSeed(input: ResolveLifePresentationPolicyInput): string {
  return [
    input.life.lifeId,
    input.relationshipState?.stage ?? 'stranger',
    input.task?.trigger ?? 'reply',
    input.life.personaState.mode,
  ].join(':')
}

function isWarmRelationshipStage(stage: null | string | undefined) {
  return stage === 'bonding' || stage === 'close'
}

export function resolveLifePresentationPolicy(
  input: ResolveLifePresentationPolicyInput,
): LifePresentationPolicy {
  const interactionGovernance = input.interactionGovernance ?? input.life.interactionGovernance
  const interpretationSummary = input.interpretationSummary ?? input.life.interpretationSummary
  const relationshipStage = input.relationshipState?.stage ?? 'stranger'
  const topHypothesisKinds = interpretationSummary?.topHypothesisKinds ?? []
  const guardedWindow = interactionGovernance?.bufferMode === 'boundary'
    || interactionGovernance?.bufferMode === 'cooldown'
  const repairWindow = interactionGovernance?.bufferMode === 'repair'
    || relationshipStage === 'repairing'
  const warmRelationship = isWarmRelationshipStage(relationshipStage)
  const holdIntimacy = interactionGovernance?.intimacyCap === 'hold'
  const slowIntimacy = interactionGovernance?.intimacyCap === 'slow'
  const timelineCheckIn = input.task?.trigger === 'timeline-check-in'

  const pacingMode: LifePresentationPolicy['pacingMode'] = repairWindow
    ? 'repair-soft'
    : guardedWindow
      ? 'hesitant'
      : input.task?.trigger === 'cold-start'
        ? 'light-delay'
        : timelineCheckIn
          ? warmRelationship ? 'steady' : 'light-delay'
          : 'steady'

  const callbackMode: LifePresentationPolicy['callbackMode'] = guardedWindow
    ? 'none'
    : timelineCheckIn
      ? repairWindow
        ? 'light'
        : 'anchored'
      : 'light'

  const expressionDistance: LifePresentationPolicy['expressionDistance'] = topHypothesisKinds.includes('boundary-probing')
    || holdIntimacy
    ? 'implicit'
    : repairWindow || slowIntimacy
      ? 'softened'
      : warmRelationship && callbackMode === 'anchored'
        ? 'direct'
        : 'softened'

  const imperfectionBudget: LifePresentationPolicy['imperfectionBudget'] = pacingMode === 'repair-soft'
    ? 'medium'
    : pacingMode === 'hesitant' || pacingMode === 'light-delay'
      ? 'low'
      : 'none'

  return {
    callbackMode,
    expressionDistance,
    imperfectionBudget,
    pacingMode,
    randomnessSeed: buildRandomnessSeed(input),
  }
}

export function resolveLifeSpeechAutoPlayDecision(
  input: ResolveLifeSpeechAutoPlayDecisionInput,
): LifeSpeechAutoPlayDecision {
  const policy = resolveLifePresentationPolicy(input)
  const interactionGovernance = input.interactionGovernance ?? input.life.interactionGovernance
  const topHypothesisKinds = (input.interpretationSummary ?? input.life.interpretationSummary)?.topHypothesisKinds ?? []

  if (!input.autoPlayEnabled) {
    return {
      policy,
      reason: 'disabled',
      shouldAutoPlay: false,
    }
  }

  if (!input.selectedLifeActive) {
    return {
      policy,
      reason: 'inactive-life',
      shouldAutoPlay: false,
    }
  }

  if (
    interactionGovernance?.bufferMode === 'boundary'
    || interactionGovernance?.bufferMode === 'cooldown'
    || interactionGovernance?.riskLevel === 'high'
    || topHypothesisKinds.includes('busy')
    || topHypothesisKinds.includes('avoidance')
    || topHypothesisKinds.includes('boundary-probing')
  ) {
    return {
      policy,
      reason: topHypothesisKinds.includes('busy') ? 'busy' : 'risk-guarded',
      shouldAutoPlay: false,
    }
  }

  if (policy.pacingMode === 'hesitant') {
    return {
      policy,
      reason: 'risk-guarded',
      shouldAutoPlay: false,
    }
  }

  if (input.source === 'proactive' && policy.pacingMode === 'light-delay') {
    return {
      policy,
      reason: 'light-delay',
      shouldAutoPlay: false,
    }
  }

  return {
    policy,
    reason: 'ok',
    shouldAutoPlay: true,
  }
}

export function buildPresentationPolicyPromptGuidance(policy: LifePresentationPolicy): string[] {
  const callbackGuidance = policy.callbackMode === 'anchored'
    ? '历史回调：允许轻提一个锚点记忆，但不要把档案整段复述。'
    : policy.callbackMode === 'light'
      ? '历史回调：如果要引用历史，只轻提一个点，不展开成长档案。'
      : '历史回调：默认不主动引用旧档案，除非当前上下文非常明确。'
  const pacingGuidance = policy.pacingMode === 'repair-soft'
    ? '表达节奏：短句、稳句、低压承接，避免突然升温。'
    : policy.pacingMode === 'hesitant'
      ? '表达节奏：允许少量留白和保守推进，不要显得过分笃定。'
      : policy.pacingMode === 'light-delay'
        ? '表达节奏：保持轻量、短句和一点点缓冲感。'
        : '表达节奏：保持稳定自然，不需要刻意制造停顿。'
  const distanceGuidance = policy.expressionDistance === 'implicit'
    ? '表达距离：多用柔化和留白，不直接贴近或下结论。'
    : policy.expressionDistance === 'softened'
      ? '表达距离：用自然口语柔化表达，保留对方是否接球的空间。'
      : '表达距离：可以更直接，但仍只推进半步。'

  return [
    pacingGuidance,
    callbackGuidance,
    distanceGuidance,
    policy.imperfectionBudget === 'medium'
      ? '不工整预算：允许少量修正、停顿和更像口语的句式。'
      : policy.imperfectionBudget === 'low'
        ? '不工整预算：允许轻微停顿或柔化，但不要刻意装作不流畅。'
        : '不工整预算：优先保持自然稳定，不需要刻意做旧。',
  ]
}

export function splitAssistantReplyWithPresentationPolicy(
  content: string,
  policy: LifePresentationPolicy,
): CreateTemporaryAssistantReplySliceInput[] {
  const baseSlices = splitTemporaryAssistantReplyContent(content)
  const normalizedSlices = baseSlices.length > 0
    ? baseSlices
    : [{ content: content.trim(), sliceType: 'text' as const }]

  if (policy.pacingMode === 'steady') {
    return normalizedSlices
  }

  if (policy.pacingMode === 'repair-soft') {
    const compactContent = normalizedSlices.map(slice => slice.content).join(' ').trim()

    return compactContent
      ? [{ content: compactContent, sliceType: 'reflection' as const }]
      : normalizedSlices
  }

  if (policy.pacingMode === 'hesitant' || policy.pacingMode === 'light-delay') {
    const compactContent = normalizedSlices.map(slice => slice.content).join(' ').trim()
    const splitIndex = compactContent.search(/[，。！？]/)

    if (policy.expressionDistance === 'implicit' || policy.callbackMode === 'none') {
      if (splitIndex <= 0) {
        return normalizedSlices.slice(0, 1)
      }

      return [{
        content: compactContent.slice(0, splitIndex + 1).trim(),
        sliceType: 'reflection' as const,
      }].filter(slice => slice.content.length > 0)
    }

    if (splitIndex <= 0 || splitIndex >= compactContent.length - 1) {
      return normalizedSlices.slice(0, 1)
    }

    return [
      {
        content: compactContent.slice(0, splitIndex + 1).trim(),
        sliceType: 'reflection' as const,
      },
      {
        content: compactContent.slice(splitIndex + 1).trim(),
        sliceType: 'text' as const,
      },
    ].filter(slice => slice.content.length > 0)
  }

  return normalizedSlices
}
