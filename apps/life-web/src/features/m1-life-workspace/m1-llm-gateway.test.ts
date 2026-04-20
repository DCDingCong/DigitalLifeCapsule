import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resolveChatCompletionsUrl, streamM1LlmChat } from './m1-llm-gateway'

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

describe('m1 llm gateway', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('normalizes chat completion urls', () => {
    expect(resolveChatCompletionsUrl('https://example.test/v1/'))
      .toContain('/chat/completions')
  })

  it('tracks tail snapshots and completion status', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(buildSseResponse([
      'data: {"choices":[{"delta":{"content":"A"},"finish_reason":null}]}\n\n',
      'data: {"choices":[{"delta":{"content":"B"},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ])) as typeof fetch

    const result = await streamM1LlmChat({
      apiKey: 'test-key',
      baseUrl: 'https://example.test/v1',
      messages: [{ content: 'hello', role: 'user' }],
      model: 'test-model',
      temperature: 0.7,
    })

    expect(result.content).toBe('AB')
    expect(result.finishReason).toBe('stop')
    expect(result.receivedDoneSignal).toBe(true)
    expect(result.tailSnapshot).toContain('[DONE]')
  })

  it('returns interrupted status when the stream closes before done', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(buildSseResponse([
      'data: {"choices":[{"delta":{"content":"partial"},"finish_reason":null}]}\n\n',
    ])) as typeof fetch

    const result = await streamM1LlmChat({
      apiKey: 'test-key',
      baseUrl: 'https://example.test/v1',
      messages: [{ content: 'hello', role: 'user' }],
      model: 'test-model',
      temperature: 0.7,
    })

    expect(result.status).toBe('interrupted')
    expect(result.content).toBe('partial')
    expect(result.interruptionReason).toContain('完成信号')
  })

  it('omits the authorization header when the gateway config does not provide a token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(buildSseResponse([
      'data: {"choices":[{"delta":{"content":"gateway"},"finish_reason":"stop"}]}\n\n',
      'data: [DONE]\n\n',
    ]))
    globalThis.fetch = fetchMock as typeof fetch

    await streamM1LlmChat({
      apiKey: null,
      baseUrl: '/api/m1',
      messages: [{ content: 'hello', role: 'user' }],
      model: 'gateway-model',
      temperature: 0.7,
    })

    expect(fetchMock).toHaveBeenCalled()
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({
      'Content-Type': 'application/json',
    })
  })
})
