export interface M1LlmChatMessage {
  content: string
  role: 'assistant' | 'system' | 'user'
}

export type M1LlmStreamStatus = 'completed' | 'interrupted'

export interface M1LlmStreamResult {
  content: string
  finishReason: null | string
  interruptionReason: null | string
  lastEventAt: null | string
  receivedDoneSignal: boolean
  status: M1LlmStreamStatus
  tailSnapshot: string
}

export interface StreamM1LlmChatInput {
  apiKey?: null | string
  baseUrl: string
  messages: M1LlmChatMessage[]
  model: string
  onDelta?: (partialContent: string, delta: string) => void
  temperature: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
}

export function resolveChatCompletionsUrl(baseUrl: string): string {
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

function extractAssistantFinishReason(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.choices) || payload.choices.length === 0) {
    return null
  }

  const firstChoice = payload.choices[0]

  return isRecord(firstChoice) && typeof firstChoice.finish_reason === 'string'
    ? firstChoice.finish_reason
    : null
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

function appendTailSnapshot(currentTail: string, nextChunk: string, maxLength = 2048): string {
  const nextTail = `${currentTail}${nextChunk}`

  return nextTail.length <= maxLength
    ? nextTail
    : nextTail.slice(nextTail.length - maxLength)
}

export async function streamM1LlmChat(
  input: StreamM1LlmChatInput,
): Promise<M1LlmStreamResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }

  if (input.apiKey) {
    headers.Authorization = `Bearer ${input.apiKey}`
  }

  const response = await fetch(resolveChatCompletionsUrl(input.baseUrl), {
    body: JSON.stringify({
      messages: input.messages,
      model: input.model,
      stream: true,
      temperature: input.temperature,
    }),
    headers,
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
  let finishReason: null | string = null
  let interruptionReason: null | string = null
  let lastEventAt: null | string = null
  let receivedDoneSignal = false
  let tailSnapshot = ''

  const consumePayloadText = (payloadText: string) => {
    tailSnapshot = appendTailSnapshot(tailSnapshot, `${payloadText}\n`)

    if (payloadText === '[DONE]') {
      receivedDoneSignal = true
      lastEventAt = new Date().toISOString()
      return
    }

    const payload = JSON.parse(payloadText) as unknown
    const deltaContent = extractAssistantDeltaContent(payload)
    const nextFinishReason = extractAssistantFinishReason(payload)

    if (nextFinishReason) {
      finishReason = nextFinishReason
    }

    if (!deltaContent) {
      return
    }

    aggregatedContent += deltaContent
    lastEventAt = new Date().toISOString()
    input.onDelta?.(aggregatedContent, deltaContent)
  }

  const buildResult = (
    status: M1LlmStreamStatus,
    reason: null | string = interruptionReason,
  ): M1LlmStreamResult => ({
    content: aggregatedContent,
    finishReason,
    interruptionReason: status === 'interrupted' ? reason : null,
    lastEventAt,
    receivedDoneSignal,
    status,
    tailSnapshot: tailSnapshot.trim(),
  })

  try {
    while (true) {
      const { done, value } = await reader.read()

      if (done) {
        buffer += decoder.decode()
        break
      }

      const decodedChunk = decoder.decode(value, { stream: true })
      tailSnapshot = appendTailSnapshot(tailSnapshot, decodedChunk)
      buffer += decodedChunk
      const { events, remaining } = extractSseDataBlocks(buffer)
      buffer = remaining

      for (const eventBlock of events) {
        const payloads = extractSsePayloads(eventBlock)

        for (const payloadText of payloads) {
          consumePayloadText(payloadText)
        }
      }
    }
  }
  catch (error) {
    interruptionReason = error instanceof Error ? error.message : '流式连接已中断。'

    if (aggregatedContent.trim()) {
      return buildResult('interrupted', interruptionReason)
    }

    throw error
  }

  for (const payloadText of extractSsePayloads(buffer)) {
    consumePayloadText(payloadText)
  }

  if (!aggregatedContent.trim()) {
    throw new Error('模型返回内容为空。')
  }

  if (!receivedDoneSignal) {
    interruptionReason = '流在返回完成信号前结束，已保留已生成内容。'
    return buildResult('interrupted', interruptionReason)
  }

  return buildResult('completed', null)
}
