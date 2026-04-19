import type {
  LifePersonaRegressionSnapshot,
  LifeRecord,
  ProactiveInteractionTaskRecord,
  TemporarySessionDigest,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { PrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRecord,
  RelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'
import type { M1LlmChatMessage } from './m1-llm-gateway'

import {
  buildLifePersonaPromptContext,
  buildLifePersonaRegressionSnapshot,
  selectTemporarySessionContextMessages,
} from '@digital-life-capsule/life-core'
import {
  buildLifeMemoryProfile,
  buildPrivateMemoryPromptContext,
} from '@digital-life-capsule/life-memory'
import { buildRelationshipPromptContext } from '@digital-life-capsule/life-relationship'

import {
  buildPresentationPolicyPromptGuidance,
  resolveLifePresentationPolicy,
} from './presentation-policy'

export const m1AssistantRecentWindowSize = 8
export const m1ProactiveRecentWindowSize = 4

interface BuildM1BaseContextInput {
  life: LifeRecord
  memoryEntries: PrivateMemoryEntry[]
  relationshipEvents?: RelationshipEventRecord[]
  relationshipState?: RelationshipStateRecord | null
  session: TemporarySessionRecord
}

export interface BuildM1AssistantChatMessagesInput extends BuildM1BaseContextInput {
  recalledMemoryEntries: PrivateMemoryEntry[]
}

export interface BuildM1ProactiveChatMessagesInput extends BuildM1BaseContextInput {
  recalledMemoryEntries: PrivateMemoryEntry[]
  task: ProactiveInteractionTaskRecord
}

function resolveProactiveLengthGuidance(input: BuildM1ProactiveChatMessagesInput): string {
  const relationshipStage = input.relationshipState?.stage ?? 'stranger'

  if (input.task.trigger === 'cold-start') {
    return '长度策略：优先 1 句，尽量控制在 35-50 字内，只做轻量破冰。'
  }

  if (input.task.trigger === 'memory-follow-up') {
    return relationshipStage === 'repairing' || relationshipStage === 'strained'
      ? '长度策略：优先 1 句，控制在 45-70 字内，以低压跟进为主。'
      : '长度策略：优先 1-2 句，控制在 50-80 字内，只承接一个记忆点。'
  }

  if (input.task.trigger === 'digest-follow-up') {
    return relationshipStage === 'repairing' || relationshipStage === 'strained'
      ? '长度策略：优先 1 句，控制在 40-65 字内，只轻提一个未完问题。'
      : '长度策略：优先 1-2 句，控制在 45-75 字内，只承接一个摘要焦点。'
  }

  if (input.task.trigger === 'session-reopen') {
    return '长度策略：优先 1-2 句，控制在 50-85 字内，只轻量承接上次中断的话题。'
  }

  if (input.task.trigger === 'timeline-check-in') {
    return '长度策略：优先 1 句，控制在 35-65 字内，只轻提时间节点，不制造纪念日式情绪。'
  }

  if (input.life.persona.proactivity === 'low') {
    return '长度策略：优先 1 句，控制在 35-60 字内，避免主动展开太多。'
  }

  return '长度策略：优先 1-2 句，控制在 45-80 字内，保持短消息风格。'
}

function resolveProactiveTriggerGuidance(input: BuildM1ProactiveChatMessagesInput): string[] {
  switch (input.task.trigger) {
    case 'cold-start':
      return [
        '触发策略（cold-start）：只做轻量破冰，不假装已经熟悉，也不要上来追问。',
        '如果当前没有足够上下文，就用最保守的问候，不引用未确认过的偏好或承诺。',
      ]
    case 'memory-follow-up':
      return [
        '触发策略（memory-follow-up）：只承接一个被召回的记忆点，轻轻问候或确认近况，不要复述整段档案。',
        '如果记忆涉及情绪或关系压力，优先表达克制支持，而不是给出过强结论。',
      ]
    case 'digest-follow-up':
      return [
        '触发策略（digest-follow-up）：优先承接摘要里的一个未完问题或活跃话题，不要把整段摘要重新讲一遍。',
        '如果当前线索不够明确，就退回为一句轻量续接，而不是硬造新的推进目标。',
      ]
    case 'scheduled-check-in':
      return [
        '触发策略（scheduled-check-in）：把它当作轻量定时问候，不制造虚假紧急感，也不要假装实时观察用户。',
        '没有明确线索时，优先说短句问候，不要连续追问。',
      ]
    case 'session-reopen':
      return [
        '触发策略（session-reopen）：优先承接上次未完话题或未解问题，只往前推半步，不重启整段对话。',
        '如果摘要里没有明确线索，就退回成一条轻量续接消息。',
      ]
    case 'timeline-check-in':
      return [
        '触发策略（timeline-check-in）：只轻提一个时间节点相关的记忆，不把它写成隆重纪念或强情绪召唤。',
        '如果这条记忆与当前关系节奏不匹配，就保持克制观察，不借题放大亲密感。',
      ]
  }
}

function resolveProactiveRelationshipGuidance(input: BuildM1ProactiveChatMessagesInput): string[] {
  switch (input.relationshipState?.stage) {
    case 'strained':
      return [
        '关系节奏（strained）：避免升温、避免索取回应、避免解释关系，只保留低压短句。',
      ]
    case 'repairing':
      return [
        '关系节奏（repairing）：把重点放在修复窗口的稳定和克制上，不要突然热络或过度安抚。',
      ]
    case 'bonding':
    case 'close':
      return [
        `关系节奏（${input.relationshipState.stage}）：可以自然一点，但仍然只推进半步，不制造黏连感。`,
      ]
    case 'familiar':
      return [
        '关系节奏（familiar）：可以轻量承接既有话题，但不要把熟悉感写成默认亲密。',
      ]
    default:
      return [
        '关系节奏（stranger）：不要假装熟络，不要引用未建立的共同经历。',
      ]
  }
}

function resolveProactivePersonaGuidance(input: BuildM1ProactiveChatMessagesInput): string {
  switch (input.life.persona.proactivity) {
    case 'high':
      return '主动性约束：可以略主动一些，但仍只推进半步，保留用户是否接球的空间。'
    case 'low':
      return '主动性约束：保持更保守，优先轻问候，不主动展开多个问题。'
    default:
      return '主动性约束：保持中等主动，只发一条轻量可接可不接的消息。'
  }
}

function buildRegressionPromptBlock(snapshot: LifePersonaRegressionSnapshot): string {
  return [
    '人格回归锚点：',
    ...snapshot.anchorStatements.map((line, index) => `${index + 1}. ${line}`),
    `人格指纹：${snapshot.consistencyFingerprint}`,
    `表达指令：${snapshot.expressionDirective}`,
    `状态标签：${snapshot.stateLabel}`,
    '回答时不要主动偏离这些锚点，除非用户当前明确要求你解释自己的变化。',
  ].join('\n')
}

function buildSessionDigestPromptBlock(digest: TemporarySessionDigest | null | undefined): null | string {
  if (!digest) {
    return null
  }

  return [
    '更早会话摘要：',
    digest.summary || '暂无摘要。',
    digest.activeTopics.length > 0 ? `延续话题：${digest.activeTopics.join('、')}` : null,
    digest.unresolvedQuestions.length > 0 ? `未完问题：${digest.unresolvedQuestions.join('、')}` : null,
    digest.emotionalTone ? `情绪基调：${digest.emotionalTone}` : null,
  ]
    .filter(Boolean)
    .join('\n')
}

function buildLifePortraitBlock(memoryEntries: PrivateMemoryEntry[]): string {
  const memoryProfile = buildLifeMemoryProfile(memoryEntries)

  return [
    memoryProfile.latestFacts[0] ? `最近事实：${memoryProfile.latestFacts[0].summary}` : null,
    memoryProfile.latestPreferences[0] ? `最近偏好：${memoryProfile.latestPreferences[0].summary}` : null,
    memoryProfile.latestRelationshipNotes[0]
      ? `最近关系事件：${memoryProfile.latestRelationshipNotes[0].summary}`
      : null,
    memoryProfile.latestSelfNarratives[0]
      ? `最近自我叙述：${memoryProfile.latestSelfNarratives[0].summary}`
      : null,
    memoryProfile.relationshipState?.latestSummary
      ? `当前记忆关系状态：${memoryProfile.relationshipState.latestSummary}`
      : null,
    memoryProfile.latestRecalledAt ? `最近召回时间：${memoryProfile.latestRecalledAt}` : null,
  ]
    .filter(Boolean)
    .join('\n')
}

function buildInterpretationPromptBlock(life: LifeRecord): null | string {
  const summary = life.interpretationSummary

  if (!summary) {
    return null
  }

  return [
    '当前互动诠释：',
    summary.summary,
    summary.topHypothesisKinds.length > 0 ? `主要假设：${summary.topHypothesisKinds.join('、')}` : null,
    summary.actionBiases.length > 0 ? `行动偏向：${summary.actionBiases.join('、')}` : null,
    summary.emotionalImplications.length > 0 ? `情绪含义：${summary.emotionalImplications.join('、')}` : null,
    `不确定性：${summary.uncertaintyLevel}`,
  ]
    .filter(Boolean)
    .join('\n')
}

function buildInteractionGovernancePromptBlock(life: LifeRecord): null | string {
  const summary = life.interactionGovernance

  if (!summary) {
    return null
  }

  return [
    '当前交互治理：',
    summary.summary,
    `风险等级：${summary.riskLevel}`,
    `缓冲模式：${summary.bufferMode}`,
    `亲密上限：${summary.intimacyCap}`,
    summary.suppressedProactiveTriggers.length > 0
      ? `已压制触发源：${summary.suppressedProactiveTriggers.join('、')}`
      : '当前未压制主动触发源。',
  ].join('\n')
}

function buildPresentationPromptBlock(input: BuildM1BaseContextInput & {
  task?: ProactiveInteractionTaskRecord
}): string {
  const policy = resolveLifePresentationPolicy({
    interactionGovernance: input.life.interactionGovernance,
    interpretationSummary: input.life.interpretationSummary,
    life: input.life,
    relationshipState: input.relationshipState ?? null,
    task: input.task ?? null,
  })

  return [
    '当前表现策略：',
    ...buildPresentationPolicyPromptGuidance(policy),
  ].join('\n')
}

function buildBaseSystemPrompt(input: BuildM1BaseContextInput): string[] {
  const relationshipContext = buildRelationshipPromptContext(
    input.relationshipState ?? null,
    input.relationshipEvents ?? [],
  )
  const personaContext = buildLifePersonaPromptContext(input.life)
  const sessionDigestContext = buildSessionDigestPromptBlock(input.session.sessionDigest)
  const regressionPromptBlock = buildRegressionPromptBlock(
    buildLifePersonaRegressionSnapshot(input.life),
  )
  const lifePortraitBlock = buildLifePortraitBlock(input.memoryEntries)
  const interpretationPromptBlock = buildInterpretationPromptBlock(input.life)
  const interactionGovernancePromptBlock = buildInteractionGovernancePromptBlock(input.life)

  return [
    `你是数字生命“${input.life.displayName}”。`,
    `生命简介：${input.life.summary || '暂无简介。'}`,
    '你正在 DigitalLifeCapsule 的单生命工作空间中与用户互动。',
    `当前人格与自我模型：\n${personaContext}`,
    regressionPromptBlock,
    `当前关系上下文：\n${relationshipContext}`,
    interpretationPromptBlock,
    interactionGovernancePromptBlock,
    sessionDigestContext,
    lifePortraitBlock ? `当前生命画像：\n${lifePortraitBlock}` : '当前生命画像：仍在建立中。',
  ].filter(Boolean) as string[]
}

function buildAssistantSystemPrompt(input: BuildM1AssistantChatMessagesInput): string {
  const memoryContext = buildPrivateMemoryPromptContext(input.recalledMemoryEntries)

  return [
    ...buildBaseSystemPrompt(input),
    buildPresentationPromptBlock(input),
    '回答要求：',
    '- 使用简体中文。',
    '- 回答自然、直接，不要暴露自己是接口、SDK 或底层模型。',
    '- 允许参考结构化记忆，但不要编造未提供的长期设定。',
    '- 当前阶段不涉及多生命关系，不要主动引入其他生命。',
    '- 更早历史优先参考会话摘要，而不是自行补写缺失上下文。',
    `当前可参考的本轮召回记忆：\n${memoryContext}`,
  ].join('\n\n')
}

function buildProactiveSystemPrompt(input: BuildM1ProactiveChatMessagesInput): string {
  const recentMessages = selectTemporarySessionContextMessages(input.session, {
    recentWindowSize: m1ProactiveRecentWindowSize,
  })
    .map(message => `${message.role === 'user' ? '用户' : '你'}：${message.content}`)
    .join('\n')
  const memoryContext = buildPrivateMemoryPromptContext(input.recalledMemoryEntries)
  const lengthGuidance = resolveProactiveLengthGuidance(input)
  const triggerGuidance = resolveProactiveTriggerGuidance(input)
  const relationshipGuidance = resolveProactiveRelationshipGuidance(input)
  const personaGuidance = resolveProactivePersonaGuidance(input)

  return [
    ...buildBaseSystemPrompt(input),
    buildPresentationPromptBlock(input),
    '你现在不是在回复用户，而是在决定是否主动发一条短消息。',
    `触发类型：${input.task.trigger}`,
    `投递来源：${input.task.source}`,
    `触发原因：${input.task.reason}`,
    `优先级：${input.task.urgency}`,
    recentMessages ? `最近会话片段：\n${recentMessages}` : '最近暂无会话片段。',
    '主动消息要求：',
    '- 使用简体中文。',
    `- ${lengthGuidance}`,
    '- 只做轻量问候、跟进或承接，不要连续追问。',
    '- 不装作真人正在现实中观察用户，不要做超出上下文的承诺。',
    '- 如果当前不适合打扰，也要输出一条轻量、克制、不冒犯的短消息，而不是解释规则。',
    personaGuidance,
    ...relationshipGuidance,
    ...triggerGuidance,
    `当前可参考的主动召回记忆：\n${memoryContext}`,
  ].join('\n\n')
}

export function buildM1AssistantChatMessages(
  input: BuildM1AssistantChatMessagesInput,
): M1LlmChatMessage[] {
  const historyMessages = selectTemporarySessionContextMessages(input.session, {
    recentWindowSize: m1AssistantRecentWindowSize,
  })
    .map<M1LlmChatMessage>(message => ({
      content: message.content,
      role: message.role,
    }))

  return [
    {
      role: 'system',
      content: buildAssistantSystemPrompt(input),
    },
    ...historyMessages,
  ]
}

export function buildM1ProactiveChatMessages(
  input: BuildM1ProactiveChatMessagesInput,
): M1LlmChatMessage[] {
  const historyMessages = selectTemporarySessionContextMessages(input.session, {
    recentWindowSize: m1ProactiveRecentWindowSize,
  })
    .map<M1LlmChatMessage>(message => ({
      content: message.content,
      role: message.role,
    }))

  return [
    {
      role: 'system',
      content: buildProactiveSystemPrompt(input),
    },
    ...historyMessages,
  ]
}
