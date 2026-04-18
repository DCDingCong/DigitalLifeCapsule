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

/**
 * 会话工作台在普通回复模式下保留的最新原始消息窗口大小。
 *
 * Use when:
 * - 需要限制模型输入中的原始历史条数
 * - 让更早历史改由会话摘要和记忆接力承担
 */
export const m1AssistantRecentWindowSize = 8

/**
 * 会话工作台在主动消息模式下保留的最新原始消息窗口大小。
 *
 * Use when:
 * - 主动消息只需要轻量参考最近对话节奏
 * - 避免主动触达把过长历史重新塞回模型
 */
export const m1ProactiveRecentWindowSize = 4

interface BuildM1BaseContextInput {
  life: LifeRecord
  memoryEntries: PrivateMemoryEntry[]
  relationshipEvents?: RelationshipEventRecord[]
  relationshipState?: RelationshipStateRecord | null
  session: TemporarySessionRecord
}

/**
 * 普通回复模式下的上下文组装输入。
 *
 * Use when:
 * - 当前轮是用户主动发起的正常会话回复
 * - 需要把人格、关系、摘要、召回记忆和最近窗口统一装配进模型
 */
export interface BuildM1AssistantChatMessagesInput extends BuildM1BaseContextInput {
  recalledMemoryEntries: PrivateMemoryEntry[]
}

/**
 * 主动消息模式下的上下文组装输入。
 *
 * Use when:
 * - 当前轮是调度器决定投递的主动消息
 * - 需要在不打断当前会话的前提下，生成一条克制的主动触达内容
 */
export interface BuildM1ProactiveChatMessagesInput extends BuildM1BaseContextInput {
  recalledMemoryEntries: PrivateMemoryEntry[]
  task: ProactiveInteractionTaskRecord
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
      ? `最近自我叙事：${memoryProfile.latestSelfNarratives[0].summary}`
      : null,
    memoryProfile.relationshipState?.latestSummary
      ? `当前记忆关系状态：${memoryProfile.relationshipState.latestSummary}`
      : null,
    memoryProfile.latestRecalledAt ? `最近召回时间：${memoryProfile.latestRecalledAt}` : null,
  ]
    .filter(Boolean)
    .join('\n')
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

  return [
    `你是数字生命“${input.life.displayName}”。`,
    `生命简介：${input.life.summary || '暂无简介。'}`,
    '你正在 DigitalLifeCapsule 的单生命工作空间中与用户互动。',
    `当前人格与自我模型：\n${personaContext}`,
    regressionPromptBlock,
    `当前关系上下文：\n${relationshipContext}`,
    sessionDigestContext,
    lifePortraitBlock ? `当前生命画像：\n${lifePortraitBlock}` : '当前生命画像：仍在建立中。',
  ].filter(Boolean) as string[]
}

function buildAssistantSystemPrompt(input: BuildM1AssistantChatMessagesInput): string {
  const memoryContext = buildPrivateMemoryPromptContext(input.recalledMemoryEntries)

  return [
    ...buildBaseSystemPrompt(input),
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

  return [
    ...buildBaseSystemPrompt(input),
    '你现在不是在回复用户，而是在决定是否主动发一条短消息。',
    `触发类型：${input.task.trigger}`,
    `投递来源：${input.task.source}`,
    `触发原因：${input.task.reason}`,
    `优先级：${input.task.urgency}`,
    recentMessages ? `最近会话片段：\n${recentMessages}` : '最近暂无会话片段。',
    '主动消息要求：',
    '- 使用简体中文。',
    '- 保持短消息风格，优先 1 到 2 段，总长度控制在 90 字以内。',
    '- 只做轻量问候、跟进或承接，不要连续追问。',
    '- 不装作真人正在现实中观察用户，不要做超出上下文的承诺。',
    '- 如果当前不适合打扰，也要输出一条轻量、克制、不冒犯的短消息，而不是解释规则。',
    `当前可参考的主动召回记忆：\n${memoryContext}`,
  ].join('\n\n')
}

/**
 * 组装普通回复模式的模型输入。
 *
 * Use when:
 * - 单生命会话需要以“最近窗口 + 会话摘要 + 召回记忆 + 人格/关系状态”进入模型
 * - 想把上下文预算逻辑集中在一个地方，避免散落在 store 和客户端里
 *
 * Expects:
 * - `session` 已包含当前轮请求前的最新用户消息
 *
 * Returns:
 * - 适合直接传给流式网关的消息数组
 */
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

/**
 * 组装主动消息模式的模型输入。
 *
 * Use when:
 * - 主动调度器已经决定投递一条主动消息
 * - 需要以更小的原始窗口和更克制的系统指令生成主动内容
 *
 * Expects:
 * - `task` 为当前待投递的主动任务
 *
 * Returns:
 * - 适合直接传给流式网关的消息数组
 */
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
