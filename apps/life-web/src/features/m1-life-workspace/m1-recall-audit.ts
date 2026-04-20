import type { InferOutput } from 'valibot'

import type { M1MemoryRagReport } from './m1-memory-rag'

import {
  array,
  boolean,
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
const RecallSourceSchema = picklist(['duckdb', 'hybrid', 'memory', 'vector'])
const EmbeddingSourceSchema = picklist(['external', 'fallback-local'])

const M1MemoryRagReportEntrySchema = object({
  currentScore: number(),
  entryId: NonEmptyStringSchema,
  finalScore: number(),
  kindBoost: number(),
  keywordBoost: number(),
  matchedKeywords: array(NonEmptyStringSchema),
  rerankScore: number(),
  retrievalCount: number(),
  retrievalSource: RecallSourceSchema,
  summary: NonEmptyStringSchema,
  temporalRelevance: number(),
  vectorSimilarity: number(),
})

const M1MemoryRagReportSchema = object({
  embeddingModel: nullable(NonEmptyStringSchema),
  embeddingSource: EmbeddingSourceSchema,
  fallbackUsed: boolean(),
  finalCandidateCount: number(),
  generatedAt: NonEmptyStringSchema,
  keywordCoverage: number(),
  memoryAnchorPoolSize: number(),
  mergedPoolSize: number(),
  notes: array(NonEmptyStringSchema),
  query: NonEmptyStringSchema,
  querySpecificity: picklist(['broad', 'focused']),
  rerankLimit: number(),
  retrievedSource: RecallSourceSchema,
  retrievedTerms: array(NonEmptyStringSchema),
  scalarPoolSize: number(),
  sourceBreakdown: object({
    duckdb: number(),
    hybrid: number(),
    memory: number(),
    vector: number(),
  }),
  topScoreGap: number(),
  topEntries: array(M1MemoryRagReportEntrySchema),
  vectorEnabled: boolean(),
  vectorMinimumSimilarity: number(),
  vectorPoolSize: number(),
})

const M1MemoryRecallAuditTriggerSchema = picklist(['proactive', 'reply'])

const M1MemoryRecallAuditRecordSchema = object({
  auditId: NonEmptyStringSchema,
  createdAt: NonEmptyStringSchema,
  lifeId: NonEmptyStringSchema,
  report: M1MemoryRagReportSchema,
  sessionId: nullable(NonEmptyStringSchema),
  trigger: M1MemoryRecallAuditTriggerSchema,
})

/**
 * 记忆召回审计记录。
 *
 * Use when:
 * - 需要把每轮正式 RAG / rerank 结果稳定写入本地审计层
 * - 需要在刷新后继续保留召回来源、候选池规模和 top entries
 *
 * Expects:
 * - `report` 必须是已经完成运行时校验的召回报告
 *
 * Returns:
 * - 可持久化的召回审计记录
 */
export type M1MemoryRecallAuditRecord = InferOutput<typeof M1MemoryRecallAuditRecordSchema>

/**
 * 创建一条召回审计记录。
 *
 * Use when:
 * - 普通回复或主动消息完成本轮召回后，需要写入稳定审计层
 *
 * Expects:
 * - `lifeId` 必填
 * - `sessionId` 允许为空，表示本轮审计不绑定特定会话
 *
 * Returns:
 * - 通过运行时校验的召回审计记录
 */
export function createM1MemoryRecallAuditRecord(input: {
  lifeId: string
  report: M1MemoryRagReport
  sessionId?: null | string
  trigger: 'proactive' | 'reply'
}): M1MemoryRecallAuditRecord {
  return parse(M1MemoryRecallAuditRecordSchema, {
    auditId: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    lifeId: input.lifeId,
    report: input.report,
    sessionId: input.sessionId ?? null,
    trigger: input.trigger,
  })
}

/**
 * 解析召回审计记录。
 *
 * Before:
 * - localforage 中的未知对象
 *
 * After:
 * - `M1MemoryRecallAuditRecord`
 */
export function parseM1MemoryRecallAuditRecord(input: unknown): M1MemoryRecallAuditRecord {
  return parse(M1MemoryRecallAuditRecordSchema, input)
}
