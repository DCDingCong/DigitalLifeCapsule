import type { MemoryRecallCandidate, PrivateMemoryEntry } from '@digital-life-capsule/life-memory'
import type {
  DuckDbMemoryEmbeddingRow,
  DuckDbMemoryRecallPoolRow,
  DuckDbMemorySpike,
} from '@digital-life-capsule/life-memory-duckdb'
import type { M1EmbeddingProvider } from './m1-embedding-client'

import {
  buildPrivateMemoryEmbeddingText,
  calculatePrivateMemoryEmbeddingCosineSimilarity,
  createPrivateMemoryEmbedding,
  DefaultPrivateMemoryEmbeddingDimensions,
  extractPrivateMemoryRecallKeywords,
  selectPrivateMemoryRecallCandidates,
} from '@digital-life-capsule/life-memory'

import { createM1OpenAiCompatibleEmbeddingProvider } from './m1-embedding-client'

/**
 * M1 正式记忆 RAG 查询输入。
 *
 * Use when:
 * - 单生命会话准备调用模型前，需要执行“候选召回 + rerank”
 * - 主动消息也需要使用同一套记忆检索口径
 *
 * Expects:
 * - `entries` 为当前生命的完整结构化记忆集合
 * - `query` 为当前轮的召回查询，可来自用户输入或主动触达原因
 *
 * Returns:
 * - 可传给正式记忆 RAG 运行时的查询参数
 */
export interface M1MemoryRagQueryInput {
  entries: PrivateMemoryEntry[]
  lifeId: string
  limit?: number
  query: string
  referenceAt?: string
}

/**
 * M1 正式记忆 RAG 查询结果。
 *
 * Use when:
 * - 需要观察这一轮到底走了 DuckDB 候选召回还是仅走内存 fallback
 * - 需要把第一阶段召回结果与第二阶段 rerank 结果区分开
 *
 * Returns:
 * - 当前轮记忆 RAG 的结果摘要
 */
export interface M1MemoryRagQueryResult {
  candidates: MemoryRecallCandidate[]
  fallbackUsed: boolean
  report: M1MemoryRagReport
  retrievedPoolSize: number
  retrievedSource: 'duckdb' | 'hybrid' | 'memory' | 'vector'
  retrievedTerms: string[]
}

/**
 * 单条召回候选的可观测性结果。
 *
 * Use when:
 * - 需要解释某条记忆为什么会进入最终上下文
 * - 需要把 scalar / vector / rerank 的分数拆开给调试面板看
 *
 * Returns:
 * - 单条候选的召回解释对象
 */
export interface M1MemoryRagReportEntry {
  currentScore: number
  entryId: string
  finalScore: number
  kindBoost: number
  keywordBoost: number
  matchedKeywords: string[]
  rerankScore: number
  retrievalCount: number
  retrievalSource: 'duckdb' | 'hybrid' | 'memory' | 'vector'
  summary: string
  temporalRelevance: number
  vectorSimilarity: number
}

/**
 * 本轮 RAG / rerank 观测报告。
 *
 * Use when:
 * - 需要查看本轮是走了 DuckDB、向量召回，还是纯内存 fallback
 * - 需要把候选池规模、最终命中和各阶段分数暴露给 UI
 *
 * Returns:
 * - 可直接写进调试面板或召回日志的结构化报告
 */
export interface M1MemoryRagReport {
  embeddingModel: null | string
  embeddingSource: 'external' | 'fallback-local'
  fallbackUsed: boolean
  finalCandidateCount: number
  generatedAt: string
  keywordCoverage: number
  memoryAnchorPoolSize: number
  mergedPoolSize: number
  notes: string[]
  query: string
  querySpecificity: 'broad' | 'focused'
  rerankLimit: number
  retrievedSource: M1MemoryRagQueryResult['retrievedSource']
  retrievedTerms: string[]
  scalarPoolSize: number
  sourceBreakdown: Record<M1MemoryRagSource, number>
  topScoreGap: number
  topEntries: M1MemoryRagReportEntry[]
  vectorEnabled: boolean
  vectorMinimumSimilarity: number
  vectorPoolSize: number
}

/**
 * M1 正式记忆 RAG 运行时状态。
 *
 * Use when:
 * - 需要向调试面板或状态文案暴露当前是否已经启用 DuckDB 链路
 *
 * Returns:
 * - 当前运行时状态摘要
 */
export interface M1MemoryRagStatus {
  lastError: string | null
  mode: 'degraded' | 'idle' | 'initializing' | 'ready'
  usingDuckDb: boolean
}

/**
 * M1 正式记忆 RAG 运行时。
 *
 * Use when:
 * - 需要把 DuckDB 第一阶段召回正式接进当前产品链路
 * - 需要保持 DuckDB 失败时仍能自动退回到纯内存 rerank
 *
 * Returns:
 * - 可执行候选召回与 rerank 的运行时
 */
export interface M1MemoryRagRuntime {
  getStatus: () => M1MemoryRagStatus
  primeEntries: (entries: PrivateMemoryEntry[]) => Promise<void>
  query: (input: M1MemoryRagQueryInput) => Promise<M1MemoryRagQueryResult>
}

interface CreateM1MemoryRagRuntimeOptions {
  createEmbeddingProvider?: () => M1EmbeddingProvider | null
  createSpike?: () => Promise<DuckDbMemorySpike>
}

function resolveErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return String(error)
}

function canInitializeDuckDbInCurrentRuntime(): boolean {
  return typeof Worker !== 'undefined' && typeof window !== 'undefined'
}

function toDuckDbHitMap(
  entries: PrivateMemoryEntry[],
  hits: DuckDbMemoryRecallPoolRow[],
): PrivateMemoryEntry[] {
  const entryMap = new Map(entries.map(entry => [entry.entryId, entry]))

  return hits
    .map(hit => entryMap.get(hit.row.entryId) ?? null)
    .filter((entry): entry is PrivateMemoryEntry => entry !== null)
}

type M1MemoryRagSource = M1MemoryRagQueryResult['retrievedSource']

interface M1MemoryRagSourceSignal {
  matchedTerms: string[]
  source: M1MemoryRagSource
  vectorSimilarity: number
}

type M1EmbeddingSource = M1MemoryRagReport['embeddingSource']

interface M1EmbeddingResolution {
  embedding: number[]
  model: null | string
  source: M1EmbeddingSource
}

function buildM1MemoryRagSignalMap(
  scalarHits: DuckDbMemoryRecallPoolRow[],
  vectorHits: Array<{ entry: PrivateMemoryEntry, similarity: number }>,
): Map<string, M1MemoryRagSourceSignal> {
  const signalMap = new Map<string, M1MemoryRagSourceSignal>()

  for (const hit of scalarHits) {
    signalMap.set(hit.row.entryId, {
      matchedTerms: hit.matchedTerms,
      source: 'duckdb',
      vectorSimilarity: 0,
    })
  }

  for (const hit of vectorHits) {
    const currentSignal = signalMap.get(hit.entry.entryId)

    if (!currentSignal) {
      signalMap.set(hit.entry.entryId, {
        matchedTerms: [],
        source: 'vector',
        vectorSimilarity: hit.similarity,
      })
      continue
    }

    signalMap.set(hit.entry.entryId, {
      matchedTerms: currentSignal.matchedTerms,
      source: 'hybrid',
      vectorSimilarity: Math.max(currentSignal.vectorSimilarity, hit.similarity),
    })
  }

  return signalMap
}

function resolveM1MemoryRetrievedSource(signalMap: Map<string, M1MemoryRagSourceSignal>): M1MemoryRagSource {
  const signalSources = [...signalMap.values()].map(signal => signal.source)

  if (signalSources.includes('hybrid')) {
    return 'hybrid'
  }

  if (signalSources.includes('duckdb') && signalSources.includes('vector')) {
    return 'hybrid'
  }

  if (signalSources.includes('duckdb')) {
    return 'duckdb'
  }

  if (signalSources.includes('vector')) {
    return 'vector'
  }

  return 'memory'
}

function resolveM1MemoryQuerySpecificity(query: string, retrievedTerms: string[]): 'broad' | 'focused' {
  const normalizedQuery = query.trim()

  if (retrievedTerms.length >= 3 || normalizedQuery.length >= 24) {
    return 'focused'
  }

  return 'broad'
}

function buildM1MemorySourceBreakdown(
  entries: Array<Pick<M1MemoryRagReportEntry, 'retrievalSource'>>,
): Record<M1MemoryRagSource, number> {
  return entries.reduce<Record<M1MemoryRagSource, number>>((accumulator, entry) => {
    accumulator[entry.retrievalSource] += 1
    return accumulator
  }, {
    duckdb: 0,
    hybrid: 0,
    memory: 0,
    vector: 0,
  })
}

function resolveM1MemoryKeywordCoverage(
  entries: Array<Pick<M1MemoryRagReportEntry, 'matchedKeywords'>>,
  retrievedTerms: string[],
): number {
  if (retrievedTerms.length === 0) {
    return 0
  }

  const matchedKeywords = new Set(entries.flatMap(entry => entry.matchedKeywords))
  return Math.min(1, matchedKeywords.size / retrievedTerms.length)
}

async function selectCachedVectorHits(
  entries: PrivateMemoryEntry[],
  queryEmbedding: M1EmbeddingResolution,
  entryEmbeddingCache: Map<string, number[]>,
  limit: number,
  minimumSimilarity: number,
): Promise<Array<{ entry: PrivateMemoryEntry, similarity: number }>> {
  return entries
    .map((entry) => {
      const cachedEmbedding = entryEmbeddingCache.get(entry.entryId)
        ?? createPrivateMemoryEmbedding(
          buildPrivateMemoryEmbeddingText(entry),
          DefaultPrivateMemoryEmbeddingDimensions,
        )
      const similarity = calculatePrivateMemoryEmbeddingCosineSimilarity(
        queryEmbedding.embedding,
        cachedEmbedding,
      )

      if (!entryEmbeddingCache.has(entry.entryId)) {
        entryEmbeddingCache.set(entry.entryId, cachedEmbedding)
      }

      return {
        entry,
        similarity,
      }
    })
    .filter(hit => hit.similarity >= minimumSimilarity)
    .sort((left, right) => right.similarity - left.similarity)
    .slice(0, limit)
}

function resolveM1MemoryVectorMinimumSimilarity(query: string, retrievedTerms: string[]): number {
  const normalizedQuery = query.trim()
  let minimumSimilarity = 0.18

  if (retrievedTerms.length >= 2) {
    minimumSimilarity += 0.04
  }

  if (retrievedTerms.length >= 4) {
    minimumSimilarity += 0.02
  }

  if (normalizedQuery.length <= 8 && retrievedTerms.length === 0) {
    minimumSimilarity += 0.04
  }

  if (normalizedQuery.length >= 24 && retrievedTerms.length === 0) {
    minimumSimilarity -= 0.02
  }

  return Math.max(0.18, Math.min(minimumSimilarity, 0.28))
}

async function resolveExternalEmbedding(
  provider: M1EmbeddingProvider | null,
  texts: string[],
): Promise<M1EmbeddingResolution[] | null> {
  if (!provider || texts.length === 0) {
    return null
  }

  const embeddings = await provider.embedTexts({
    inputs: texts,
  })

  return embeddings.map(embedding => ({
    embedding,
    model: provider.model,
    source: 'external',
  }))
}

async function createDefaultDuckDbSpike(): Promise<DuckDbMemorySpike> {
  const duckDbModule = await import('@digital-life-capsule/life-memory-duckdb')
  return duckDbModule.createDuckDbMemorySpike()
}

/**
 * 创建 M1 阶段正式记忆 RAG 运行时。
 *
 * Use when:
 * - 需要把 AIRI 同类的“数据库候选召回 + 上层 rerank”思路正式接入当前产品
 * - 需要在浏览器内优先使用 DuckDB，但仍保留纯内存 fallback
 *
 * Expects:
 * - 当前阶段 DuckDB 负责第一阶段候选召回
 * - 第二阶段 rerank 继续复用 `life-memory` 里的时间 / 强化 / 重要度评分
 *
 * Returns:
 * - `M1MemoryRagRuntime`
 */
export function createM1MemoryRagRuntime(
  options: CreateM1MemoryRagRuntimeOptions = {},
): M1MemoryRagRuntime {
  let status: M1MemoryRagStatus = {
    lastError: null,
    mode: 'idle',
    usingDuckDb: false,
  }
  let duckDbSpike: DuckDbMemorySpike | null = null
  let duckDbSpikePromise: Promise<DuckDbMemorySpike | null> | null = null
  const syncedEntryVersionMap = new Map<string, string>()
  const entryEmbeddingCache = new Map<string, number[]>()
  let embeddingProvider: M1EmbeddingProvider | null | undefined

  function getLocalEmbeddingResolution(text: string): M1EmbeddingResolution {
    return {
      embedding: createPrivateMemoryEmbedding(
        text,
        DefaultPrivateMemoryEmbeddingDimensions,
      ),
      model: null,
      source: 'fallback-local',
    }
  }

  function resolveEmbeddingVersion(entry: PrivateMemoryEntry, resolution: M1EmbeddingResolution): string {
    return `${entry.updatedAt}:${resolution.source}:${resolution.model ?? 'local'}`
  }

  function ensureEmbeddingProvider(): M1EmbeddingProvider | null {
    if (embeddingProvider !== undefined) {
      return embeddingProvider
    }

    embeddingProvider = (options.createEmbeddingProvider ?? createM1OpenAiCompatibleEmbeddingProvider)()
    return embeddingProvider
  }

  async function embedTextsWithFallback(texts: string[]): Promise<M1EmbeddingResolution[]> {
    const provider = ensureEmbeddingProvider()

    try {
      return await resolveExternalEmbedding(provider, texts)
        ?? texts.map(text => getLocalEmbeddingResolution(text))
    }
    catch (error) {
      embeddingProvider = null
      status = {
        ...status,
        lastError: resolveErrorMessage(error),
      }

      return texts.map(text => getLocalEmbeddingResolution(text))
    }
  }

  async function ensureDuckDbSpike(): Promise<DuckDbMemorySpike | null> {
    if (duckDbSpike) {
      return duckDbSpike
    }

    if (duckDbSpikePromise) {
      return duckDbSpikePromise
    }

    if (!options.createSpike && !canInitializeDuckDbInCurrentRuntime()) {
      status = {
        ...status,
        mode: 'degraded',
        usingDuckDb: false,
      }
      return null
    }

    status = {
      ...status,
      lastError: null,
      mode: 'initializing',
    }

    duckDbSpikePromise = (options.createSpike ?? createDefaultDuckDbSpike)()
      .then((runtime: DuckDbMemorySpike) => {
        duckDbSpike = runtime
        status = {
          lastError: null,
          mode: 'ready',
          usingDuckDb: true,
        }
        return runtime
      })
      .catch((error: unknown) => {
        status = {
          lastError: resolveErrorMessage(error),
          mode: 'degraded',
          usingDuckDb: false,
        }
        return null
      })

    return duckDbSpikePromise
  }

  async function syncEntries(entries: PrivateMemoryEntry[]): Promise<void> {
    const preferredProvider = ensureEmbeddingProvider()
    const preferredEmbeddingSignature = preferredProvider
      ? `external:${preferredProvider.model}`
      : 'fallback-local:local'
    const changedEntries = entries.filter((entry) => {
      const currentVersion = syncedEntryVersionMap.get(entry.entryId)
      return currentVersion !== `${entry.updatedAt}:${preferredEmbeddingSignature}`
    })

    if (changedEntries.length === 0) {
      return
    }

    const embeddingTexts = changedEntries.map(entry => buildPrivateMemoryEmbeddingText(entry))
    const embeddingResolutions = await embedTextsWithFallback(embeddingTexts)
    const embeddingRows: DuckDbMemoryEmbeddingRow[] = []

    changedEntries.forEach((entry, index) => {
      const resolution = embeddingResolutions[index] ?? getLocalEmbeddingResolution(embeddingTexts[index] ?? '')
      syncedEntryVersionMap.set(entry.entryId, resolveEmbeddingVersion(entry, resolution))
      entryEmbeddingCache.set(entry.entryId, resolution.embedding)
      embeddingRows.push({
        embedding: resolution.embedding,
        entryId: entry.entryId,
        lifeId: entry.lifeId,
      })
    })

    const runtime = await ensureDuckDbSpike()

    if (!runtime) {
      return
    }

    await runtime.ingestEntries(changedEntries)
    await runtime.upsertEmbeddings(embeddingRows)
  }

  return {
    getStatus() {
      return status
    },
    async primeEntries(entries) {
      await syncEntries(entries)
    },
    async query(input) {
      const normalizedEntries = input.entries.filter(entry => entry.lifeId === input.lifeId)
      const limit = input.limit ?? 8
      const referenceAt = input.referenceAt ?? new Date().toISOString()
      const retrievedTerms = extractPrivateMemoryRecallKeywords(input.query)
      const vectorMinimumSimilarity = resolveM1MemoryVectorMinimumSimilarity(
        input.query,
        retrievedTerms,
      )
      const reportTimestamp = new Date().toISOString()
      const [queryEmbedding] = await embedTextsWithFallback([input.query])
      let retrievedSource: M1MemoryRagQueryResult['retrievedSource'] = 'memory'
      let fallbackUsed = false
      let scalarHits: DuckDbMemoryRecallPoolRow[] = []
      const vectorHits = await selectCachedVectorHits(
        normalizedEntries,
        queryEmbedding ?? getLocalEmbeddingResolution(input.query),
        entryEmbeddingCache,
        Math.max(limit * 3, 12),
        vectorMinimumSimilarity,
      )

      try {
        await syncEntries(normalizedEntries)
        const runtime = await ensureDuckDbSpike()

        if (runtime) {
          scalarHits = await runtime.searchRecallPool({
            keywords: retrievedTerms,
            lifeId: input.lifeId,
            limit: Math.max(limit * 3, 12),
            query: input.query,
          })
        }
      }
      catch (error) {
        status = {
          lastError: resolveErrorMessage(error),
          mode: 'degraded',
          usingDuckDb: false,
        }
        fallbackUsed = true
      }

      const signalMap = buildM1MemoryRagSignalMap(scalarHits, vectorHits)
      const scalarEntries = toDuckDbHitMap(normalizedEntries, scalarHits)
      const memoryAnchorEntries = selectPrivateMemoryRecallCandidates(normalizedEntries, {
        limit: Math.max(limit * 2, 8),
        query: input.query,
        referenceAt,
      }).map(candidate => candidate.entry)
      const mergedPool = [...new Map(
        [
          ...memoryAnchorEntries.map(entry => [entry.entryId, entry] as const),
          ...scalarEntries.map(entry => [entry.entryId, entry] as const),
          ...vectorHits.map(hit => [hit.entry.entryId, hit.entry] as const),
        ],
      ).values()]

      if (signalMap.size === 0) {
        fallbackUsed = true
      }
      else {
        retrievedSource = resolveM1MemoryRetrievedSource(signalMap)
      }

      const rerankedFromMergedPool = selectPrivateMemoryRecallCandidates(mergedPool, {
        limit,
        query: input.query,
        referenceAt,
      })
        .map((candidate) => {
          const signal = signalMap.get(candidate.entry.entryId)
          const vectorSimilarity = signal?.vectorSimilarity ?? 0
          const sourceBoost = signal?.source === 'hybrid' ? 0.14 : signal?.source === 'vector' ? 0.08 : 0

          return {
            ...candidate,
            score: candidate.score + (vectorSimilarity * 1.35) + sourceBoost,
          }
        })
        .sort((left, right) => right.score - left.score)

      const existingIds = new Set(rerankedFromMergedPool.map(candidate => candidate.entry.entryId))
      const paddedCandidates = rerankedFromMergedPool.length >= limit || mergedPool.length >= normalizedEntries.length
        ? rerankedFromMergedPool
        : [
            ...rerankedFromMergedPool,
            ...selectPrivateMemoryRecallCandidates(
              normalizedEntries.filter(entry => !existingIds.has(entry.entryId)),
              {
                limit: Math.max(0, limit - rerankedFromMergedPool.length),
                query: input.query,
                referenceAt,
              },
            ),
          ].slice(0, limit)

      if (paddedCandidates.length > rerankedFromMergedPool.length) {
        fallbackUsed = true
      }

      const topEntries = paddedCandidates.map((candidate) => {
        const signal = signalMap.get(candidate.entry.entryId)
        const vectorSimilarity = signal?.vectorSimilarity ?? 0
        const sourceBoost = signal?.source === 'hybrid' ? 0.14 : signal?.source === 'vector' ? 0.08 : 0

        return {
          currentScore: candidate.entry.currentScore,
          entryId: candidate.entry.entryId,
          finalScore: candidate.score,
          kindBoost: candidate.kindBoost,
          keywordBoost: candidate.keywordBoost,
          matchedKeywords: signal?.matchedTerms ?? candidate.matchedKeywords,
          rerankScore: candidate.score - (vectorSimilarity * 1.35) - sourceBoost,
          retrievalCount: candidate.entry.retrievalCount,
          retrievalSource: signal?.source ?? 'memory',
          summary: candidate.entry.summary,
          temporalRelevance: candidate.temporalRelevance,
          vectorSimilarity,
        }
      })
      const querySpecificity = resolveM1MemoryQuerySpecificity(input.query, retrievedTerms)
      const sourceBreakdown = buildM1MemorySourceBreakdown(topEntries)
      const keywordCoverage = resolveM1MemoryKeywordCoverage(topEntries, retrievedTerms)
      const topScoreGap = topEntries.length >= 2
        ? topEntries[0]!.finalScore - topEntries[1]!.finalScore
        : topEntries[0]?.finalScore ?? 0

      const report = {
        embeddingModel: queryEmbedding?.model ?? null,
        embeddingSource: queryEmbedding?.source ?? 'fallback-local',
        fallbackUsed,
        finalCandidateCount: paddedCandidates.length,
        generatedAt: reportTimestamp,
        keywordCoverage,
        memoryAnchorPoolSize: memoryAnchorEntries.length,
        mergedPoolSize: mergedPool.length,
        notes: [
          `内存粗排锚点保留 ${memoryAnchorEntries.length} 条，向量阈值 ${vectorMinimumSimilarity.toFixed(2)}。`,
          scalarHits.length > 0 ? `DuckDB 标量候选 ${scalarHits.length} 条。` : 'DuckDB 本轮没有提供标量候选。',
          vectorHits.length > 0 ? `向量召回候选 ${vectorHits.length} 条。` : '向量召回本轮没有达到相似度阈值。',
          queryEmbedding?.source === 'external'
            ? `本轮向量查询使用真实 embedding provider：${queryEmbedding.model ?? 'unknown'}。`
            : '本轮向量查询使用本地 fallback embedding。',
          fallbackUsed ? '本轮触发了内存 fallback 或候选补齐。' : '本轮完全使用正式召回链路。',
        ],
        query: input.query,
        querySpecificity,
        rerankLimit: limit,
        retrievedSource,
        retrievedTerms,
        scalarPoolSize: scalarHits.length,
        sourceBreakdown,
        topEntries,
        topScoreGap,
        vectorEnabled: true,
        vectorMinimumSimilarity,
        vectorPoolSize: vectorHits.length,
      } satisfies M1MemoryRagReport

      return {
        candidates: paddedCandidates,
        fallbackUsed,
        report,
        retrievedPoolSize: mergedPool.length,
        retrievedSource,
        retrievedTerms,
      }
    },
  }
}
