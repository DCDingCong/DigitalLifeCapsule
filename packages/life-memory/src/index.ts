import type { InferOutput } from 'valibot'

import {
  array,
  maxValue,
  minLength,
  minValue,
  nullable,
  number,
  object,
  optional,
  parse,
  picklist,
  pipe,
  string,
} from 'valibot'

const NonEmptyStringSchema = pipe(string(), minLength(1))

export const PrivateMemoryKindSchema = picklist([
  'fact',
  'preference',
  'relationship',
  'emotion',
  'self',
])

export const MemoryRetentionSchema = picklist(['short-term', 'long-term'])

const shortTermBaseHalfLifeDays = 5
const longTermBaseHalfLifeDays = 21

const RawPrivateMemoryEntrySchema = object({
  entryId: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  content: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  summary: optional(NonEmptyStringSchema),
  kind: optional(PrivateMemoryKindSchema),
  retention: optional(MemoryRetentionSchema),
  updatedAt: optional(NonEmptyStringSchema),
  eventAt: optional(NonEmptyStringSchema),
  importanceScore: optional(pipe(number(), minValue(1), maxValue(5))),
  keywords: optional(array(NonEmptyStringSchema)),
  retrievalCount: optional(pipe(number(), minValue(0))),
  lastRecalledAt: optional(nullable(NonEmptyStringSchema)),
  currentScore: optional(pipe(number(), minValue(0), maxValue(100))),
  halfLifeDays: optional(pipe(number(), minValue(1))),
  reinforcementScore: optional(pipe(number(), minValue(0), maxValue(100))),
  scoreUpdatedAt: optional(NonEmptyStringSchema),
  sourceSessionId: optional(nullable(NonEmptyStringSchema)),
})

type RawPrivateMemoryEntry = InferOutput<typeof RawPrivateMemoryEntrySchema>

/**
 * 私有记忆的结构化条目。
 *
 * Use when:
 * - 为单个数字生命保存事实、偏好、关系、情绪和自我叙事
 * - 在会话、检索、画像和时间线链路中复用统一的记忆结构
 *
 * Expects:
 * - `lifeId` 必须指向唯一生命
 * - `summary` 用于检索与召回，`content` 用于保留更完整的上下文
 * - `retrievalCount` 与 `lastRecalledAt` 用于后续强化、遗忘和召回排序
 *
 * Returns:
 * - 可持久化、可检索、可派生的私有记忆对象
 */
export interface PrivateMemoryEntry {
  content: string
  currentScore: number
  createdAt: string
  entryId: string
  eventAt: string
  halfLifeDays: number
  importanceScore: number
  keywords: string[]
  kind: PrivateMemoryKind
  lastRecalledAt: string | null
  lifeId: string
  reinforcementScore: number
  retention: MemoryRetention
  retrievalCount: number
  scoreUpdatedAt: string
  sourceSessionId: string | null
  summary: string
  updatedAt: string
}

/**
 * 私有记忆类型。
 *
 * Use when:
 * - 区分事实、偏好、关系、情绪与自我叙事记忆
 *
 * Expects:
 * - 当前阶段只允许使用受控枚举值
 *
 * Returns:
 * - 可复用在记忆写入、筛选和画像派生中的类型标识
 */
export type PrivateMemoryKind = InferOutput<typeof PrivateMemoryKindSchema>

/**
 * 记忆保留层级。
 *
 * Use when:
 * - 区分短期记忆与长期记忆
 *
 * Expects:
 * - 当前阶段仅支持 `short-term` 与 `long-term`
 *
 * Returns:
 * - 可参与召回排序和界面展示的保留层级
 */
export type MemoryRetention = InferOutput<typeof MemoryRetentionSchema>

/**
 * 创建私有记忆时需要提供的最小输入。
 *
 * Use when:
 * - 从 UI 表单或模型后处理链路写入一条结构化记忆
 *
 * Expects:
 * - `summary` 是可检索摘要
 * - `content` 是完整上下文
 * - `importanceScore` 建议落在 1 到 5 之间
 *
 * Returns:
 * - 可直接传给 `createPrivateMemoryEntry` 的输入对象
 */
export interface CreatePrivateMemoryEntryInput {
  content: string
  eventAt?: string
  importanceScore?: number
  keywords?: string[]
  kind: PrivateMemoryKind
  lifeId: string
  retention: MemoryRetention
  sourceSessionId?: string
  summary: string
}

/**
 * 单轮会话后的记忆提炼输入。
 *
 * Use when:
 * - 在真实会话完成后，从“用户本轮表达 + 助手回应”里提炼值得保留的记忆
 * - 避免把每条消息都原样写成长期记忆
 *
 * Expects:
 * - `existingEntries` 应为当前生命已经存在的私有记忆
 * - `userMessage` 和 `assistantReply` 来自同一轮对话
 *
 * Returns:
 * - 可用于去重、合并和长期升级的提炼上下文
 */
export interface RefineSessionMemoriesInput {
  assistantReply: string
  existingEntries: PrivateMemoryEntry[]
  lifeId: string
  recalledMemoryEntries?: PrivateMemoryEntry[]
  sessionId: string
  userMessage: string
}

/**
 * 单轮会话后的记忆提炼结果。
 *
 * Use when:
 * - 需要把“新建记忆”和“合并更新的旧记忆”分开写回
 *
 * Expects:
 * - `createdEntries` 是全新创建的记忆
 * - `mergedEntries` 是与旧记忆去重合并后的结果
 *
 * Returns:
 * - 会话后记忆整理结果
 */
export interface RefineSessionMemoriesResult {
  createdEntries: PrivateMemoryEntry[]
  mergedEntries: PrivateMemoryEntry[]
  skippedDraftCount: number
}

/**
 * 生命关系状态快照。
 *
 * Use when:
 * - 从关系类记忆中派生当前关系阶段的最小摘要
 * - 为后续关系状态机与多人关系建模保留稳定接口
 *
 * Expects:
 * - 输入记忆应全部属于同一生命
 * - 当前阶段只做基于关系记忆的轻量派生，不做真正关系图建模
 *
 * Returns:
 * - 适合直接展示或拼接进模型上下文的关系状态快照
 */
export interface LifeRelationshipState {
  intimacyScore: number
  latestSummary: string | null
  latestUpdatedAt: string | null
  longTermEntries: number
  repairPressure: number
  recentSummaries: string[]
  stage: RelationshipStage
  tensionScore: number
  totalEntries: number
  trustScore: number
}

/**
 * 单生命关系阶段。
 *
 * Use when:
 * - 需要把关系状态沉淀成稳定可观察的阶段值
 *
 * Expects:
 * - 当前阶段只做单生命视角的最小关系状态机
 *
 * Returns:
 * - 关系阶段标签
 */
export type RelationshipStage
  = | 'stranger'
    | 'familiar'
    | 'bonding'
    | 'close'
    | 'strained'
    | 'repairing'

/**
 * 生命记忆画像快照。
 *
 * Use when:
 * - 在 UI 或模型链路中快速读取当前生命的画像信息
 * - 用于拼接“最近事实 / 偏好 / 关系 / 自我叙事 / 召回状态”
 *
 * Expects:
 * - 由同一生命的结构化记忆计算而来
 *
 * Returns:
 * - 轻量稳定的记忆画像对象
 */
export interface LifeMemoryProfile {
  latestEmotions: PrivateMemoryEntry[]
  latestFacts: PrivateMemoryEntry[]
  latestPreferences: PrivateMemoryEntry[]
  latestRecalledAt: string | null
  latestRelationshipNotes: PrivateMemoryEntry[]
  latestSelfNarratives: PrivateMemoryEntry[]
  longTermCount: number
  relationshipState: LifeRelationshipState | null
  shortTermCount: number
  totalEntries: number
  totalRecallCount: number
}

/**
 * 生命事件时间线条目。
 *
 * Use when:
 * - 在 UI 中展示当前生命的事件轨迹
 * - 在检索调试中回看最近重要事件
 *
 * Expects:
 * - `occurredAt` 来自 `eventAt`
 *
 * Returns:
 * - 按时间线可直接渲染的轻量事件对象
 */
export interface LifeMemoryTimelineItem {
  description: string
  entryId: string
  importanceScore: number
  kind: PrivateMemoryKind
  occurredAt: string
  retention: MemoryRetention
  retrievalCount: number
  title: string
}

/**
 * 单条记忆召回候选。
 *
 * Use when:
 * - 需要把本轮召回结果展示给用户或调试链路
 * - 需要保留粗排分数和命中原因
 *
 * Expects:
 * - `entry` 来自当前生命的私有记忆
 *
 * Returns:
 * - 带有命中关键词和召回分数的候选对象
 */
export interface MemoryRecallCandidate {
  entry: PrivateMemoryEntry
  kindBoost: number
  keywordBoost: number
  matchedKeywords: string[]
  score: number
  temporalRelevance: number
}

/**
 * 向量召回候选条目。
 *
 * Use when:
 * - 需要在正式 RAG 链路里增加 embedding / 向量召回的第一阶段候选
 * - 需要把向量相似度暴露给上层 rerank 报告和调试面板
 *
 * Expects:
 * - `similarity` 已经经过 0 到 1 的归一化处理
 *
 * Returns:
 * - 带有相似度和向量文本的向量候选对象
 */
export interface PrivateMemoryVectorRecallCandidate {
  embeddingText: string
  entry: PrivateMemoryEntry
  similarity: number
}

/**
 * 向量召回参数。
 *
 * Use when:
 * - 需要为当前查询生成 embedding，并对结构化记忆做相似度召回
 *
 * Expects:
 * - `query` 为当前会话查询文本
 *
 * Returns:
 * - 向量召回所需的轻量参数
 */
export interface SelectPrivateMemoryVectorRecallCandidatesOptions {
  dimensions?: number
  limit?: number
  minimumSimilarity?: number
  query: string
}

/**
 * 轻量 embedding 默认维度。
 *
 * Use when:
 * - 需要在浏览器侧以稳定、低成本的方式生成可比较的本地向量
 *
 * Returns:
 * - 默认向量维度
 */
export const DefaultPrivateMemoryEmbeddingDimensions = 64

/**
 * 记忆召回参数。
 *
 * Use when:
 * - 需要让召回排序同时感知当前查询、时间和返回数量
 *
 * Expects:
 * - `query` 可为空，此时退化为静态召回排序
 * - `limit` 默认为 8
 *
 * Returns:
 * - 可传给召回选择器的轻量参数对象
 */
export interface SelectPrivateMemoryEntriesOptions {
  limit?: number
  query?: string
  referenceAt?: string
}

/**
 * 私有记忆仓储接口。
 *
 * Use when:
 * - 约束应用层之外的记忆存储行为
 *
 * Expects:
 * - `listByLifeId` 仅返回目标生命的记忆
 * - `upsert` 可被新建与召回回写两类场景复用
 *
 * Returns:
 * - 可由 store 或服务层调用的记忆仓储能力
 */
export interface PrivateMemoryRepo {
  append: (entry: PrivateMemoryEntry) => Promise<void>
  getAll: () => Promise<PrivateMemoryEntry[]>
  listByLifeId: (lifeId: string) => Promise<PrivateMemoryEntry[]>
  upsert: (entry: PrivateMemoryEntry) => Promise<void>
}

/**
 * 截断文本到适合摘要显示的长度。
 *
 * Before:
 * - "用户上周说自己连续失眠三天，希望后续能被主动追问睡眠情况。"
 *
 * After:
 * - "用户上周说自己连续失眠三天，希..."
 */
function truncateText(input: string, maxLength: number): string {
  return input.length <= maxLength ? input : `${input.slice(0, Math.max(0, maxLength - 3))}...`
}

/**
 * 规范化可检索摘要。
 *
 * Before:
 * - summary: ""
 * - content: "用户希望被称呼为阿澈，并且不喜欢被叫全名。"
 *
 * After:
 * - "用户希望被称呼为阿澈，并且不喜..."
 */
function normalizeMemorySummary(summary: string | undefined, content: string): string {
  const nextSummary = summary?.trim()

  if (nextSummary) {
    return nextSummary
  }

  return truncateText(content.trim(), 24)
}

/**
 * 规范化记忆重要度。
 *
 * Before:
 * - 0
 * - 9
 *
 * After:
 * - 1
 * - 5
 */
function normalizeImportanceScore(importanceScore: number | undefined): number {
  if (!importanceScore) {
    return 3
  }

  return Math.max(1, Math.min(5, Math.round(importanceScore)))
}

/**
 * 规范化关键词列表。
 *
 * Before:
 * - ["  称呼  ", "", "睡眠"]
 *
 * After:
 * - ["称呼", "睡眠"]
 */
function normalizeKeywords(keywords: string[] | undefined, summary: string): string[] {
  const normalizedKeywords = keywords
    ?.map(keyword => keyword.trim())
    .filter(Boolean)
    ?? []

  if (normalizedKeywords.length > 0) {
    return [...new Set(normalizedKeywords)]
  }

  return [truncateText(summary, 12)]
}

/**
 * 规范化召回次数。
 *
 * Before:
 * - undefined
 * - -1
 * - 3.8
 *
 * After:
 * - 0
 * - 0
 * - 4
 */
function normalizeRetrievalCount(retrievalCount: number | undefined): number {
  if (typeof retrievalCount !== 'number' || Number.isNaN(retrievalCount)) {
    return 0
  }

  return Math.max(0, Math.round(retrievalCount))
}

function clampMemoryScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function getKindHalfLifeBonus(kind: PrivateMemoryKind): number {
  switch (kind) {
    case 'self':
      return 8
    case 'relationship':
      return 7
    case 'preference':
      return 6
    case 'emotion':
      return 4
    default:
      return 0
  }
}

function getImportanceHalfLifeBonus(importanceScore: number): number {
  return Math.max(0, (normalizeImportanceScore(importanceScore) - 1) * 2)
}

function getKindScoreBonus(kind: PrivateMemoryKind): number {
  switch (kind) {
    case 'self':
      return 10
    case 'relationship':
      return 8
    case 'preference':
      return 7
    case 'emotion':
      return 6
    default:
      return 4
  }
}

/**
 * 计算记忆条目的基础半衰期。
 *
 * Use when:
 * - 需要让不同记忆种类和重要度拥有不同的遗忘速度
 * - 对齐 AIRI 记忆实验里“半衰期并不只取决于时间层级”的思路
 *
 * Expects:
 * - `retention` 决定短期/长期的基线
 * - `kind` 和 `importanceScore` 决定额外保留倾向
 *
 * Returns:
 * - 基础半衰期天数
 */
function getBaseHalfLifeDays(
  retention: MemoryRetention,
  kind: PrivateMemoryKind = 'fact',
  importanceScore = 3,
): number {
  const retentionBase = retention === 'long-term'
    ? longTermBaseHalfLifeDays
    : shortTermBaseHalfLifeDays

  return retentionBase
    + getKindHalfLifeBonus(kind)
    + getImportanceHalfLifeBonus(importanceScore)
}

function normalizeHalfLifeDays(
  halfLifeDays: number | undefined,
  retention: MemoryRetention,
  kind: PrivateMemoryKind,
  importanceScore: number,
): number {
  if (typeof halfLifeDays !== 'number' || Number.isNaN(halfLifeDays)) {
    return getBaseHalfLifeDays(retention, kind, importanceScore)
  }

  return Math.max(1, Math.round(halfLifeDays))
}

function normalizeReinforcementScore(reinforcementScore: number | undefined): number {
  if (typeof reinforcementScore !== 'number' || Number.isNaN(reinforcementScore)) {
    return 0
  }

  return clampMemoryScore(reinforcementScore)
}

function getInitialCurrentScore(
  importanceScore: number,
  retention: MemoryRetention,
  kind: PrivateMemoryKind = 'fact',
): number {
  const retentionBonus = retention === 'long-term' ? 14 : 5
  return clampMemoryScore((normalizeImportanceScore(importanceScore) * 12) + retentionBonus + getKindScoreBonus(kind))
}

function normalizeCurrentScore(
  currentScore: number | undefined,
  importanceScore: number,
  retention: MemoryRetention,
  kind: PrivateMemoryKind,
): number {
  if (typeof currentScore !== 'number' || Number.isNaN(currentScore)) {
    return getInitialCurrentScore(importanceScore, retention, kind)
  }

  return clampMemoryScore(currentScore)
}

/**
 * 规范化最后召回时间。
 *
 * Before:
 * - undefined
 * - "2026-04-15T11:20:00.000Z"
 *
 * After:
 * - null
 * - "2026-04-15T11:20:00.000Z"
 */
function normalizeLastRecalledAt(lastRecalledAt: null | string | undefined): string | null {
  return lastRecalledAt?.trim() || null
}

function normalizeScoreUpdatedAt(
  scoreUpdatedAt: string | undefined,
  fallbackTimestamp: string,
): string {
  return scoreUpdatedAt?.trim() || fallbackTimestamp
}

function normalizeSourceSessionId(sourceSessionId: null | string | undefined): string | null {
  return sourceSessionId?.trim() || null
}

/**
 * 约束关系状态分数到 0 到 100。
 *
 * Before:
 * - -12
 * - 138
 *
 * After:
 * - 0
 * - 100
 */
function clampRelationshipScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

/**
 * 规范化本轮召回查询。
 *
 * Before:
 * - "  最近我还是睡不好，叫我阿澈就好  "
 *
 * After:
 * - "最近我还是睡不好，叫我阿澈就好"
 */
function normalizeRecallQuery(query: string | undefined): string {
  return query?.trim() ?? ''
}

/**
 * 从当前查询中提取召回关键词。
 *
 * Before:
 * - "最近我还是睡不好，叫我阿澈就好"
 *
 * After:
 * - ["最近我还是睡不好", "叫我阿澈就好", "睡不好", "阿澈"]
 */
function extractRecallKeywords(query: string): string[] {
  const normalizedQuery = normalizeRecallQuery(query)

  if (!normalizedQuery) {
    return []
  }

  const segmentedKeywords = normalizedQuery
    .split(/[\s,，。！？!?:：；;、]+/g)
    .map(keyword => keyword.trim().toLowerCase())
    .filter(keyword => keyword.length >= 2)

  const embeddedKeywords = normalizedQuery
    .match(/[\p{L}\p{N}]{2,}/gu)
    ?.map(keyword => keyword.trim().toLowerCase())
    ?? []

  return [...new Set([normalizedQuery.toLowerCase(), ...segmentedKeywords, ...embeddedKeywords])]
}

/**
 * 构建结构化记忆条目的向量文本。
 *
 * Before:
 * - summary: "用户最近对周会持续焦虑"
 * - keywords: ["周会", "焦虑"]
 *
 * After:
 * - "emotion\n用户最近对周会持续焦虑\n用户最近对周会持续焦虑\n周会 焦虑"
 */
export function buildPrivateMemoryEmbeddingText(entry: Pick<PrivateMemoryEntry, 'content' | 'kind' | 'keywords' | 'summary'>): string {
  return [
    entry.kind,
    entry.summary.trim(),
    entry.content.trim(),
    entry.keywords.join(' '),
  ]
    .filter(Boolean)
    .join('\n')
}

function tokenizePrivateMemoryEmbeddingText(input: string): string[] {
  const normalizedText = input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()

  if (!normalizedText) {
    return []
  }

  const segments = normalizedText
    .split(/\s+/g)
    .filter(segment => segment.length >= 2)
  const cjkChunks = normalizedText.match(/\p{Script=Han}{2,}/gu) ?? []
  const cjkBigrams = cjkChunks.flatMap((chunk) => {
    if (chunk.length < 2) {
      return []
    }

    return Array.from({ length: chunk.length - 1 }, (_, index) => chunk.slice(index, index + 2))
  })

  return [...new Set([...segments, ...cjkChunks, ...cjkBigrams])]
}

function hashPrivateMemoryEmbeddingToken(token: string, seed: number): number {
  let hash = seed

  for (const character of token) {
    hash = ((hash << 5) - hash + character.codePointAt(0)!) | 0
  }

  return hash
}

/**
 * 生成浏览器侧可复现的轻量 embedding。
 *
 * Use when:
 * - 还未接入正式外部 embedding 服务，但希望先把向量召回接入正式链路
 * - 需要保证同一段文本每次都得到稳定的可比较向量
 *
 * Expects:
 * - `dimensions` 保持较小，以控制本地计算成本
 *
 * Returns:
 * - 归一化后的向量数组
 */
export function createPrivateMemoryEmbedding(
  input: string,
  dimensions = DefaultPrivateMemoryEmbeddingDimensions,
): number[] {
  const vector = Array.from<number>({ length: dimensions }).fill(0)
  const tokens = tokenizePrivateMemoryEmbeddingText(input)

  if (tokens.length === 0) {
    return vector
  }

  for (const token of tokens) {
    const tokenWeight = 1 + Math.min(token.length, 8) * 0.12

    for (let seed = 0; seed < 2; seed += 1) {
      const hash = hashPrivateMemoryEmbeddingToken(token, 17 + (seed * 13))
      const index = Math.abs(hash) % dimensions
      const sign = (hash & 1) === 0 ? 1 : -1
      vector[index] = (vector[index] ?? 0) + (sign * tokenWeight)
    }
  }

  const magnitude = Math.hypot(...vector)

  if (magnitude === 0) {
    return vector
  }

  return vector.map(value => value / magnitude)
}

/**
 * 计算两个 embedding 之间的余弦相似度。
 *
 * Before:
 * - left: [0.5, 0.5]
 * - right: [0.5, 0.5]
 *
 * After:
 * - 1
 */
export function calculatePrivateMemoryEmbeddingCosineSimilarity(
  left: number[],
  right: number[],
): number {
  const dimensions = Math.min(left.length, right.length)

  if (dimensions === 0) {
    return 0
  }

  let dotProduct = 0
  let leftMagnitude = 0
  let rightMagnitude = 0

  for (let index = 0; index < dimensions; index += 1) {
    const leftValue = left[index] ?? 0
    const rightValue = right[index] ?? 0
    dotProduct += leftValue * rightValue
    leftMagnitude += leftValue * leftValue
    rightMagnitude += rightValue * rightValue
  }

  if (leftMagnitude === 0 || rightMagnitude === 0) {
    return 0
  }

  return Math.max(0, dotProduct / Math.sqrt(leftMagnitude * rightMagnitude))
}

/**
 * 提取本轮记忆召回使用的规范化关键词。
 *
 * Use when:
 * - 需要把当前查询交给正式检索层做候选召回
 * - 需要让 DuckDB / 其他数据库后端与当前记忆 rerank 口径保持一致
 *
 * Expects:
 * - `query` 为当前轮用户输入或由多条上下文拼出的召回查询
 *
 * Returns:
 * - 去重后的关键词数组，已包含原始查询与轻量分词结果
 */
export function extractPrivateMemoryRecallKeywords(query: string): string[] {
  return extractRecallKeywords(query)
}

interface RecallQueryProfile {
  keywords: string[]
  wantsEmotionMemory: boolean
  wantsFactMemory: boolean
  wantsPreferenceMemory: boolean
  wantsRelationshipMemory: boolean
  wantsSelfMemory: boolean
}

/**
 * 从当前输入推断召回意图。
 *
 * Use when:
 * - 让召回粗排感知当前问题更偏关系、情绪、偏好还是自我问题
 *
 * Expects:
 * - `query` 为当前轮对话的查询文本
 *
 * Returns:
 * - 轻量的查询意图画像
 */
function buildRecallQueryProfile(query: string): RecallQueryProfile {
  const normalizedQuery = normalizeRecallQuery(query).toLowerCase()
  const keywords = extractRecallKeywords(normalizedQuery)

  const includesAny = (patterns: string[]) => patterns.some(pattern => normalizedQuery.includes(pattern))

  return {
    keywords,
    wantsEmotionMemory: includesAny(['难过', '开心', '焦虑', '失眠', '委屈', '害怕', '情绪', '心情', '崩溃', '烦']),
    wantsFactMemory: includesAny(['什么时候', '哪次', '发生', '上次', '之前', '经历', '记得', '事实', '时间']),
    wantsPreferenceMemory: includesAny(['喜欢', '讨厌', '偏好', '习惯', '爱吃', '不喜欢', '想要']),
    wantsRelationshipMemory: includesAny(['我们', '关系', '之间', '信任', '陪', '争吵', '和好', '误会', '依赖', '亲密']),
    wantsSelfMemory: includesAny([
      '你是谁',
      '你自己',
      '你觉得自己',
      '你的性格',
      '你的想法',
      '你怎么看自己',
      '你是怎样的存在',
      '你会怎么定义自己',
    ]),
  }
}

/**
 * 从原始结构恢复为规范化记忆对象。
 *
 * Before:
 * - 旧版本只包含 `content` 与 `createdAt`
 * - 新版本包含 `summary`、`kind`、`retention`、`retrievalCount`
 *
 * After:
 * - 统一得到完整的 `PrivateMemoryEntry`
 */
function normalizePrivateMemoryEntry(raw: RawPrivateMemoryEntry): PrivateMemoryEntry {
  const summary = normalizeMemorySummary(raw.summary, raw.content)
  const retention = raw.retention ?? 'long-term'
  const importanceScore = normalizeImportanceScore(raw.importanceScore)
  const kind = raw.kind ?? 'fact'
  const createdAt = raw.createdAt
  const updatedAt = raw.updatedAt ?? raw.createdAt

  return {
    content: raw.content.trim(),
    createdAt,
    currentScore: normalizeCurrentScore(raw.currentScore, importanceScore, retention, kind),
    entryId: raw.entryId,
    eventAt: raw.eventAt ?? createdAt,
    halfLifeDays: normalizeHalfLifeDays(raw.halfLifeDays, retention, kind, importanceScore),
    importanceScore,
    keywords: normalizeKeywords(raw.keywords, summary),
    kind,
    lastRecalledAt: normalizeLastRecalledAt(raw.lastRecalledAt),
    lifeId: raw.lifeId,
    reinforcementScore: normalizeReinforcementScore(raw.reinforcementScore),
    retention,
    retrievalCount: normalizeRetrievalCount(raw.retrievalCount),
    scoreUpdatedAt: normalizeScoreUpdatedAt(raw.scoreUpdatedAt, updatedAt),
    sourceSessionId: normalizeSourceSessionId(raw.sourceSessionId),
    summary,
    updatedAt,
  }
}

/**
 * 获取记忆在时间线中使用的时间戳。
 *
 * Before:
 * - eventAt: "2026-04-15T10:00:00.000Z"
 *
 * After:
 * - "2026-04-15T10:00:00.000Z"
 */
function getTimelineTimestamp(entry: PrivateMemoryEntry): string {
  return entry.eventAt || entry.updatedAt || entry.createdAt
}

/**
 * 计算时间相关度。
 *
 * Use when:
 * - 模拟 AIRI 记忆实验里“temporal relevance”对召回的影响
 *
 * Expects:
 * - `referenceAt` 为当前召回发生的时间
 *
 * Returns:
 * - 0 到 1 之间的时间相关度分数
 */
function getTemporalRelevance(entry: PrivateMemoryEntry, referenceAt: string): number {
  const eventTimestamp = Date.parse(getTimelineTimestamp(entry))
  const referenceTimestamp = Date.parse(referenceAt)

  if (Number.isNaN(eventTimestamp) || Number.isNaN(referenceTimestamp)) {
    return 0
  }

  const elapsedDays = Math.max(0, (referenceTimestamp - eventTimestamp) / (1000 * 60 * 60 * 24))
  const halfLifeDays = entry.halfLifeDays

  return 1 / (1 + (elapsedDays / halfLifeDays))
}

export function getPrivateMemoryCurrentScore(
  entry: PrivateMemoryEntry,
  referenceAt = new Date().toISOString(),
): number {
  const scoreTimestamp = Date.parse(entry.scoreUpdatedAt)
  const referenceTimestamp = Date.parse(referenceAt)

  if (Number.isNaN(scoreTimestamp) || Number.isNaN(referenceTimestamp)) {
    return entry.currentScore
  }

  const elapsedDays = Math.max(0, (referenceTimestamp - scoreTimestamp) / (1000 * 60 * 60 * 24))
  const decayFactor = 0.5 ** (elapsedDays / Math.max(1, entry.halfLifeDays))
  return clampMemoryScore(entry.currentScore * decayFactor)
}

/**
 * 计算当前查询对记忆的关键词命中增益。
 *
 * Use when:
 * - 让召回粗排感知“当前消息和哪条记忆直接相关”
 *
 * Expects:
 * - `queryKeywords` 已经过规范化与分词
 *
 * Returns:
 * - 关键词增益和命中的关键词列表
 */
function getKeywordMatchResult(
  entry: PrivateMemoryEntry,
  queryKeywords: string[],
): Pick<MemoryRecallCandidate, 'keywordBoost' | 'matchedKeywords'> {
  if (queryKeywords.length === 0) {
    return {
      keywordBoost: 0,
      matchedKeywords: [],
    }
  }

  const summaryText = entry.summary.toLowerCase()
  const contentText = entry.content.toLowerCase()
  const entryKeywords = entry.keywords.map(keyword => keyword.toLowerCase())

  const matchedKeywords = queryKeywords.filter((queryKeyword) => {
    return summaryText.includes(queryKeyword)
      || contentText.includes(queryKeyword)
      || entryKeywords.some(keyword => keyword.includes(queryKeyword) || queryKeyword.includes(keyword))
  })

  return {
    keywordBoost: Math.min(matchedKeywords.length * 0.55, 1.65),
    matchedKeywords: [...new Set(matchedKeywords)],
  }
}

/**
 * 计算记忆类型与当前查询意图之间的匹配增益。
 *
 * Use when:
 * - 让检索排序感知“这轮问题更像情绪、关系、偏好还是自我问题”
 *
 * Expects:
 * - `queryProfile` 已由当前输入构建
 *
 * Returns:
 * - 可直接加到粗排分数中的类型增益
 */
function getKindBoost(entry: PrivateMemoryEntry, queryProfile: RecallQueryProfile): number {
  if (queryProfile.wantsRelationshipMemory && entry.kind === 'relationship') {
    return 0.9
  }

  if (queryProfile.wantsEmotionMemory && entry.kind === 'emotion') {
    return 0.85
  }

  if (queryProfile.wantsPreferenceMemory && entry.kind === 'preference') {
    return 0.7
  }

  if (queryProfile.wantsSelfMemory && entry.kind === 'self') {
    return 0.8
  }

  if (queryProfile.wantsFactMemory && entry.kind === 'fact') {
    return 0.55
  }

  return 0
}

/**
 * 计算单条记忆的召回优先级。
 *
 * Use when:
 * - 在注入模型上下文前，为记忆做粗排
 * - 让时间相关度与召回次数都能参与排序
 *
 * Expects:
 * - `referenceAt` 为同一轮召回统一使用的当前时间
 *
 * Returns:
 * - 可直接用于排序的召回分数
 */
export function scorePrivateMemoryEntryForRecall(
  entry: PrivateMemoryEntry,
  referenceAt = new Date().toISOString(),
  queryKeywords: string[] = [],
): number {
  const queryProfile = buildRecallQueryProfile(queryKeywords.join(' '))
  const semanticWeight = entry.importanceScore * 1.05
  const currentScoreBoost = getPrivateMemoryCurrentScore(entry, referenceAt) / 18
  const temporalRelevance = getTemporalRelevance(entry, referenceAt)
  const retrievalBoost = Math.min(Math.log2(entry.retrievalCount + 1) * 0.35, 1)
  const reinforcementBoost = (entry.reinforcementScore / 100) * 0.95
  const retentionBias = entry.retention === 'long-term' ? 0.45 : 0.15
  const { keywordBoost } = getKeywordMatchResult(entry, queryKeywords)
  const kindBoost = getKindBoost(entry, queryProfile)

  return semanticWeight
    + currentScoreBoost
    + temporalRelevance
    + retrievalBoost
    + reinforcementBoost
    + retentionBias
    + keywordBoost
    + kindBoost
}

/**
 * 按时间线倒序排序记忆。
 *
 * Before:
 * - [较早事件, 较晚事件]
 *
 * After:
 * - [较晚事件, 较早事件]
 */
function sortByTimeline(entries: PrivateMemoryEntry[]): PrivateMemoryEntry[] {
  return [...entries].sort((left, right) =>
    getTimelineTimestamp(right).localeCompare(getTimelineTimestamp(left)),
  )
}

/**
 * 按召回优先级排序记忆。
 *
 * Use when:
 * - 需要在有限上下文中选出最值得注入模型的记忆
 *
 * Expects:
 * - `referenceAt` 代表同一轮排序共享的当前时间
 *
 * Returns:
 * - 已按召回优先级排序的记忆列表
 */
function sortByRecallPriority(
  entries: PrivateMemoryEntry[],
  referenceAt = new Date().toISOString(),
  queryKeywords: string[] = [],
): PrivateMemoryEntry[] {
  return [...entries].sort((left, right) => {
    const scoreDelta = scorePrivateMemoryEntryForRecall(right, referenceAt, queryKeywords)
      - scorePrivateMemoryEntryForRecall(left, referenceAt, queryKeywords)

    if (scoreDelta !== 0) {
      return scoreDelta
    }

    return getTimelineTimestamp(right).localeCompare(getTimelineTimestamp(left))
  })
}

/**
 * 对私有记忆条目执行运行时校验并返回规范化结果。
 *
 * Use when:
 * - 从外部存储恢复记忆数据
 * - 在边界层将旧结构统一到新结构
 *
 * Expects:
 * - 输入可能为未知值
 *
 * Returns:
 * - 通过校验且已规范化的 `PrivateMemoryEntry`
 */
export function parsePrivateMemoryEntry(input: unknown): PrivateMemoryEntry {
  return normalizePrivateMemoryEntry(parse(RawPrivateMemoryEntrySchema, input))
}

/**
 * 对私有记忆条目数组执行运行时校验。
 *
 * Use when:
 * - 批量恢复当前生命的记忆集合
 *
 * Expects:
 * - 输入为外部来源的未知数组
 *
 * Returns:
 * - 已通过校验并规范化的私有记忆列表
 */
export function parsePrivateMemoryEntries(input: unknown): PrivateMemoryEntry[] {
  return parse(array(RawPrivateMemoryEntrySchema), input).map(normalizePrivateMemoryEntry)
}

/**
 * 创建单生命私有记忆条目。
 *
 * Use when:
 * - 保存 P1 阶段的结构化记忆
 * - 让画像、时间线和检索链路都能复用同一结构
 *
 * Expects:
 * - `summary` 与 `content` 由上层明确提供
 * - `importanceScore` 建议落在 1 到 5 之间
 *
 * Returns:
 * - 完整的 `PrivateMemoryEntry`
 */
export function createPrivateMemoryEntry(input: CreatePrivateMemoryEntryInput): PrivateMemoryEntry {
  const createdAt = new Date().toISOString()
  const importanceScore = input.importanceScore ?? 3

  return parsePrivateMemoryEntry({
    content: input.content,
    currentScore: getInitialCurrentScore(importanceScore, input.retention, input.kind),
    createdAt,
    entryId: crypto.randomUUID(),
    eventAt: input.eventAt ?? createdAt,
    halfLifeDays: getBaseHalfLifeDays(input.retention, input.kind, importanceScore),
    importanceScore,
    keywords: input.keywords ?? [],
    kind: input.kind,
    lifeId: input.lifeId,
    reinforcementScore: 0,
    retention: input.retention,
    retrievalCount: 0,
    scoreUpdatedAt: createdAt,
    sourceSessionId: input.sourceSessionId,
    summary: input.summary,
    updatedAt: createdAt,
  })
}

const relationshipTrustKeywords = ['信任', '坦白', '理解', '支持', '依赖', '陪伴', '安慰', '回应', '守约']
const relationshipIntimacyKeywords = ['想你', '靠近', '亲密', '抱抱', '晚安', '默契', '依恋', '在乎', '陪着']
const relationshipTensionKeywords = ['争吵', '误会', '冷淡', '疏远', '失望', '受伤', '忽视', '嫉妒', '生气']
const relationshipRepairKeywords = ['和好', '道歉', '修复', '原谅', '解释', '沟通', '弥补', '缓和']

/**
 * 统计文本命中指定关键词的数量。
 *
 * Use when:
 * - 从关系记忆中派生信任、亲密、紧张和修复压力
 *
 * Returns:
 * - 命中关键词的数量
 */
function countMatchedKeywords(sourceText: string, keywords: string[]): number {
  return keywords.filter(keyword => sourceText.includes(keyword)).length
}

/**
 * 根据关系记忆计算关系阶段。
 *
 * Use when:
 * - 需要把关系状态沉淀成可观察的阶段标签
 *
 * Returns:
 * - 单生命关系阶段
 */
function resolveRelationshipStage(input: {
  intimacyScore: number
  repairPressure: number
  tensionScore: number
  trustScore: number
}): RelationshipStage {
  if (input.tensionScore >= 68 && input.repairPressure >= 45) {
    return 'repairing'
  }

  if (input.tensionScore >= 72) {
    return 'strained'
  }

  if (input.intimacyScore >= 72 && input.trustScore >= 68) {
    return 'close'
  }

  if (input.intimacyScore >= 48 || input.trustScore >= 48) {
    return 'bonding'
  }

  if (input.trustScore > 0 || input.intimacyScore > 0) {
    return 'familiar'
  }

  return 'stranger'
}

/**
 * 生成生命关系状态快照。
 *
 * Use when:
 * - 从关系类记忆中导出当前最小关系状态
 * - 为后续关系状态机预留稳定派生接口
 *
 * Expects:
 * - 输入应全部属于同一生命
 *
 * Returns:
 * - 若没有关系记忆则返回 `null`
 */
export function buildLifeRelationshipState(entries: PrivateMemoryEntry[]): LifeRelationshipState | null {
  const relationshipEntries = sortByTimeline(entries.filter(entry => entry.kind === 'relationship'))
  const emotionEntries = sortByTimeline(entries.filter(entry => entry.kind === 'emotion')).slice(0, 5)

  if (relationshipEntries.length === 0) {
    return null
  }

  const relationshipSignals = relationshipEntries.reduce((currentState, entry) => {
    const sourceText = `${entry.summary} ${entry.content}`.toLowerCase()
    const importanceWeight = Math.max(1, entry.importanceScore)

    return {
      intimacyScore: currentState.intimacyScore + (countMatchedKeywords(sourceText, relationshipIntimacyKeywords) * (8 + importanceWeight)),
      repairPressure: currentState.repairPressure + (countMatchedKeywords(sourceText, relationshipRepairKeywords) * (10 + importanceWeight)),
      tensionScore: currentState.tensionScore + (countMatchedKeywords(sourceText, relationshipTensionKeywords) * (9 + importanceWeight)),
      trustScore: currentState.trustScore + (countMatchedKeywords(sourceText, relationshipTrustKeywords) * (8 + importanceWeight)),
    }
  }, {
    intimacyScore: 0,
    repairPressure: 0,
    tensionScore: 0,
    trustScore: 0,
  })

  const emotionPenalty = emotionEntries.reduce((penalty, entry) => {
    const sourceText = `${entry.summary} ${entry.content}`.toLowerCase()
    const negativeMatches = countMatchedKeywords(sourceText, ['难过', '委屈', '焦虑', '害怕', '失落', '压抑', '愤怒'])

    return penalty + (negativeMatches * (4 + entry.importanceScore))
  }, 0)

  const trustScore = clampRelationshipScore(relationshipSignals.trustScore + (relationshipEntries.length * 5))
  const intimacyScore = clampRelationshipScore(relationshipSignals.intimacyScore + (relationshipEntries.length * 4))
  const tensionScore = clampRelationshipScore(relationshipSignals.tensionScore + emotionPenalty)
  const repairPressure = clampRelationshipScore(
    relationshipSignals.repairPressure + Math.max(0, tensionScore - trustScore) * 0.45,
  )
  const stage = resolveRelationshipStage({
    intimacyScore,
    repairPressure,
    tensionScore,
    trustScore,
  })

  return {
    intimacyScore,
    latestSummary: relationshipEntries[0]?.summary ?? null,
    latestUpdatedAt: relationshipEntries[0]?.updatedAt ?? null,
    longTermEntries: relationshipEntries.filter(entry => entry.retention === 'long-term').length,
    repairPressure,
    recentSummaries: relationshipEntries.slice(0, 3).map(entry => entry.summary),
    stage,
    tensionScore,
    totalEntries: relationshipEntries.length,
    trustScore,
  }
}

/**
 * 选择当前查询下的记忆召回候选。
 *
 * Use when:
 * - 在会话发送前选出本轮最值得注入的记忆
 * - 需要把粗排结果展示到 UI 里做可观测调试
 *
 * Expects:
 * - `query` 为当前用户输入，可为空
 *
 * Returns:
 * - 已按分数降序排列的记忆召回候选
 */
export function selectPrivateMemoryRecallCandidates(
  entries: PrivateMemoryEntry[],
  options: SelectPrivateMemoryEntriesOptions = {},
): MemoryRecallCandidate[] {
  const referenceAt = options.referenceAt ?? new Date().toISOString()
  const queryProfile = buildRecallQueryProfile(options.query ?? '')
  const queryKeywords = queryProfile.keywords
  const limit = options.limit ?? 8

  return sortByRecallPriority(entries, referenceAt, queryKeywords)
    .slice(0, limit)
    .map((entry) => {
      const temporalRelevance = getTemporalRelevance(entry, referenceAt)
      const keywordMatchResult = getKeywordMatchResult(entry, queryKeywords)
      const kindBoost = getKindBoost(entry, queryProfile)

      return {
        entry,
        kindBoost,
        keywordBoost: keywordMatchResult.keywordBoost,
        matchedKeywords: keywordMatchResult.matchedKeywords,
        score: scorePrivateMemoryEntryForRecall(entry, referenceAt, queryKeywords),
        temporalRelevance,
      }
    })
}

/**
 * 选择当前查询下的向量召回候选。
 *
 * Use when:
 * - 需要为正式 RAG 链路补充关键词检索之外的语义近邻候选
 * - 需要把 embedding 相似度暴露给上层 rerank 或调试面板
 *
 * Expects:
 * - `query` 为当前轮查询文本
 * - `entries` 来自同一生命的结构化记忆
 *
 * Returns:
 * - 按向量相似度降序排列的候选集合
 */
export function selectPrivateMemoryVectorRecallCandidates(
  entries: PrivateMemoryEntry[],
  options: SelectPrivateMemoryVectorRecallCandidatesOptions,
): PrivateMemoryVectorRecallCandidate[] {
  const query = normalizeRecallQuery(options.query)

  if (!query) {
    return []
  }

  const queryEmbedding = createPrivateMemoryEmbedding(query, options.dimensions)
  const minimumSimilarity = options.minimumSimilarity ?? 0.18
  const limit = options.limit ?? 12

  return entries
    .map((entry) => {
      const embeddingText = buildPrivateMemoryEmbeddingText(entry)
      const similarity = calculatePrivateMemoryEmbeddingCosineSimilarity(
        queryEmbedding,
        createPrivateMemoryEmbedding(embeddingText, options.dimensions),
      )

      return {
        embeddingText,
        entry,
        similarity,
      }
    })
    .filter(candidate => candidate.similarity >= minimumSimilarity)
    .sort((left, right) => {
      const similarityDelta = right.similarity - left.similarity

      if (similarityDelta !== 0) {
        return similarityDelta
      }

      return right.entry.updatedAt.localeCompare(left.entry.updatedAt)
    })
    .slice(0, limit)
}

/**
 * 生成当前生命的记忆画像快照。
 *
 * Use when:
 * - 在 UI 中展示“最近事实 / 偏好 / 自我叙事 / 关系状态”
 * - 为系统提示或检索上下文生成轻量画像
 *
 * Expects:
 * - 输入记忆应全部属于同一生命
 *
 * Returns:
 * - `LifeMemoryProfile`
 */
export function buildLifeMemoryProfile(entries: PrivateMemoryEntry[]): LifeMemoryProfile {
  const timelineEntries = sortByTimeline(entries)
  const recalledEntries = timelineEntries.filter(entry => entry.lastRecalledAt)
  const pickLatestEntries = (kind: PrivateMemoryKind) =>
    timelineEntries.filter(entry => entry.kind === kind).slice(0, 3)

  return {
    latestEmotions: pickLatestEntries('emotion'),
    latestFacts: pickLatestEntries('fact'),
    latestPreferences: pickLatestEntries('preference'),
    latestRecalledAt: recalledEntries[0]?.lastRecalledAt ?? null,
    latestRelationshipNotes: pickLatestEntries('relationship'),
    latestSelfNarratives: pickLatestEntries('self'),
    longTermCount: entries.filter(entry => entry.retention === 'long-term').length,
    relationshipState: buildLifeRelationshipState(entries),
    shortTermCount: entries.filter(entry => entry.retention === 'short-term').length,
    totalEntries: entries.length,
    totalRecallCount: entries.reduce((sum, entry) => sum + entry.retrievalCount, 0),
  }
}

/**
 * 构建生命事件时间线。
 *
 * Use when:
 * - 在页面中展示最近发生过的重要记忆事件
 * - 为后续世界模型和关系事件沉淀保留统一形态
 *
 * Expects:
 * - 输入记忆应全部属于同一生命
 *
 * Returns:
 * - 按时间倒序排列的时间线条目
 */
export function buildLifeMemoryTimeline(entries: PrivateMemoryEntry[]): LifeMemoryTimelineItem[] {
  return sortByTimeline(entries).map(entry => ({
    description: entry.content,
    entryId: entry.entryId,
    importanceScore: entry.importanceScore,
    kind: entry.kind,
    occurredAt: getTimelineTimestamp(entry),
    retention: entry.retention,
    retrievalCount: entry.retrievalCount,
    title: entry.summary,
  }))
}

/**
 * 为模型提示选择优先级最高的记忆集合。
 *
 * Use when:
 * - 需要在有限上下文中挑选最值得注入的记忆
 *
 * Expects:
 * - `limit` 默认为 8
 * - `referenceAt` 可用于让同一轮召回稳定排序
 *
 * Returns:
 * - 按召回优先级排序后截断的记忆列表
 */
export function selectPrivateMemoryEntriesForPrompt(
  entries: PrivateMemoryEntry[],
  options: SelectPrivateMemoryEntriesOptions = {},
): PrivateMemoryEntry[] {
  return selectPrivateMemoryRecallCandidates(entries, options).map(candidate => candidate.entry)
}

function getRecallReinforcementDelta(entry: PrivateMemoryEntry): number {
  const kindBonus = entry.kind === 'self' || entry.kind === 'relationship'
    ? 5
    : entry.kind === 'emotion'
      ? 3
      : 1

  return (entry.importanceScore * 4)
    + (Math.min(entry.retrievalCount, 4) * 3)
    + (entry.retention === 'long-term' ? 4 : 2)
    + kindBonus
}

const refinementPreferenceKeywords = ['喜欢', '不喜欢', '讨厌', '偏好', '习惯', '想要', '希望', '爱吃']
const refinementEmotionKeywords = ['难过', '失眠', '焦虑', '压力', '委屈', '崩溃', '低落', '疲惫', '心慌', '害怕']
const refinementRelationshipKeywords = ['我们', '关系', '信任', '依赖', '误会', '争吵', '和好', '陪', '理解', '支持']
const refinementSelfKeywords = [
  '你是谁',
  '你自己',
  '你怎么看自己',
  '你的想法',
  '你的性格',
  '你觉得自己',
  '你是怎样的存在',
  '你会怎么定义自己',
]
const refinementFactKeywords = ['最近', '今天', '这周', '上次', '之前', '发生', '工作', '学校', '主管', '面试', '项目']
const refinementAssistantSupportKeywords = ['先', '慢慢', '陪', '接住', '照顾', '别急', '稳住']
const refinementAssistantRelationshipKeywords = ['误会', '理解', '信任', '接稳', '支持', '和好', '解释']
const refinementAssistantSelfKeywords = ['我是', '我会', '我更像', '我认为', '我不会', '我想']
const refinementNoiseKeywords = ['一团乱', '说不上来', '先帮我', '先想想', '很多东西', '有点乱', '先不要']
const refinementKeywordStopwords = [
  '最近',
  '还是',
  '我觉得',
  '我有点',
  '一个',
  '一点',
  '那个',
  '这个',
  '就是',
  '先帮我',
  '先想想',
  '说不上来',
  '然后',
  '其实',
  '现在',
  '今天',
  '这周',
]

const memoryDraftPrefixes = [
  '用户表达：',
  '本轮回应：',
  '用户情绪线索：',
  '用户偏好线索：',
  '关系触发：',
  '生命回应：',
  '自我认知触发：',
  '当前回答：',
  '补充：',
]

function splitRefinementClauses(text: string): string[] {
  return text
    .split(/[\n。！？!?,，；;、]/g)
    .map(clause => clause.trim())
    .filter(clause => clause.length >= 2)
}

function stripMemoryDraftPrefixes(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const trimmedLine = line.trim()

      return memoryDraftPrefixes.reduce((current, prefix) => {
        return current.startsWith(prefix) ? current.slice(prefix.length) : current
      }, trimmedLine)
    })
    .join('\n')
    .trim()
}

function pickRefinementEvidenceClause(
  text: string,
  keywords: string[],
): string {
  const clauses = splitRefinementClauses(text)
  const matchedClause = clauses.find(clause => keywords.some(keyword => clause.includes(keyword)))

  return matchedClause ?? clauses[0] ?? text.trim()
}

function buildRefinementSummaryText(
  kind: PrivateMemoryKind,
  userMessage: string,
  assistantReply: string,
): string {
  switch (kind) {
    case 'emotion':
      return pickRefinementEvidenceClause(userMessage, refinementEmotionKeywords)
    case 'preference':
      return pickRefinementEvidenceClause(userMessage, refinementPreferenceKeywords)
    case 'relationship':
      return pickRefinementEvidenceClause(
        `${userMessage}\n${assistantReply}`,
        refinementRelationshipKeywords,
      )
    case 'self':
      return pickRefinementEvidenceClause(
        `${userMessage}\n${assistantReply}`,
        refinementSelfKeywords,
      )
    default:
      return pickRefinementEvidenceClause(userMessage, [])
  }
}

function createMemoryRefinementSummary(
  kind: PrivateMemoryKind,
  userMessage: string,
  assistantReply: string,
): string {
  const prefixMap: Record<PrivateMemoryKind, string> = {
    emotion: '用户情绪：',
    fact: '用户近况：',
    preference: '用户偏好：',
    relationship: '关系事件：',
    self: '自我认知：',
  }

  return `${prefixMap[kind]}${truncateText(buildRefinementSummaryText(kind, userMessage, assistantReply), 22)}`
}

function countMatchingKeywords(text: string, keywords: string[]): number {
  return keywords.filter(keyword => text.includes(keyword)).length
}

function resolveRefinementKindScore(
  kind: PrivateMemoryKind,
  userMessage: string,
  assistantReply: string,
  queryProfile: RecallQueryProfile,
): number {
  const normalizedUserMessage = userMessage.trim().toLowerCase()
  const normalizedAssistantReply = assistantReply.trim().toLowerCase()
  let score = 0

  switch (kind) {
    case 'emotion':
      score += queryProfile.wantsEmotionMemory ? 2 : 0
      score += Math.min(2, countMatchingKeywords(normalizedUserMessage, refinementEmotionKeywords))
      score += Math.min(1, countMatchingKeywords(normalizedAssistantReply, refinementAssistantSupportKeywords))
      break
    case 'preference':
      score += queryProfile.wantsPreferenceMemory ? 2 : 0
      score += Math.min(2, countMatchingKeywords(normalizedUserMessage, refinementPreferenceKeywords))
      score += normalizedUserMessage.includes('更') || normalizedUserMessage.includes('不要') ? 1 : 0
      break
    case 'relationship':
      score += queryProfile.wantsRelationshipMemory ? 2 : 0
      score += Math.min(2, countMatchingKeywords(normalizedUserMessage, refinementRelationshipKeywords))
      score += Math.min(1, countMatchingKeywords(normalizedAssistantReply, refinementAssistantRelationshipKeywords))
      break
    case 'self':
      score += queryProfile.wantsSelfMemory ? 2 : 0
      score += Math.min(2, countMatchingKeywords(normalizedUserMessage, refinementSelfKeywords))
      score += Math.min(1, countMatchingKeywords(normalizedAssistantReply, refinementAssistantSelfKeywords))
      break
    case 'fact':
      score += queryProfile.wantsFactMemory ? 2 : 0
      score += Math.min(2, countMatchingKeywords(normalizedUserMessage, refinementFactKeywords))
      score += normalizedUserMessage.length >= 20 ? 1 : 0
      break
  }

  return score
}

function resolveRefinementKindThreshold(
  kind: PrivateMemoryKind,
  importanceScore: number,
): number {
  switch (kind) {
    case 'emotion':
      return importanceScore >= 5 ? 2 : importanceScore >= 4 ? 3 : 4
    case 'preference':
      return importanceScore >= 4 ? 3 : 4
    case 'relationship':
      return importanceScore >= 4 ? 3 : 4
    case 'self':
      return importanceScore >= 5 ? 4 : 5
    case 'fact':
      return importanceScore >= 5 ? 4 : 5
  }
}

function buildMemoryDraftContent(
  kind: PrivateMemoryKind,
  userMessage: string,
  assistantReply: string,
): string {
  const replySnippet = truncateText(assistantReply.trim(), 72)

  switch (kind) {
    case 'emotion':
      return [
        `用户情绪线索：${pickRefinementEvidenceClause(userMessage, refinementEmotionKeywords)}`,
        `本轮承接：${replySnippet}`,
      ].join('\n')
    case 'preference':
      return [
        `用户偏好线索：${pickRefinementEvidenceClause(userMessage, refinementPreferenceKeywords)}`,
        `本轮回应：${replySnippet}`,
      ].join('\n')
    case 'relationship':
      return [
        `关系触发：${pickRefinementEvidenceClause(userMessage, refinementRelationshipKeywords)}`,
        `生命回应：${replySnippet}`,
      ].join('\n')
    case 'self':
      return [
        `自我认知触发：${pickRefinementEvidenceClause(userMessage, refinementSelfKeywords)}`,
        `当前回答：${replySnippet}`,
      ].join('\n')
    default:
      return [
        `用户表达：${userMessage.trim()}`,
        `本轮回应：${replySnippet}`,
      ].join('\n')
  }
}

function buildRefinementDraftKeywords(
  userMessage: string,
  draftSummary: string,
  kind: PrivateMemoryKind,
): string[] {
  const kindKeywords = kind === 'emotion'
    ? refinementEmotionKeywords
    : kind === 'preference'
      ? refinementPreferenceKeywords
      : kind === 'relationship'
        ? refinementRelationshipKeywords
        : kind === 'self'
          ? refinementSelfKeywords
          : refinementFactKeywords
  const extractedKeywords = [
    ...extractRecallKeywords(userMessage),
    ...extractRecallKeywords(draftSummary),
  ]
    .filter(keyword => !refinementKeywordStopwords.includes(keyword))
    .filter(keyword => !refinementNoiseKeywords.some(noise => keyword.includes(noise)))
  const priorityKeywords = kindKeywords.filter(keyword => userMessage.includes(keyword))

  return [...new Set([...priorityKeywords, ...extractedKeywords])]
    .filter(keyword => keyword.length >= 2)
    .slice(0, 6)
}

function looksLikeStableFactStatement(userMessage: string): boolean {
  const normalizedUserMessage = userMessage.trim().toLowerCase()

  if (!normalizedUserMessage || refinementNoiseKeywords.some(keyword => normalizedUserMessage.includes(keyword))) {
    return false
  }

  const hasFactKeyword = refinementFactKeywords.some(keyword => normalizedUserMessage.includes(keyword))
  const hasExplicitSignal = /\d|明天|后天|昨天|本周|周末|今晚|明早/u.test(normalizedUserMessage)

  return hasFactKeyword || hasExplicitSignal
}

function shouldPromoteToLongTerm(
  kind: PrivateMemoryKind,
  importanceScore: number,
): MemoryRetention {
  if (kind === 'preference' || kind === 'self') {
    return 'long-term'
  }

  if (kind === 'relationship' && importanceScore >= 3) {
    return 'long-term'
  }

  if (kind === 'fact' && importanceScore >= 4) {
    return 'long-term'
  }

  if (kind === 'emotion' && importanceScore >= 5) {
    return 'long-term'
  }

  return 'short-term'
}

function resolveRefinementImportanceScore(
  userMessage: string,
  assistantReply: string,
  queryProfile: RecallQueryProfile,
  recalledMemoryEntries: PrivateMemoryEntry[],
): number {
  let score = 2

  if (userMessage.trim().length >= 18) {
    score += 1
  }

  if (assistantReply.trim().length >= 24) {
    score += 1
  }

  if (
    queryProfile.wantsEmotionMemory
    || queryProfile.wantsPreferenceMemory
    || queryProfile.wantsRelationshipMemory
    || queryProfile.wantsSelfMemory
  ) {
    score += 1
  }

  const recalledKeywordSet = new Set(
    recalledMemoryEntries.flatMap(entry => entry.keywords.map(keyword => keyword.toLowerCase())),
  )
  const currentKeywords = extractRecallKeywords(userMessage)
  const repeatedContextHits = currentKeywords.filter(keyword => recalledKeywordSet.has(keyword)).length

  if (repeatedContextHits > 0) {
    score += 1
  }

  return Math.max(1, Math.min(5, score))
}

function resolveRefinementKinds(
  queryProfile: RecallQueryProfile,
  userMessage: string,
): PrivateMemoryKind[] {
  const kinds: PrivateMemoryKind[] = []

  if (queryProfile.wantsPreferenceMemory) {
    kinds.push('preference')
  }

  if (queryProfile.wantsEmotionMemory) {
    kinds.push('emotion')
  }

  if (queryProfile.wantsRelationshipMemory) {
    kinds.push('relationship')
  }

  if (queryProfile.wantsSelfMemory) {
    kinds.push('self')
  }

  if (queryProfile.wantsFactMemory || (kinds.length === 0 && looksLikeStableFactStatement(userMessage))) {
    kinds.push('fact')
  }

  return [...new Set(kinds)].slice(0, 2)
}

function createSessionMemoryDrafts(input: RefineSessionMemoriesInput): CreatePrivateMemoryEntryInput[] {
  const queryProfile = buildRecallQueryProfile(input.userMessage)
  const kinds = resolveRefinementKinds(queryProfile, input.userMessage)

  if (kinds.length === 0) {
    return []
  }

  const importanceScore = resolveRefinementImportanceScore(
    input.userMessage,
    input.assistantReply,
    queryProfile,
    input.recalledMemoryEntries ?? [],
  )

  if (importanceScore < 3) {
    return []
  }

  const eligibleKinds = kinds.filter((kind) => {
    const kindScore = resolveRefinementKindScore(
      kind,
      input.userMessage,
      input.assistantReply,
      queryProfile,
    )

    return kindScore >= resolveRefinementKindThreshold(kind, importanceScore)
  })

  return eligibleKinds.map((kind) => {
    const summary = createMemoryRefinementSummary(kind, input.userMessage, input.assistantReply)
    const retention = shouldPromoteToLongTerm(kind, importanceScore)
    const keywords = buildRefinementDraftKeywords(input.userMessage, summary, kind)

    return {
      content: buildMemoryDraftContent(kind, input.userMessage, input.assistantReply),
      importanceScore,
      keywords,
      kind,
      lifeId: input.lifeId,
      retention,
      sourceSessionId: input.sessionId,
      summary,
    }
  })
}

function computeKeywordOverlap(leftKeywords: string[], rightKeywords: string[]): number {
  if (leftKeywords.length === 0 || rightKeywords.length === 0) {
    return 0
  }

  const leftSet = new Set(leftKeywords.map(keyword => keyword.toLowerCase()))
  const rightSet = new Set(rightKeywords.map(keyword => keyword.toLowerCase()))
  const intersectionCount = [...leftSet].filter(keyword => rightSet.has(keyword)).length

  return intersectionCount / Math.max(leftSet.size, rightSet.size)
}

function scoreMemoryDraftSimilarity(
  entry: PrivateMemoryEntry,
  draft: CreatePrivateMemoryEntryInput,
): number {
  if (entry.kind !== draft.kind) {
    return 0
  }

  const entrySummary = entry.summary.toLowerCase()
  const draftSummary = draft.summary.toLowerCase()
  const normalizedEntryContent = stripMemoryDraftPrefixes(entry.content).toLowerCase()
  const normalizedDraftContent = stripMemoryDraftPrefixes(draft.content).toLowerCase()
  const contentKeywordOverlap = computeKeywordOverlap(
    extractRecallKeywords(normalizedEntryContent),
    extractRecallKeywords(normalizedDraftContent),
  )

  let score = 0

  if (entrySummary === draftSummary) {
    score = 1
  }
  else if (entrySummary.includes(draftSummary) || draftSummary.includes(entrySummary)) {
    score = 0.84
  }

  score = Math.max(score, computeKeywordOverlap(entry.keywords, draft.keywords ?? []))
  score = Math.max(score, contentKeywordOverlap)

  if (
    normalizedEntryContent.includes(normalizedDraftContent)
    || normalizedDraftContent.includes(normalizedEntryContent)
  ) {
    score = Math.max(score, 0.78)
  }

  if (entry.retention === draft.retention) {
    score += 0.04
  }

  return Math.min(score, 1)
}

function mergePrivateMemoryEntry(
  entry: PrivateMemoryEntry,
  draft: CreatePrivateMemoryEntryInput,
  refinedAt: string,
): PrivateMemoryEntry {
  const nextRetention = entry.retention === 'long-term' || draft.retention === 'long-term'
    ? 'long-term'
    : entry.retention
  const currentScore = getPrivateMemoryCurrentScore(entry, refinedAt)
  const mergedContent = entry.content.includes(draft.content)
    ? entry.content
    : `${entry.content}\n补充：${draft.content}`
  const nextReinforcementScore = clampMemoryScore(
    entry.reinforcementScore + 6 + ((draft.importanceScore ?? entry.importanceScore) * 4),
  )

  return parsePrivateMemoryEntry({
    ...entry,
    content: mergedContent,
    currentScore: clampMemoryScore(
      Math.max(currentScore, getInitialCurrentScore(draft.importanceScore ?? 3, nextRetention, entry.kind))
      + 10
      + ((draft.importanceScore ?? 3) * 4),
    ),
    halfLifeDays: Math.max(
      entry.halfLifeDays,
      getBaseHalfLifeDays(nextRetention, entry.kind, Math.max(entry.importanceScore, draft.importanceScore ?? 3)),
    )
    + Math.round(nextReinforcementScore / 16),
    importanceScore: Math.max(entry.importanceScore, draft.importanceScore ?? 3),
    keywords: [...new Set([...entry.keywords, ...(draft.keywords ?? [])])],
    reinforcementScore: nextReinforcementScore,
    retention: nextRetention,
    scoreUpdatedAt: refinedAt,
    sourceSessionId: draft.sourceSessionId,
    summary: normalizeMemorySummary(
      entry.summary.length <= draft.summary.length ? entry.summary : draft.summary,
      mergedContent,
    ),
    updatedAt: refinedAt,
  })
}

/**
 * 判断候选草稿是否为现有记忆带来足够新的信息。
 *
 * Use when:
 * - 提炼链路需要避免把同一轮或高度重复的表达反复合并回旧记忆
 * - 需要区分“值得强化的新增信息”和“只是重复说了一遍”
 *
 * Expects:
 * - `entry` 与 `draft` 已经被判断为高相似度候选
 *
 * Returns:
 * - `true` 表示草稿包含足够新的增量信息
 * - `false` 表示本轮草稿应直接跳过，不再制造重复补充
 */
function hasMeaningfulDraftDelta(
  entry: PrivateMemoryEntry,
  draft: CreatePrivateMemoryEntryInput,
): boolean {
  const normalizedEntryContent = stripMemoryDraftPrefixes(entry.content).toLowerCase()
  const normalizedDraftContent = stripMemoryDraftPrefixes(draft.content).toLowerCase()

  if (!normalizedDraftContent) {
    return false
  }

  if (
    normalizedEntryContent.includes(normalizedDraftContent)
    || normalizedDraftContent.includes(normalizedEntryContent)
  ) {
    return false
  }

  const draftLines = normalizedDraftContent
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)

  const novelLines = draftLines.filter((line) => {
    if (line.length < 10) {
      return false
    }

    return !normalizedEntryContent.includes(line)
  })

  if (novelLines.length > 0) {
    return true
  }

  const keywordOverlap = computeKeywordOverlap(entry.keywords, draft.keywords ?? [])

  if (keywordOverlap < 0.95) {
    return true
  }

  return false
}

/**
 * 记录一次记忆召回。
 *
 * Use when:
 * - 某轮会话已经实际使用了这些记忆
 * - 需要为后续强化、遗忘或排序留下召回痕迹
 *
 * Expects:
 * - `recalledAt` 为本轮召回发生的时间
 *
 * Returns:
 * - 已更新召回次数与最后召回时间的记忆列表
 */
export function recordPrivateMemoryRecall(
  entries: PrivateMemoryEntry[],
  recalledAt = new Date().toISOString(),
): PrivateMemoryEntry[] {
  return entries.map(entry => parsePrivateMemoryEntry({
    ...entry,
    currentScore: clampMemoryScore(
      getPrivateMemoryCurrentScore(entry, recalledAt)
      + 12
      + (entry.importanceScore * 4)
      + ((entry.reinforcementScore + getRecallReinforcementDelta(entry)) * 0.08),
    ),
    halfLifeDays: Math.max(
      entry.halfLifeDays,
      getBaseHalfLifeDays(entry.retention, entry.kind, entry.importanceScore),
    )
    + Math.round((entry.reinforcementScore + getRecallReinforcementDelta(entry)) / 14),
    lastRecalledAt: recalledAt,
    reinforcementScore: clampMemoryScore(entry.reinforcementScore + getRecallReinforcementDelta(entry)),
    retrievalCount: entry.retrievalCount + 1,
    scoreUpdatedAt: recalledAt,
  }))
}

export function refineSessionMemories(
  input: RefineSessionMemoriesInput,
): RefineSessionMemoriesResult {
  const refinedAt = new Date().toISOString()
  const drafts = createSessionMemoryDrafts(input)
  const createdEntries: PrivateMemoryEntry[] = []
  const mergedEntries: PrivateMemoryEntry[] = []
  let skippedDraftCount = 0
  let workingEntries = [...input.existingEntries]

  for (const draft of drafts) {
    const mergeTarget = [...workingEntries]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .find(entry => scoreMemoryDraftSimilarity(entry, draft) >= 0.74)

    if (mergeTarget && !hasMeaningfulDraftDelta(mergeTarget, draft)) {
      skippedDraftCount += 1
      continue
    }

    if (!mergeTarget) {
      const createdEntry = createPrivateMemoryEntry(draft)
      createdEntries.push(createdEntry)
      workingEntries = [...workingEntries, createdEntry]
      continue
    }

    const mergedEntry = mergePrivateMemoryEntry(mergeTarget, draft, refinedAt)
    mergedEntries.push(mergedEntry)
    workingEntries = workingEntries.map(entry =>
      entry.entryId === mergedEntry.entryId ? mergedEntry : entry,
    )
  }

  return {
    createdEntries,
    mergedEntries,
    skippedDraftCount,
  }
}

/**
 * 将结构化记忆整理为模型可消费的提示上下文。
 *
 * Use when:
 * - 在会话调用前，为模型准备稳定的召回摘要
 *
 * Expects:
 * - 传入的应当是本轮已经选中的记忆，而不是全部记忆
 *
 * Returns:
 * - 适合直接写入系统提示的中文文本
 */
export function buildPrivateMemoryPromptContext(entries: PrivateMemoryEntry[]): string {
  if (entries.length === 0) {
    return '当前没有可注入本轮对话的结构化私有记忆。'
  }

  const lines = entries.map((entry, index) =>
    `${index + 1}. [${entry.kind} / ${entry.retention} / 重要度${entry.importanceScore} / 召回${entry.retrievalCount}] ${entry.summary}：${entry.content}`,
  )

  return lines.join('\n')
}
