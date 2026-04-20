import {
  createLifeRecord,
  createProactiveInteractionTask,
  createTemporarySessionMessage,
  createTemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import { createPrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  streamM1ArkAssistantReply,
  streamM1ArkProactiveReply,
} from './m1-ark-client'

vi.mock('./m1-model-config', () => ({
  readM1ModelConfig: () => ({
    apiKey: 'test-key',
    baseUrl: 'https://example.test/v1',
    model: 'test-model',
    temperature: 0.7,
    transport: 'direct',
  }),
}))

function buildSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk))
      }

      controller.close()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
    },
    status: 200,
  })
}

describe('m1 ark client', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('returns a completed stream result after receiving a done signal', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(buildSseResponse([
      'data: {"choices":[{"delta":{"content":"你好"},"finish_reason":null}]}\n\n',
      'data: {"choices":[{"delta":{"content":"，世界"},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])) as typeof fetch

    const life = createLifeRecord({
      displayName: 'Airi',
      summary: '用于测试流式结果',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })
    session.messages.push(createTemporarySessionMessage({
      content: '你好',
      role: 'user',
    }))

    const result = await streamM1ArkAssistantReply({
      life,
      memoryEntries: [],
      recalledMemoryEntries: [],
      session,
    })

    expect(result.status).toBe('completed')
    expect(result.content).toBe('你好，世界')
    expect(result.finishReason).toBe('stop')
    expect(result.receivedDoneSignal).toBe(true)
    expect(result.tailSnapshot).toContain('[DONE]')
  })

  it('returns an interrupted result when the stream ends without a done signal', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(buildSseResponse([
      'data: {"choices":[{"delta":{"content":"先保留这一段"},"finish_reason":null}]}\n\n',
    ])) as typeof fetch

    const life = createLifeRecord({
      displayName: 'Airi',
      summary: '用于测试流尾跟踪',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })
    session.messages.push(createTemporarySessionMessage({
      content: '继续说',
      role: 'user',
    }))

    const result = await streamM1ArkAssistantReply({
      life,
      memoryEntries: [],
      recalledMemoryEntries: [],
      session,
    })

    expect(result.status).toBe('interrupted')
    expect(result.content).toBe('先保留这一段')
    expect(result.receivedDoneSignal).toBe(false)
    expect(result.interruptionReason).toContain('完成信号前结束')
  })

  it('builds a proactive request with trigger context', async () => {
    const fetchMock = vi.fn().mockResolvedValue(buildSseResponse([
      'data: {"choices":[{"delta":{"content":"今天过得还顺吗？"},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ]))
    globalThis.fetch = fetchMock as typeof fetch

    const life = createLifeRecord({
      displayName: 'Airi',
      summary: '用于测试主动消息生成',
    })
    const session = createTemporarySessionRecord({
      lifeId: life.lifeId,
      workspaceId: life.workspaceId,
    })
    session.messages.push(createTemporarySessionMessage({
      content: '昨晚睡得不太好。',
      role: 'user',
    }))

    const task = createProactiveInteractionTask({
      lifeId: life.lifeId,
      reason: '固定时段检查到用户今天还没有来过。',
      source: 'scheduled',
      trigger: 'scheduled-check-in',
    })
    const recalledMemoryEntry = createPrivateMemoryEntry({
      content: '关系触发：用户上次提到昨晚失眠。\n生命回应：这次可以先轻轻问候一下。',
      importanceScore: 4,
      kind: 'relationship',
      lifeId: life.lifeId,
      retention: 'long-term',
      summary: '用户上次提到昨晚失眠',
    })

    const result = await streamM1ArkProactiveReply({
      life,
      memoryEntries: [recalledMemoryEntry],
      recalledMemoryEntries: [recalledMemoryEntry],
      session,
      task,
    })

    const requestPayload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))

    expect(result.status).toBe('completed')
    expect(requestPayload.messages[0].content).toContain('触发原因：固定时段检查到用户今天还没有来过。')
    expect(requestPayload.messages[0].content).toContain('你现在不是在回复用户，而是在决定是否主动发一条短消息。')
    expect(requestPayload.messages[0].content).toContain('当前可参考的主动召回记忆')
  })
})
