import type { InferOutput } from 'valibot'

import {
  minLength,
  number,
  object,
  parse,
  pipe,
  string,
} from 'valibot'

const NonEmptyStringSchema = pipe(string(), minLength(1))

const M1ModelConfigSchema = object({
  apiKey: NonEmptyStringSchema,
  baseUrl: NonEmptyStringSchema,
  model: NonEmptyStringSchema,
  temperature: number(),
})

/**
 * M1 阶段的模型配置对象。
 *
 * 使用场景：
 * - 在 `life-web` 中读取当前生命会话所需的模型配置
 * - 让 endpoint、model 与 key 通过本地配置文件切换
 *
 * 返回：
 * - 已完成运行时校验的模型配置
 */
export type M1ModelConfig = InferOutput<typeof M1ModelConfigSchema>

/**
 * 读取并校验 M1 阶段的模型配置。
 *
 * 使用场景：
 * - 发起真实模型请求前，统一从 Vite 环境变量中提取配置
 *
 * 约束：
 * - 当前配置直接运行在浏览器侧，仅适用于本地原型验证
 *
 * 返回：
 * - `M1ModelConfig`
 */
export function readM1ModelConfig(): M1ModelConfig {
  const rawTemperature = Number(import.meta.env.VITE_M1_MODEL_TEMPERATURE ?? '0.7')

  if (Number.isNaN(rawTemperature)) {
    throw new TypeError('模型温度配置无效，请检查 VITE_M1_MODEL_TEMPERATURE。')
  }

  return parse(M1ModelConfigSchema, {
    apiKey: import.meta.env.VITE_M1_MODEL_API_KEY,
    baseUrl: import.meta.env.VITE_M1_MODEL_BASE_URL,
    model: import.meta.env.VITE_M1_MODEL_NAME,
    temperature: rawTemperature,
  })
}
