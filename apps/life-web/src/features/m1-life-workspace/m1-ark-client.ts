import type {
  LifeRecord,
  ProactiveInteractionTaskRecord,
  TemporarySessionMessage,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { PrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRecord,
  RelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'
import type { M1LlmStreamResult } from './m1-llm-gateway'

import {
  createTemporarySessionMessage,
} from '@digital-life-capsule/life-core'

import { streamM1LlmChat } from './m1-llm-gateway'
import { readM1ModelConfig } from './m1-model-config'
import {
  buildM1AssistantChatMessages,
  buildM1ProactiveChatMessages,
} from './m1-session-context'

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
  recalledMemoryEntries: PrivateMemoryEntry[]
  relationshipEvents?: RelationshipEventRecord[]
  relationshipState?: RelationshipStateRecord | null
  session: TemporarySessionRecord
  task: ProactiveInteractionTaskRecord
  onDelta?: (partialContent: string, delta: string) => void
}

export type M1ArkAssistantStreamResult = M1LlmStreamResult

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
    messages: buildM1AssistantChatMessages({
      life: input.life,
      memoryEntries: input.memoryEntries,
      recalledMemoryEntries: input.recalledMemoryEntries,
      relationshipEvents: input.relationshipEvents ?? [],
      relationshipState: input.relationshipState ?? null,
      session: input.session,
    }),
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
    messages: buildM1ProactiveChatMessages({
      life: input.life,
      memoryEntries: input.memoryEntries,
      recalledMemoryEntries: input.recalledMemoryEntries,
      relationshipEvents: input.relationshipEvents ?? [],
      relationshipState: input.relationshipState ?? null,
      session: input.session,
      task: input.task,
    }),
    model: config.model,
    onDelta: input.onDelta,
    temperature: Math.max(0.4, config.temperature - 0.1),
  })
}
