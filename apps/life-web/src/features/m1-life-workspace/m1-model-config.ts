import type { InferOutput } from 'valibot'

import {
  minLength,
  nullable,
  number,
  object,
  parse,
  picklist,
  pipe,
  string,
} from 'valibot'

const NonEmptyStringSchema = pipe(string(), minLength(1))
const NullableNonEmptyStringSchema = nullable(NonEmptyStringSchema)
const M1ModelTransportSchema = picklist(['direct', 'gateway'])

const M1ModelConfigSchema = object({
  apiKey: NullableNonEmptyStringSchema,
  baseUrl: NonEmptyStringSchema,
  model: NonEmptyStringSchema,
  temperature: number(),
  transport: M1ModelTransportSchema,
})

const M1EmbeddingConfigSchema = object({
  apiKey: NullableNonEmptyStringSchema,
  baseUrl: NullableNonEmptyStringSchema,
  model: NullableNonEmptyStringSchema,
  transport: M1ModelTransportSchema,
})

/**
 * M1 阶段的模型配置对象。
 *
 * 使用场景：
 * - 在 `life-web` 中读取当前生命会话所需的模型配置
 * - 让开发态直连与生产态网关共用同一套运行时结构
 *
 * 返回：
 * - 已完成运行时校验的模型配置
 */
export type M1ModelConfig = InferOutput<typeof M1ModelConfigSchema>
export type M1EmbeddingConfig = InferOutput<typeof M1EmbeddingConfigSchema>

function readRequiredEnvString(value: unknown, envName: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`模型配置缺少 ${envName}，请先补齐环境变量。`)
  }

  const trimmedValue = value.trim()

  if (!trimmedValue) {
    throw new TypeError(`模型配置缺少 ${envName}，请先补齐环境变量。`)
  }

  return trimmedValue
}

function readNullableEnvString(value: unknown): null | string {
  if (typeof value !== 'string') {
    return null
  }

  const trimmedValue = value.trim()
  return trimmedValue || null
}

/**
 * 读取并校验 M1 阶段的聊天模型配置。
 *
 * 使用场景：
 * - 发起真实模型请求前，统一从 `Vite` 环境变量中提取配置
 *
 * 约束：
 * - 开发态默认走直连配置
 * - 若显式提供 `VITE_M1_MODEL_GATEWAY_BASE_URL`，则切换到生产网关形态
 *
 * 返回：
 * - `M1ModelConfig`
 */
export function readM1ModelConfig(): M1ModelConfig {
  const rawTemperature = Number(import.meta.env.VITE_M1_MODEL_TEMPERATURE ?? '0.7')

  if (Number.isNaN(rawTemperature)) {
    throw new TypeError('模型温度配置无效，请检查 VITE_M1_MODEL_TEMPERATURE。')
  }

  const gatewayBaseUrl = readNullableEnvString(import.meta.env.VITE_M1_MODEL_GATEWAY_BASE_URL)

  if (gatewayBaseUrl) {
    return parse(M1ModelConfigSchema, {
      apiKey: readNullableEnvString(import.meta.env.VITE_M1_MODEL_GATEWAY_API_KEY),
      baseUrl: gatewayBaseUrl,
      model: readRequiredEnvString(import.meta.env.VITE_M1_MODEL_NAME, 'VITE_M1_MODEL_NAME'),
      temperature: rawTemperature,
      transport: 'gateway',
    })
  }

  return parse(M1ModelConfigSchema, {
    apiKey: readRequiredEnvString(import.meta.env.VITE_M1_MODEL_API_KEY, 'VITE_M1_MODEL_API_KEY'),
    baseUrl: readRequiredEnvString(import.meta.env.VITE_M1_MODEL_BASE_URL, 'VITE_M1_MODEL_BASE_URL'),
    model: readRequiredEnvString(import.meta.env.VITE_M1_MODEL_NAME, 'VITE_M1_MODEL_NAME'),
    temperature: rawTemperature,
    transport: 'direct',
  })
}

/**
 * 读取 M1 阶段的 embedding 配置。
 *
 * Use when:
 * - 需要为正式 RAG 链路接入真实 embedding provider
 * - 希望 embedding 跟随聊天链路共用生产网关形态
 *
 * Expects:
 * - 若未显式提供 embedding 专用网关，则默认继承聊天模型的 transport
 * - `model` 允许为空；为空时表示当前运行时只使用本地 fallback embedding
 *
 * Returns:
 * - 通过运行时校验后的 embedding 配置对象
 */
export function readM1EmbeddingConfig(): M1EmbeddingConfig {
  const chatConfig = readM1ModelConfig()
  const gatewayBaseUrl = readNullableEnvString(import.meta.env.VITE_M1_EMBEDDING_GATEWAY_BASE_URL)
    ?? (chatConfig.transport === 'gateway' ? chatConfig.baseUrl : null)

  if (gatewayBaseUrl) {
    return parse(M1EmbeddingConfigSchema, {
      apiKey: readNullableEnvString(import.meta.env.VITE_M1_EMBEDDING_GATEWAY_API_KEY)
        ?? (chatConfig.transport === 'gateway' ? chatConfig.apiKey : null),
      baseUrl: gatewayBaseUrl,
      model: readNullableEnvString(import.meta.env.VITE_M1_EMBEDDING_MODEL_NAME),
      transport: 'gateway',
    })
  }

  return parse(M1EmbeddingConfigSchema, {
    apiKey: readNullableEnvString(import.meta.env.VITE_M1_EMBEDDING_API_KEY)
      ?? (chatConfig.transport === 'direct' ? chatConfig.apiKey : null),
    baseUrl: readNullableEnvString(import.meta.env.VITE_M1_EMBEDDING_BASE_URL)
      ?? (chatConfig.transport === 'direct' ? chatConfig.baseUrl : null),
    model: readNullableEnvString(import.meta.env.VITE_M1_EMBEDDING_MODEL_NAME),
    transport: 'direct',
  })
}
