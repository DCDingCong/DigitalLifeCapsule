import type { InferOutput } from 'valibot'

import {
  minLength,
  object,
  parse,
  pipe,
  string,
} from 'valibot'

const NonEmptyStringSchema = pipe(string(), minLength(1))

export const AiriBaseProfileInputSchema = object({
  name: NonEmptyStringSchema,
  summary: string(),
})

export const LifeSeedSchema = object({
  source: NonEmptyStringSchema,
  displayName: NonEmptyStringSchema,
  summary: string(),
})

/**
 * AIRI 基础档案的最小输入形态。
 *
 * Use when:
 * - 从 AIRI 研究 fork 读取一个最小生命档案
 * - 在当前阶段将其映射为统一导入中间对象
 *
 * Expects:
 * - 当前只处理名称与简介
 *
 * Returns:
 * - 可被导入器使用的 AIRI 基础输入
 */
export type AiriBaseProfileInput = InferOutput<typeof AiriBaseProfileInputSchema>

/**
 * 新系统中的生命导入中间对象。
 *
 * Use when:
 * - 将旧系统档案转换为新系统统一输入
 * - 在导入层与领域层之间保持稳定边界
 *
 * Expects:
 * - `source` 用于记录来源系统
 *
 * Returns:
 * - 可进一步映射到 `LifeRecord` 的中间对象
 */
export type LifeSeed = InferOutput<typeof LifeSeedSchema>

/**
 * 对 AIRI 基础档案执行运行时校验。
 *
 * Use when:
 * - 导入文本或对象前需要确认字段完整
 *
 * Expects:
 * - 输入可能为未知对象
 *
 * Returns:
 * - 通过校验的 `AiriBaseProfileInput`
 */
export function parseAiriBaseProfileInput(input: unknown): AiriBaseProfileInput {
  return parse(AiriBaseProfileInputSchema, input)
}

/**
 * 规范化 AIRI 基础档案为新系统中间对象。
 *
 * Use when:
 * - 从 AIRI 最小档案进入新系统导入链路
 *
 * Expects:
 * - 当前仅映射已支持字段
 *
 * Returns:
 * - `LifeSeed`
 */
export function normalizeAiriBaseProfile(input: AiriBaseProfileInput): LifeSeed {
  const parsed = parseAiriBaseProfileInput(input)

  return parse(LifeSeedSchema, {
    source: 'airi',
    displayName: parsed.name,
    summary: parsed.summary,
  })
}

/**
 * 从 JSON 文本中解析 AIRI 基础档案并转换为新系统中间对象。
 *
 * Use when:
 * - 用户在界面中粘贴 AIRI 基础档案 JSON
 * - 需要在导入入口建立最小文本解析链路
 *
 * Expects:
 * - 文本必须是可解析的 JSON 字符串
 *
 * Returns:
 * - `LifeSeed`
 */
export function parseAiriBaseProfileText(raw: string): LifeSeed {
  const parsed = JSON.parse(raw) as unknown
  return normalizeAiriBaseProfile(parseAiriBaseProfileInput(parsed))
}
