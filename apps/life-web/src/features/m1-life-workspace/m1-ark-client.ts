import type {
  LifePersonaRegressionSnapshot,
  LifeRecord,
  ProactiveInteractionTaskRecord,
  TemporarySessionDigest,
  TemporarySessionMessage,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { PrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRecord,
  RelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'
import type { M1LlmChatMessage, M1LlmStreamResult } from './m1-llm-gateway'

import {
  buildLifePersonaPromptContext,
  buildLifePersonaRegressionSnapshot,
  createTemporarySessionMessage,
  selectTemporarySessionContextMessages,
} from '@digital-life-capsule/life-core'
import {
  buildLifeMemoryProfile,
  buildPrivateMemoryPromptContext,
} from '@digital-life-capsule/life-memory'
import { buildRelationshipPromptContext } from '@digital-life-capsule/life-relationship'

import { streamM1LlmChat } from './m1-llm-gateway'
import { readM1ModelConfig } from './m1-model-config'

interface CreateM1ArkAssistantReplyInput {
  life: LifeRecord
  memoryEntries: PrivateMemoryEntry[]
  recalledMemoryEntries: PrivateMemoryEntry[]
  relationshipEvents?: RelationshipEventRecord[]
  relationshipState?: RelationshipStateRecord | null
  session: TemporarySessionRecord
}

interface StreamM1ArkAssistantReplyInput extends CreateM1ArkAssistantReplyInput {
  onDelta?: (partialContent: string, delta: string) => void
}

interface StreamM1ArkProactiveReplyInput {
  life: LifeRecord
  memoryEntries: PrivateMemoryEntry[]
  relationshipEvents?: RelationshipEventRecord[]
  relationshipState?: RelationshipStateRecord | null
  session: TemporarySessionRecord
  task: ProactiveInteractionTaskRecord
  onDelta?: (partialContent: string, delta: string) => void
}

export type M1ArkAssistantStreamResult = M1LlmStreamResult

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

function buildSessionDigestPromptBlock(digest: TemporarySessionDigest | null | undefined): string | null {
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

function buildBaseSystemPrompt(
  life: LifeRecord,
  memoryEntries: PrivateMemoryEntry[],
  session: TemporarySessionRecord,
  relationshipState: RelationshipStateRecord | null,
  relationshipEvents: RelationshipEventRecord[],
): string[] {
  const relationshipContext = buildRelationshipPromptContext(relationshipState, relationshipEvents)
  const personaContext = buildLifePersonaPromptContext(life)
  const sessionDigestContext = buildSessionDigestPromptBlock(session.sessionDigest)
  const regressionPromptBlock = buildRegressionPromptBlock(
    buildLifePersonaRegressionSnapshot(life),
  )
  const lifePortraitBlock = buildLifePortraitBlock(memoryEntries)

  return [
    `你是数字生命“${life.displayName}”。`,
    `生命简介：${life.summary || '暂无简介。'}`,
    '你正在 DigitalLifeCapsule 的单生命工作空间中与用户互动。',
    `当前人格与自我模型：\n${personaContext}`,
    regressionPromptBlock,
    `当前关系上下文：\n${relationshipContext}`,
    sessionDigestContext,
    lifePortraitBlock ? `当前生命画像：\n${lifePortraitBlock}` : '当前生命画像：仍在建立中。',
  ].filter(Boolean) as string[]
}

function buildAssistantSystemPrompt(
  life: LifeRecord,
  memoryEntries: PrivateMemoryEntry[],
  recalledMemoryEntries: PrivateMemoryEntry[],
  session: TemporarySessionRecord,
  relationshipState: RelationshipStateRecord | null = null,
  relationshipEvents: RelationshipEventRecord[] = [],
): string {
  const memoryContext = buildPrivateMemoryPromptContext(recalledMemoryEntries)

  return [
    ...buildBaseSystemPrompt(
      life,
      memoryEntries,
      session,
      relationshipState,
      relationshipEvents,
    ),
    '回答要求：',
    '- 使用简体中文。',
    '- 回答自然、直接，不要暴露自己是接口、SDK 或底层模型。',
    '- 允许参考结构化记忆，但不要编造未提供的长期设定。',
    '- 当前阶段不涉及多生命关系，不要主动引入其他生命。',
    '- 更早历史优先参考会话摘要，而不是自行补写缺失上下文。',
    `当前可参考的本轮召回记忆：\n${memoryContext}`,
  ].join('\n\n')
}

function buildProactiveSystemPrompt(
  life: LifeRecord,
  memoryEntries: PrivateMemoryEntry[],
  session: TemporarySessionRecord,
  task: ProactiveInteractionTaskRecord,
  relationshipState: RelationshipStateRecord | null = null,
  relationshipEvents: RelationshipEventRecord[] = [],
): string {
  const recentMessages = selectTemporarySessionContextMessages(session, {
    recentWindowSize: 4,
  })
    .map(message => `${message.role === 'user' ? '用户' : '你'}：${message.content}`)
    .join('\n')

  return [
    ...buildBaseSystemPrompt(
      life,
      memoryEntries,
      session,
      relationshipState,
      relationshipEvents,
    ),
    '你现在不是在回复用户，而是在决定是否主动发一条短消息。',
    `触发类型：${task.trigger}`,
    `投递来源：${task.source}`,
    `触发原因：${task.reason}`,
    `优先级：${task.urgency}`,
    recentMessages ? `最近会话片段：\n${recentMessages}` : '最近暂无会话片段。',
    '主动消息要求：',
    '- 使用简体中文。',
    '- 保持短消息风格，优先 1 到 2 段，总长度控制在 90 字以内。',
    '- 只做轻量问候、跟进或承接，不要连续追问。',
    '- 不装作真人正在现实中观察用户，不要做超出上下文的承诺。',
    '- 如果当前不适合打扰，也要输出一条轻量、克制、不冒犯的短消息，而不是解释规则。',
  ].join('\n\n')
}

function buildAssistantChatMessages(
  life: LifeRecord,
  session: TemporarySessionRecord,
  memoryEntries: PrivateMemoryEntry[],
  recalledMemoryEntries: PrivateMemoryEntry[],
  relationshipState: RelationshipStateRecord | null = null,
  relationshipEvents: RelationshipEventRecord[] = [],
): M1LlmChatMessage[] {
  const historyMessages = selectTemporarySessionContextMessages(session, {
    recentWindowSize: 8,
  })
    .map<M1LlmChatMessage>(message => ({
      content: message.content,
      role: message.role,
    }))

  return [
    {
      role: 'system',
      content: buildAssistantSystemPrompt(
        life,
        memoryEntries,
        recalledMemoryEntries,
        session,
        relationshipState,
        relationshipEvents,
      ),
    },
    ...historyMessages,
  ]
}

function buildProactiveChatMessages(
  life: LifeRecord,
  session: TemporarySessionRecord,
  memoryEntries: PrivateMemoryEntry[],
  task: ProactiveInteractionTaskRecord,
  relationshipState: RelationshipStateRecord | null = null,
  relationshipEvents: RelationshipEventRecord[] = [],
): M1LlmChatMessage[] {
  const historyMessages = selectTemporarySessionContextMessages(session, {
    recentWindowSize: 4,
  })
    .map<M1LlmChatMessage>(message => ({
      content: message.content,
      role: message.role,
    }))

  return [
    {
      role: 'system',
      content: buildProactiveSystemPrompt(
        life,
        memoryEntries,
        session,
        task,
        relationshipState,
        relationshipEvents,
      ),
    },
    ...historyMessages,
  ]
}

export async function createM1ArkAssistantReply(
  input: CreateM1ArkAssistantReplyInput,
): Promise<TemporarySessionMessage> {
  const result = await streamM1ArkAssistantReply(input)

  return createTemporarySessionMessage({
    content: result.content,
    role: 'assistant',
  })
}

export async function streamM1ArkAssistantReply(
  input: StreamM1ArkAssistantReplyInput,
): Promise<M1ArkAssistantStreamResult> {
  const config = readM1ModelConfig()

  return streamM1LlmChat({
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
    messages: buildAssistantChatMessages(
      input.life,
      input.session,
      input.memoryEntries,
      input.recalledMemoryEntries,
      input.relationshipState ?? null,
      input.relationshipEvents ?? [],
    ),
    model: config.model,
    onDelta: input.onDelta,
    temperature: config.temperature,
  })
}

export async function streamM1ArkProactiveReply(
  input: StreamM1ArkProactiveReplyInput,
): Promise<M1ArkAssistantStreamResult> {
  const config = readM1ModelConfig()

  return streamM1LlmChat({
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
    messages: buildProactiveChatMessages(
      input.life,
      input.session,
      input.memoryEntries,
      input.task,
      input.relationshipState ?? null,
      input.relationshipEvents ?? [],
    ),
    model: config.model,
    onDelta: input.onDelta,
    temperature: Math.max(0.4, config.temperature - 0.1),
  })
}
