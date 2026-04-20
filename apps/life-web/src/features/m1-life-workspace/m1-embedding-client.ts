import type { M1EmbeddingConfig } from './m1-model-config'

import { readM1EmbeddingConfig } from './m1-model-config'

/**
 * 单次 embedding 请求输入。
 *
 * Use when:
 * - 需要批量把查询文本或结构化记忆文本转成向量
 * - 希望复用 OpenAI 兼容的 `/embeddings` 协议
 *
 * Expects:
 * - `inputs` 至少包含一条非空文本
 *
 * Returns:
 * - embedding 请求输入对象
 */
export interface M1EmbeddingRequestInput {
  inputs: string[]
}

/**
 * embedding provider 抽象。
 *
 * Use when:
 * - 记忆 RAG 运行时需要一个稳定的向量生成入口
 * - 需要在真实 provider 与本地 fallback 之间切换
 *
 * Expects:
 * - `embedTexts` 返回的向量数量与输入文本数量严格一致
 *
 * Returns:
 * - 可被 RAG 运行时复用的 embedding provider
 */
export interface M1EmbeddingProvider {
  embedTexts: (input: M1EmbeddingRequestInput) => Promise<number[][]>
  model: string
}

interface OpenAiCompatibleEmbeddingResponseItem {
  embedding: number[]
  index: number
}

interface OpenAiCompatibleEmbeddingResponse {
  data?: OpenAiCompatibleEmbeddingResponseItem[]
  error?: {
    message?: string
  }
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
}

/**
 * 解析 OpenAI 兼容 embeddings 地址。
 *
 * Before:
 * - `https://ark.cn-beijing.volces.com/api/coding/v3`
 *
 * After:
 * - 开发环境：`/api/coding/v3/embeddings`
 * - 生产环境：`https://ark.cn-beijing.volces.com/api/coding/v3/embeddings`
 */
export function resolveEmbeddingsUrl(baseUrl: string): string {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl)

  if (!import.meta.env.DEV) {
    return `${normalizedBaseUrl}/embeddings`
  }

  try {
    const targetUrl = new URL(normalizedBaseUrl)
    return `${targetUrl.pathname}/embeddings`
  }
  catch {
    return `${normalizedBaseUrl}/embeddings`
  }
}

function normalizeEmbeddingResponse(
  payload: OpenAiCompatibleEmbeddingResponse,
  expectedCount: number,
): number[][] {
  const sortedItems = [...(payload.data ?? [])].sort((left, right) => left.index - right.index)

  if (sortedItems.length !== expectedCount) {
    throw new Error(`embedding 返回数量异常，预期 ${expectedCount} 条，实际 ${sortedItems.length} 条。`)
  }

  const embeddings = sortedItems.map(item => item.embedding)

  if (embeddings.some(embedding => !Array.isArray(embedding) || embedding.length === 0)) {
    throw new TypeError('embedding 返回了空向量。')
  }

  return embeddings
}

/**
 * 创建 OpenAI 兼容的 embedding provider。
 *
 * Use when:
 * - 当前运行时已经配置了真实 embedding 模型
 * - 需要通过统一 provider 接口把真实向量接入正式 RAG 链路
 *
 * Expects:
 * - 若 `config.model` 为空，则返回 `null`，交由上层继续使用本地 fallback
 *
 * Returns:
 * - 可用于正式 RAG 链路的 embedding provider；若未配置模型则返回 `null`
 */
export function createM1OpenAiCompatibleEmbeddingProvider(
  config?: M1EmbeddingConfig,
): M1EmbeddingProvider | null {
  const resolvedConfig = config ?? (() => {
    try {
      return readM1EmbeddingConfig()
    }
    catch {
      return null
    }
  })()

  if (!resolvedConfig) {
    return null
  }

  if (!resolvedConfig.model || !resolvedConfig.baseUrl) {
    return null
  }

  const embeddingModel = resolvedConfig.model
  const embeddingApiKey = resolvedConfig.apiKey
  const embeddingBaseUrl = resolvedConfig.baseUrl

  return {
    model: embeddingModel,
    async embedTexts(input) {
      if (input.inputs.length === 0) {
        return []
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }

      if (embeddingApiKey) {
        headers.Authorization = `Bearer ${embeddingApiKey}`
      }

      const response = await fetch(resolveEmbeddingsUrl(embeddingBaseUrl), {
        body: JSON.stringify({
          input: input.inputs,
          model: embeddingModel,
        }),
        headers,
        method: 'POST',
      })

      const payload = await response.json().catch(() => null) as OpenAiCompatibleEmbeddingResponse | null

      if (!response.ok) {
        const remoteErrorMessage = payload?.error?.message

        throw new Error(
          remoteErrorMessage
            ? `embedding 请求失败：${remoteErrorMessage}`
            : `embedding 请求失败，HTTP 状态码 ${response.status}。`,
        )
      }

      return normalizeEmbeddingResponse(payload ?? {}, input.inputs.length)
    },
  }
}
