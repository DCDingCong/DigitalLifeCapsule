import { createPrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import { describe, expect, it, vi } from 'vitest'

import { createM1MemoryRagRuntime } from './m1-memory-rag'

describe('m1-memory-rag', () => {
  it('uses duckdb recall pool before reranking and pads missing results from memory fallback', async () => {
    const targetLifeId = 'life-test'
    const emotionEntry = createPrivateMemoryEntry({
      content: '用户最近对周会持续焦虑，提到周会前会心慌。',
      importanceScore: 5,
      kind: 'emotion',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: '用户最近对周会持续焦虑',
    })
    const preferenceEntry = createPrivateMemoryEntry({
      content: '用户更喜欢在晚间慢慢聊，不喜欢被催促。',
      importanceScore: 4,
      kind: 'preference',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: '用户偏好晚间慢聊',
    })

    const runtime = createM1MemoryRagRuntime({
      createEmbeddingProvider() {
        return null
      },
      async createSpike() {
        return {
          async close() {},
          getSchemaSql() {
            return []
          },
          async getStatus() {
            return {
              schemaReady: true,
              tableNames: ['dlc_memory_entries'],
              vectorTableReady: true,
            }
          },
          async ingestEntries() {},
          async listByLifeId() {
            return []
          },
          async searchRecallPool() {
            return [
              {
                matchedTerms: ['周会', '焦虑'],
                row: {
                  content: emotionEntry.content,
                  createdAt: emotionEntry.createdAt,
                  currentScore: emotionEntry.currentScore,
                  entryId: emotionEntry.entryId,
                  eventAt: emotionEntry.eventAt,
                  halfLifeDays: emotionEntry.halfLifeDays,
                  importanceScore: emotionEntry.importanceScore,
                  keywordsText: emotionEntry.keywords.join(' '),
                  kind: emotionEntry.kind,
                  lastRecalledAt: emotionEntry.lastRecalledAt,
                  lifeId: emotionEntry.lifeId,
                  reinforcementScore: emotionEntry.reinforcementScore,
                  retention: emotionEntry.retention,
                  retrievalCount: emotionEntry.retrievalCount,
                  scoreUpdatedAt: emotionEntry.scoreUpdatedAt,
                  sourceSessionId: emotionEntry.sourceSessionId,
                  summary: emotionEntry.summary,
                  updatedAt: emotionEntry.updatedAt,
                },
              },
            ]
          },
          async searchScalar() {
            return []
          },
          async upsertEmbeddings() {},
        }
      },
    })

    const result = await runtime.query({
      entries: [emotionEntry, preferenceEntry],
      lifeId: targetLifeId,
      limit: 2,
      query: '我最近一想到周会就焦虑，还是想晚上慢慢聊。',
    })

    expect(result.retrievedSource).toBe('hybrid')
    expect(result.candidates).toHaveLength(2)
    expect(result.candidates[0]?.entry.entryId).toBe(emotionEntry.entryId)
    expect(result.fallbackUsed).toBe(false)
    expect(result.report.embeddingSource).toBe('fallback-local')
    expect(result.report.retrievedSource).toBe('hybrid')
    expect(result.report.querySpecificity).toBe('focused')
    expect(result.report.keywordCoverage).toBeGreaterThan(0)
    expect(result.report.scalarPoolSize).toBe(1)
    expect(result.report.sourceBreakdown.hybrid).toBeGreaterThan(0)
    expect(result.report.topScoreGap).toBeGreaterThan(0)
    expect(result.report.topEntries[0]?.retrievalSource).toBe('hybrid')
  })

  it('falls back to memory rerank when duckdb runtime cannot initialize', async () => {
    const targetLifeId = 'life-test'
    const preferenceEntry = createPrivateMemoryEntry({
      content: '用户喜欢被称呼为阿澄，也更喜欢夜间慢聊。',
      importanceScore: 5,
      kind: 'preference',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: '用户喜欢被称呼为阿澄',
    })

    const runtime = createM1MemoryRagRuntime({
      createEmbeddingProvider() {
        return null
      },
      async createSpike() {
        throw new Error('DuckDB 初始化失败')
      },
    })

    const result = await runtime.query({
      entries: [preferenceEntry],
      lifeId: targetLifeId,
      limit: 1,
      query: '之后还是叫我阿澄吧。',
    })

    expect(result.retrievedSource).toBe('memory')
    expect(result.candidates[0]?.entry.entryId).toBe(preferenceEntry.entryId)
    expect(result.fallbackUsed).toBe(true)
    expect(runtime.getStatus().mode).toBe('degraded')
    expect(result.report.embeddingSource).toBe('fallback-local')
    expect(result.report.vectorPoolSize).toBe(0)
    expect(result.report.querySpecificity).toBe('broad')
    expect(result.report.sourceBreakdown.memory).toBeGreaterThan(0)
  })

  it('uses vector recall when duckdb has no scalar hits but the query is semantically similar', async () => {
    const targetLifeId = 'life-test'
    const emotionEntry = createPrivateMemoryEntry({
      content: '用户每次准备做周报之前都会焦虑，尤其怕被临时追问细节。',
      importanceScore: 5,
      kind: 'emotion',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: '用户做周报前容易焦虑',
    })
    const unrelatedEntry = createPrivateMemoryEntry({
      content: '用户喜欢在深夜慢慢聊，也更喜欢被温和地提醒。',
      importanceScore: 3,
      kind: 'preference',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: '用户偏好深夜慢聊',
    })

    const runtime = createM1MemoryRagRuntime({
      createEmbeddingProvider() {
        return null
      },
      async createSpike() {
        return {
          async close() {},
          getSchemaSql() {
            return []
          },
          async getStatus() {
            return {
              schemaReady: true,
              tableNames: ['dlc_memory_entries', 'dlc_memory_embeddings'],
              vectorTableReady: true,
            }
          },
          async ingestEntries() {},
          async listByLifeId() {
            return []
          },
          async searchRecallPool() {
            return []
          },
          async searchScalar() {
            return []
          },
          async upsertEmbeddings() {},
        }
      },
    })

    const result = await runtime.query({
      entries: [emotionEntry, unrelatedEntry],
      lifeId: targetLifeId,
      limit: 2,
      query: '我最近一想到写周报就开始紧张，怕别人追问我细节。',
    })

    expect(result.retrievedSource).toBe('vector')
    expect(result.fallbackUsed).toBe(false)
    expect(result.candidates[0]?.entry.entryId).toBe(emotionEntry.entryId)
    expect(result.report.vectorPoolSize).toBeGreaterThan(0)
    expect(result.report.topEntries[0]?.retrievalSource).toBe('vector')
    expect(result.report.topEntries[0]?.vectorSimilarity).toBeGreaterThan(0.18)
  })

  it('uses external embedding provider when configured and records the source in the report', async () => {
    const targetLifeId = 'life-test'
    const emotionEntry = createPrivateMemoryEntry({
      content: '用户一想到周报答辩就会焦虑，担心别人突然追问细节。',
      importanceScore: 5,
      kind: 'emotion',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: '用户面对周报答辩会焦虑',
    })

    const embedTexts = vi.fn(async ({ inputs }: { inputs: string[] }) =>
      inputs.map((_, index) => Array.from({ length: 6 }, (_, offset) => (index + 1) * (offset + 1))),
    )

    const runtime = createM1MemoryRagRuntime({
      createEmbeddingProvider() {
        return {
          embedTexts,
          model: 'doubao-embedding-test',
        }
      },
      async createSpike() {
        return {
          async close() {},
          getSchemaSql() {
            return []
          },
          async getStatus() {
            return {
              schemaReady: true,
              tableNames: ['dlc_memory_entries', 'dlc_memory_embeddings'],
              vectorTableReady: true,
            }
          },
          async ingestEntries() {},
          async listByLifeId() {
            return []
          },
          async searchRecallPool() {
            return []
          },
          async searchScalar() {
            return []
          },
          async upsertEmbeddings() {},
        }
      },
    })

    const result = await runtime.query({
      entries: [emotionEntry],
      lifeId: targetLifeId,
      limit: 1,
      query: '我一想到答辩就开始发慌。',
    })

    expect(embedTexts).toHaveBeenCalled()
    expect(result.report.embeddingSource).toBe('external')
    expect(result.report.embeddingModel).toBe('doubao-embedding-test')
  })

  it('keeps memory anchors in the merged pool when vector hits miss the strongest lexical memory', async () => {
    const targetLifeId = 'life-test'
    const exactEntry = createPrivateMemoryEntry({
      content: 'budget-review-panic user gets tense before the weekly review',
      importanceScore: 5,
      kind: 'emotion',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: 'budget-review-panic weekly review stress',
    })
    const vectorEntry = createPrivateMemoryEntry({
      content: 'late-night-playlist user prefers calm music before sleep',
      importanceScore: 2,
      kind: 'preference',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: 'late-night-playlist calm music',
    })

    const embedTexts = vi.fn(async ({ inputs }: { inputs: string[] }) =>
      inputs.map((input) => {
        if (input.includes('late-night-playlist') || input.includes('budget panic before review')) {
          return [1, 0, 0, 0]
        }

        if (input.includes('budget-review-panic')) {
          return [0, 1, 0, 0]
        }

        return [0, 0, 1, 0]
      }),
    )

    const runtime = createM1MemoryRagRuntime({
      createEmbeddingProvider() {
        return {
          embedTexts,
          model: 'calibration-test',
        }
      },
      async createSpike() {
        return {
          async close() {},
          getSchemaSql() {
            return []
          },
          async getStatus() {
            return {
              schemaReady: true,
              tableNames: ['dlc_memory_entries', 'dlc_memory_embeddings'],
              vectorTableReady: true,
            }
          },
          async ingestEntries() {},
          async listByLifeId() {
            return []
          },
          async searchRecallPool() {
            return []
          },
          async searchScalar() {
            return []
          },
          async upsertEmbeddings() {},
        }
      },
    })

    await runtime.primeEntries([exactEntry, vectorEntry])

    const result = await runtime.query({
      entries: [exactEntry, vectorEntry],
      lifeId: targetLifeId,
      limit: 1,
      query: 'budget panic before review',
    })

    expect(result.retrievedSource).toBe('vector')
    expect(result.candidates[0]?.entry.entryId).toBe(exactEntry.entryId)
    expect(result.report.memoryAnchorPoolSize).toBeGreaterThan(0)
    expect(result.report.topEntries[0]?.retrievalSource).toBe('memory')
  })

  it('raises vector similarity threshold for specific lexical queries', async () => {
    const targetLifeId = 'life-test'
    const weakVectorEntry = createPrivateMemoryEntry({
      content: 'review-helper note about staying steady during a meeting',
      importanceScore: 3,
      kind: 'fact',
      lifeId: targetLifeId,
      retention: 'long-term',
      summary: 'review-helper steady meeting note',
    })

    const embedTexts = vi.fn(async ({ inputs }: { inputs: string[] }) =>
      inputs.map((input) => {
        if (input.includes('review-helper')) {
          return [0.2, 0.98, 0, 0]
        }

        if (input.includes('review panic')) {
          return [1, 0, 0, 0]
        }

        return [0, 0, 1, 0]
      }),
    )

    const runtime = createM1MemoryRagRuntime({
      createEmbeddingProvider() {
        return {
          embedTexts,
          model: 'calibration-test',
        }
      },
      async createSpike() {
        return {
          async close() {},
          getSchemaSql() {
            return []
          },
          async getStatus() {
            return {
              schemaReady: true,
              tableNames: ['dlc_memory_entries', 'dlc_memory_embeddings'],
              vectorTableReady: true,
            }
          },
          async ingestEntries() {},
          async listByLifeId() {
            return []
          },
          async searchRecallPool() {
            return []
          },
          async searchScalar() {
            return []
          },
          async upsertEmbeddings() {},
        }
      },
    })

    await runtime.primeEntries([weakVectorEntry])

    const result = await runtime.query({
      entries: [weakVectorEntry],
      lifeId: targetLifeId,
      limit: 1,
      query: 'review panic',
    })

    expect(result.retrievedSource).toBe('memory')
    expect(result.report.vectorMinimumSimilarity).toBe(0.22)
    expect(result.report.vectorPoolSize).toBe(0)
    expect(result.fallbackUsed).toBe(true)
  })
})
