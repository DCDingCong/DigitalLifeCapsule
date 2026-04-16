import type {
  LifePersonaRegressionSnapshot,
  LifeRecord,
  TemporarySessionDigest,
  TemporarySessionMessage,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { PrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRecord,
  RelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'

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

import { readM1ModelConfig } from './m1-model-config'

interface ArkChatMessage {
  content: string
  role: 'assistant' | 'system' | 'user'
}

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Normalizes model base URLs by removing the trailing slash.
 *
 * Before:
 * - "https://example.com/api/"
 *
 * After:
 * - "https://example.com/api"
 */
function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
}

/**
 * Resolves the chat-completions URL for the current runtime.
 *
 * Before:
 * - dev browser directly uses `https://ark.cn-beijing.volces.com/api/coding/v3`
 *
 * After:
 * - dev browser uses local proxy path `/api/coding/v3/chat/completions`
 * - production keeps the remote URL
 */
function resolveChatCompletionsUrl(baseUrl: string): string {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl)

  if (!import.meta.env.DEV) {
    return `${normalizedBaseUrl}/chat/completions`
  }

  try {
    const targetUrl = new URL(normalizedBaseUrl)
    return `${targetUrl.pathname}/chat/completions`
  }
  catch {
    return `${normalizedBaseUrl}/chat/completions`
  }
}

function extractRemoteErrorMessage(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null
  }

  const error = payload.error

  if (!isRecord(error)) {
    return null
  }

  return typeof error.message === 'string' ? error.message : null
}

/**
 * Extracts text from OpenAI-compatible content structures.
 *
 * Before:
 * - "纯文本"
 * - [{ type: "text", text: "分段文本" }]
 *
 * After:
 * - "纯文本"
 * - "分段文本"
 */
function extractTextContent(content: unknown): string | null {
  if (typeof content === 'string') {
    return content.trim() || null
  }

  if (!Array.isArray(content)) {
    return null
  }

  const textParts = content.flatMap((item) => {
    if (!isRecord(item)) {
      return []
    }

    return typeof item.text === 'string' && item.text.trim()
      ? [item.text.trim()]
      : []
  })

  if (textParts.length === 0) {
    return null
  }

  return textParts.join('\n')
}

function extractAssistantDeltaContent(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.choices) || payload.choices.length === 0) {
    return null
  }

  const firstChoice = payload.choices[0]

  if (!isRecord(firstChoice) || !isRecord(firstChoice.delta)) {
    return null
  }

  return extractTextContent(firstChoice.delta.content)
}

function extractSseDataBlocks(buffer: string): { events: string[], remaining: string } {
  const normalizedBuffer = buffer.replace(/\r\n/g, '\n')
  const events: string[] = []
  let currentBuffer = normalizedBuffer
  let separatorIndex = currentBuffer.indexOf('\n\n')

  while (separatorIndex >= 0) {
    events.push(currentBuffer.slice(0, separatorIndex))
    currentBuffer = currentBuffer.slice(separatorIndex + 2)
    separatorIndex = currentBuffer.indexOf('\n\n')
  }

  return {
    events,
    remaining: currentBuffer,
  }
}

function extractSsePayloads(eventBlock: string): string[] {
  return eventBlock
    .split('\n')
    .filter(line => line.startsWith('data:'))
    .map(line => line.slice(5).trim())
    .filter(Boolean)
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

function buildSessionDigestPromptBlock(digest: TemporarySessionDigest | null | undefined): string | null {
  if (!digest) {
    return null
  }

  return [
    '更早会话摘要：',
    digest.summary || '暂无摘要。',
    digest.activeTopics.length > 0 ? `延续话题：${digest.activeTopics.join('；')}` : null,
    digest.unresolvedQuestions.length > 0 ? `未完问题：${digest.unresolvedQuestions.join('；')}` : null,
    digest.emotionalTone ? `情绪基调：${digest.emotionalTone}` : null,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * Builds the system prompt for the current life record.
 *
 * Use when:
 * - Structured memory, persona constraints, self-model, and regression anchors need to be combined into one stable prompt
 * - Single-life relationship state should influence wording and pacing without introducing multi-life concepts
 */
function buildSystemPrompt(
  life: LifeRecord,
  memoryEntries: PrivateMemoryEntry[],
  recalledMemoryEntries: PrivateMemoryEntry[],
  session: TemporarySessionRecord,
  relationshipState: RelationshipStateRecord | null = null,
  relationshipEvents: RelationshipEventRecord[] = [],
): string {
  const memoryProfile = buildLifeMemoryProfile(memoryEntries)
  const memoryContext = buildPrivateMemoryPromptContext(recalledMemoryEntries)
  const relationshipContext = buildRelationshipPromptContext(relationshipState, relationshipEvents)
  const personaContext = buildLifePersonaPromptContext(life)
  const sessionDigestContext = buildSessionDigestPromptBlock(session.sessionDigest)
  const regressionPromptBlock = buildRegressionPromptBlock(
    buildLifePersonaRegressionSnapshot(life),
  )

  const profileContext = [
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

  return [
    `你是数字生命“${life.displayName}”。`,
    `生命简介：${life.summary || '暂无简介。'}`,
    '你正在 DigitalLifeCapsule 的单生命工作空间中与用户对话。',
    `当前人格与自我模型：\n${personaContext}`,
    regressionPromptBlock,
    '回答要求：',
    '- 使用简体中文。',
    '- 回答自然、直接，不要暴露自己是接口、SDK 或底层模型。',
    '- 允许参考结构化记忆，但不要编造未提供的长期设定。',
    '- 当前阶段不涉及多生命关系，不要主动引入其他生命。',
    '- 更早历史优先参考会话摘要，而不是自行补写缺失上下文。',
    `当前关系上下文：\n${relationshipContext}`,
    sessionDigestContext,
    profileContext ? `当前生命画像：\n${profileContext}` : '当前生命画像：仍在建立中。',
    `当前可参考的本轮召回记忆：\n${memoryContext}`,
  ].join('\n\n')
}

/**
 * Builds OpenAI-compatible chat messages for the current request.
 *
 * Use when:
 * - System prompt and chat history should be merged into one `chat/completions` payload
 */
function buildArkChatMessages(
  life: LifeRecord,
  session: TemporarySessionRecord,
  memoryEntries: PrivateMemoryEntry[],
  recalledMemoryEntries: PrivateMemoryEntry[],
  relationshipState: RelationshipStateRecord | null = null,
  relationshipEvents: RelationshipEventRecord[] = [],
): ArkChatMessage[] {
  const historyMessages = selectTemporarySessionContextMessages(session, {
    recentWindowSize: 8,
  })
    .map<ArkChatMessage>(message => ({
      content: message.content,
      role: message.role,
    }))

  return [
    {
      role: 'system',
      content: buildSystemPrompt(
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

/**
 * Requests a complete assistant reply and wraps it as a session message.
 *
 * Use when:
 * - Callers still expect a one-shot `TemporarySessionMessage`
 * - The underlying implementation can still use streaming internally
 */
export async function createM1ArkAssistantReply(
  input: CreateM1ArkAssistantReplyInput,
): Promise<TemporarySessionMessage> {
  const content = await streamM1ArkAssistantReply(input)

  return createTemporarySessionMessage({
    content,
    role: 'assistant',
  })
}

/**
 * Streams assistant reply chunks from Ark and reports partial text in real time.
 *
 * Use when:
 * - The page should display assistant output while the model is still generating
 * - Existing chat-completions integration should move from one-shot JSON to SSE streaming
 *
 * Expects:
 * - The current runtime can access the Ark OpenAI-compatible endpoint
 *
 * Returns:
 * - The final assistant reply text after the stream completes
 */
export async function streamM1ArkAssistantReply(
  input: StreamM1ArkAssistantReplyInput,
): Promise<string> {
  const config = readM1ModelConfig()
  const response = await fetch(resolveChatCompletionsUrl(config.baseUrl), {
    body: JSON.stringify({
      messages: buildArkChatMessages(
        input.life,
        input.session,
        input.memoryEntries,
        input.recalledMemoryEntries,
        input.relationshipState ?? null,
        input.relationshipEvents ?? [],
      ),
      model: config.model,
      stream: true,
      temperature: config.temperature,
    }),
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
  })

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const remoteErrorMessage = extractRemoteErrorMessage(payload)

    throw new Error(
      remoteErrorMessage
        ? `模型请求失败：${remoteErrorMessage}`
        : `模型请求失败：HTTP 状态码 ${response.status}。`,
    )
  }

  if (!response.body) {
    throw new Error('模型请求失败，流式响应体为空。')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let aggregatedContent = ''

  while (true) {
    const { done, value } = await reader.read()

    if (done) {
      buffer += decoder.decode()
      break
    }

    buffer += decoder.decode(value, { stream: true })
    const { events, remaining } = extractSseDataBlocks(buffer)
    buffer = remaining

    for (const eventBlock of events) {
      const payloads = extractSsePayloads(eventBlock)

      for (const payloadText of payloads) {
        if (payloadText === '[DONE]') {
          continue
        }

        const payload = JSON.parse(payloadText) as unknown
        const deltaContent = extractAssistantDeltaContent(payload)

        if (!deltaContent) {
          continue
        }

        aggregatedContent += deltaContent
        input.onDelta?.(aggregatedContent, deltaContent)
      }
    }
  }

  for (const payloadText of extractSsePayloads(buffer)) {
    if (payloadText === '[DONE]') {
      continue
    }

    const payload = JSON.parse(payloadText) as unknown
    const deltaContent = extractAssistantDeltaContent(payload)

    if (!deltaContent) {
      continue
    }

    aggregatedContent += deltaContent
    input.onDelta?.(aggregatedContent, deltaContent)
  }

  if (!aggregatedContent.trim()) {
    throw new Error('模型返回内容为空。')
  }

  return aggregatedContent
}
