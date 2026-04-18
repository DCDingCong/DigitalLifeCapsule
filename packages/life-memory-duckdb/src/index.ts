import type { PrivateMemoryEntry } from '@digital-life-capsule/life-memory'

import * as duckdb from '@duckdb/duckdb-wasm'

/**
 * DuckDB 记忆库的实验配置。
 *
 * Use when:
 * - 需要在浏览器内启动一份本地 DuckDB WASM 数据库
 * - 需要控制实验阶段的库名和向量维度
 *
 * Expects:
 * - `embeddingDimensions` 只用于预留向量表结构，不代表当前已接通 embedding
 *
 * Returns:
 * - DuckDB 记忆 Spike 配置
 */
export interface DuckDbMemorySpikeOptions {
  databaseName?: string
  embeddingDimensions?: number
}

/**
 * DuckDB 标量检索输入。
 *
 * Use when:
 * - 需要先验证 lifeId 过滤 + summary/content 关键字检索是否可用
 *
 * Expects:
 * - `keyword` 允许为空；为空时退化为按时间倒序读取
 *
 * Returns:
 * - DuckDB 标量检索参数
 */
export interface DuckDbMemoryScalarSearchInput {
  keyword?: string
  lifeId: string
  limit?: number
}

/**
 * DuckDB 召回候选检索输入。
 *
 * Use when:
 * - 需要把当前会话查询交给 DuckDB 做第一阶段候选召回
 * - 需要把更细的 rerank 继续交给上层记忆评分逻辑
 *
 * Expects:
 * - `query` 可以为空；为空时退化为按更新时间拉取最近候选
 * - `keywords` 为经过外部召回查询规范化后的检索词
 *
 * Returns:
 * - DuckDB 候选召回参数
 */
export interface DuckDbMemoryRecallPoolInput {
  keywords?: string[]
  lifeId: string
  limit?: number
  query?: string
}

/**
 * DuckDB 记忆行。
 *
 * Use when:
 * - 需要把结构化记忆条目写入 DuckDB 后再读出
 *
 * Expects:
 * - `keywordsText` 为便于当前阶段标量检索而保留的拼接文本
 *
 * Returns:
 * - DuckDB 记忆表读模型
 */
export interface DuckDbMemoryRow {
  content: string
  createdAt: string
  currentScore: number
  entryId: string
  eventAt: string
  halfLifeDays: number
  importanceScore: number
  keywordsText: string
  kind: string
  lastRecalledAt: string | null
  lifeId: string
  reinforcementScore: number
  retention: string
  retrievalCount: number
  scoreUpdatedAt: string
  sourceSessionId: string | null
  summary: string
  updatedAt: string
}

/**
 * DuckDB 候选召回命中结果。
 *
 * Use when:
 * - 需要把 DuckDB 第一阶段召回结果交给上层做 rerank
 * - 需要保留每条结果命中了哪些检索词，便于调试与解释
 *
 * Returns:
 * - 召回命中结果与对应的 DuckDB 行
 */
export interface DuckDbMemoryRecallPoolRow {
  matchedTerms: string[]
  row: DuckDbMemoryRow
}

/**
 * DuckDB 向量表写入记录。
 *
 * Use when:
 * - 需要把正式 embedding provider 生成的向量写入本地 DuckDB 向量表
 * - 需要让向量化链路不只停留在内存缓存里
 *
 * Returns:
 * - 可被 DuckDB 向量表消费的写入对象
 */
export interface DuckDbMemoryEmbeddingRow {
  embedding: number[]
  entryId: string
  lifeId: string
}

/**
 * DuckDB 记忆 Spike 当前状态。
 *
 * Use when:
 * - 需要确认实验库是否已经建表
 * - 需要向文档或调试面板汇报 DuckDB 路线当前做到哪一步
 *
 * Returns:
 * - 当前 DuckDB 记忆实验状态
 */
export interface DuckDbMemorySpikeStatus {
  schemaReady: boolean
  tableNames: string[]
  vectorTableReady: boolean
}

/**
 * DuckDB 记忆 Spike 运行时接口。
 *
 * Use when:
 * - 需要把结构化记忆写进 DuckDB 做技术验证
 * - 需要在不改动正式仓储链路的前提下验证嵌入式数据库路线
 *
 * Returns:
 * - DuckDB 记忆实验运行时
 */
export interface DuckDbMemorySpike {
  close: () => Promise<void>
  getSchemaSql: () => string[]
  getStatus: () => Promise<DuckDbMemorySpikeStatus>
  ingestEntries: (entries: PrivateMemoryEntry[]) => Promise<void>
  listByLifeId: (lifeId: string) => Promise<DuckDbMemoryRow[]>
  searchRecallPool: (input: DuckDbMemoryRecallPoolInput) => Promise<DuckDbMemoryRecallPoolRow[]>
  searchScalar: (input: DuckDbMemoryScalarSearchInput) => Promise<DuckDbMemoryRow[]>
  upsertEmbeddings: (rows: DuckDbMemoryEmbeddingRow[]) => Promise<void>
}

function escapeSqlString(value: string): string {
  return value.replaceAll('\'', '\'\'')
}

function buildMemoryInsertSql(entry: PrivateMemoryEntry): string {
  const nullableString = (value: string | null) => value ? `'${escapeSqlString(value)}'` : 'NULL'

  return `
    INSERT OR REPLACE INTO dlc_memory_entries (
      entry_id,
      life_id,
      kind,
      retention,
      summary,
      content,
      keywords_text,
      importance_score,
      retrieval_count,
      current_score,
      reinforcement_score,
      half_life_days,
      created_at,
      updated_at,
      event_at,
      score_updated_at,
      last_recalled_at,
      source_session_id
    ) VALUES (
      '${escapeSqlString(entry.entryId)}',
      '${escapeSqlString(entry.lifeId)}',
      '${escapeSqlString(entry.kind)}',
      '${escapeSqlString(entry.retention)}',
      '${escapeSqlString(entry.summary)}',
      '${escapeSqlString(entry.content)}',
      '${escapeSqlString(entry.keywords.join(' '))}',
      ${entry.importanceScore},
      ${entry.retrievalCount},
      ${entry.currentScore},
      ${entry.reinforcementScore},
      ${entry.halfLifeDays},
      '${escapeSqlString(entry.createdAt)}',
      '${escapeSqlString(entry.updatedAt)}',
      '${escapeSqlString(entry.eventAt)}',
      '${escapeSqlString(entry.scoreUpdatedAt)}',
      ${nullableString(entry.lastRecalledAt)},
      ${nullableString(entry.sourceSessionId)}
    );
  `.trim()
}

function buildMemoryEmbeddingUpsertSql(row: DuckDbMemoryEmbeddingRow): string {
  const serializedEmbedding = `[${row.embedding.join(', ')}]`

  return `
    INSERT OR REPLACE INTO dlc_memory_embeddings (
      entry_id,
      life_id,
      embedding
    ) VALUES (
      '${escapeSqlString(row.entryId)}',
      '${escapeSqlString(row.lifeId)}',
      ${serializedEmbedding}
    );
  `.trim()
}

/**
 * 生成 DuckDB 记忆实验所需的建表语句。
 *
 * Use when:
 * - 需要在不同环境里复用同一套建表脚本
 * - 需要明确记录当前阶段的标量表与向量预留表结构
 *
 * Returns:
 * - DuckDB schema SQL 语句数组
 */
export function createDuckDbMemorySchemaSql(
  options: DuckDbMemorySpikeOptions = {},
): string[] {
  const embeddingDimensions = options.embeddingDimensions ?? 768

  return [
    `
      CREATE TABLE IF NOT EXISTS dlc_memory_entries (
        entry_id VARCHAR PRIMARY KEY,
        life_id VARCHAR NOT NULL,
        kind VARCHAR NOT NULL,
        retention VARCHAR NOT NULL,
        summary TEXT NOT NULL,
        content TEXT NOT NULL,
        keywords_text TEXT NOT NULL,
        importance_score INTEGER NOT NULL,
        retrieval_count INTEGER NOT NULL,
        current_score DOUBLE NOT NULL,
        reinforcement_score DOUBLE NOT NULL,
        half_life_days DOUBLE NOT NULL,
        created_at TIMESTAMP NOT NULL,
        updated_at TIMESTAMP NOT NULL,
        event_at TIMESTAMP NOT NULL,
        score_updated_at TIMESTAMP NOT NULL,
        last_recalled_at TIMESTAMP,
        source_session_id VARCHAR
      );
    `.trim(),
    `
      CREATE TABLE IF NOT EXISTS dlc_memory_embeddings (
        entry_id VARCHAR PRIMARY KEY,
        life_id VARCHAR NOT NULL,
        embedding FLOAT[${embeddingDimensions}]
      );
    `.trim(),
  ]
}

function normalizeDuckDbMemoryRow(input: Record<string, unknown>): DuckDbMemoryRow {
  return {
    content: String(input.content ?? ''),
    createdAt: String(input.created_at ?? ''),
    currentScore: Number(input.current_score ?? 0),
    entryId: String(input.entry_id ?? ''),
    eventAt: String(input.event_at ?? ''),
    halfLifeDays: Number(input.half_life_days ?? 0),
    importanceScore: Number(input.importance_score ?? 0),
    keywordsText: String(input.keywords_text ?? ''),
    kind: String(input.kind ?? ''),
    lastRecalledAt: input.last_recalled_at ? String(input.last_recalled_at) : null,
    lifeId: String(input.life_id ?? ''),
    reinforcementScore: Number(input.reinforcement_score ?? 0),
    retention: String(input.retention ?? ''),
    retrievalCount: Number(input.retrieval_count ?? 0),
    scoreUpdatedAt: String(input.score_updated_at ?? ''),
    sourceSessionId: input.source_session_id ? String(input.source_session_id) : null,
    summary: String(input.summary ?? ''),
    updatedAt: String(input.updated_at ?? ''),
  }
}

function normalizeRecallTerms(input: DuckDbMemoryRecallPoolInput): string[] {
  const normalizedTerms = [
    input.query?.trim() ?? '',
    ...(input.keywords ?? []).map(keyword => keyword.trim()),
  ]
    .filter(term => term.length >= 2)

  return [...new Set(normalizedTerms)].slice(0, 6)
}

async function collectRows(
  connection: duckdb.AsyncDuckDBConnection,
  sql: string,
): Promise<DuckDbMemoryRow[]> {
  const result = await connection.query(sql)
  return result.toArray().map(row => normalizeDuckDbMemoryRow(row as Record<string, unknown>))
}

/**
 * 创建 DuckDB WASM 版记忆实验运行时。
 *
 * Use when:
 * - 需要开始验证 AIRI 同类的 DuckDB WASM 路线
 * - 需要为后续嵌入式数据库 + RAG 记忆层保留独立技术入口
 *
 * Expects:
 * - 当前阶段仍以标量检索和建表为主，向量召回只保留表结构
 *
 * Returns:
 * - DuckDB 记忆 Spike 运行时
 */
export async function createDuckDbMemorySpike(
  options: DuckDbMemorySpikeOptions = {},
): Promise<DuckDbMemorySpike> {
  const logger = new duckdb.ConsoleLogger()
  const bundles = duckdb.getJsDelivrBundles()
  const bundle = await duckdb.selectBundle(bundles)
  const worker = new Worker(bundle.mainWorker!)
  const database = new duckdb.AsyncDuckDB(logger, worker)

  await database.instantiate(bundle.mainModule, bundle.pthreadWorker)

  const connection = await database.connect()
  const schemaSql = createDuckDbMemorySchemaSql(options)

  for (const statement of schemaSql) {
    await connection.query(statement)
  }

  async function listByLifeIdInternal(lifeId: string): Promise<DuckDbMemoryRow[]> {
    return collectRows(
      connection,
      `
        SELECT *
        FROM dlc_memory_entries
        WHERE life_id = '${escapeSqlString(lifeId)}'
        ORDER BY updated_at DESC;
      `.trim(),
    )
  }

  async function searchScalarInternal(input: DuckDbMemoryScalarSearchInput): Promise<DuckDbMemoryRow[]> {
    const limit = input.limit ?? 8

    if (!input.keyword?.trim()) {
      return collectRows(
        connection,
        `
          SELECT *
          FROM dlc_memory_entries
          WHERE life_id = '${escapeSqlString(input.lifeId)}'
          ORDER BY updated_at DESC
          LIMIT ${limit};
        `.trim(),
      )
    }

    const escapedKeyword = escapeSqlString(input.keyword.trim())

    return collectRows(
      connection,
      `
        SELECT *
        FROM dlc_memory_entries
        WHERE life_id = '${escapeSqlString(input.lifeId)}'
          AND (
            summary ILIKE '%${escapedKeyword}%'
            OR content ILIKE '%${escapedKeyword}%'
            OR keywords_text ILIKE '%${escapedKeyword}%'
          )
        ORDER BY current_score DESC, updated_at DESC
        LIMIT ${limit};
      `.trim(),
    )
  }

  return {
    async close() {
      await connection.close()
      await database.terminate()
    },
    getSchemaSql() {
      return schemaSql
    },
    async getStatus() {
      const tables = await connection.query('SHOW TABLES;')
      const tableNames = tables.toArray().map((item) => {
        const row = item as Record<string, unknown>
        return String(row.name ?? '')
      })

      return {
        schemaReady: tableNames.includes('dlc_memory_entries'),
        tableNames,
        vectorTableReady: tableNames.includes('dlc_memory_embeddings'),
      }
    },
    async ingestEntries(entries) {
      for (const entry of entries) {
        await connection.query(buildMemoryInsertSql(entry))
      }
    },
    async listByLifeId(lifeId) {
      return listByLifeIdInternal(lifeId)
    },
    async upsertEmbeddings(rows) {
      for (const row of rows) {
        await connection.query(buildMemoryEmbeddingUpsertSql(row))
      }
    },
    async searchRecallPool(input) {
      const limit = input.limit ?? 24
      const terms = normalizeRecallTerms(input)

      if (terms.length === 0) {
        return (await listByLifeIdInternal(input.lifeId))
          .slice(0, limit)
          .map(row => ({
            matchedTerms: [],
            row,
          }))
      }

      const hitMap = new Map<string, {
        matchedTerms: Set<string>
        row: DuckDbMemoryRow
      }>()

      for (const term of terms) {
        const rows = await searchScalarInternal({
          keyword: term,
          lifeId: input.lifeId,
          limit: Math.max(limit, 8),
        })

        for (const row of rows) {
          const currentHit = hitMap.get(row.entryId)

          if (!currentHit) {
            hitMap.set(row.entryId, {
              matchedTerms: new Set([term]),
              row,
            })
            continue
          }

          currentHit.matchedTerms.add(term)
          if (row.currentScore > currentHit.row.currentScore) {
            currentHit.row = row
          }
        }
      }

      return [...hitMap.values()]
        .sort((left, right) => {
          const matchDelta = right.matchedTerms.size - left.matchedTerms.size

          if (matchDelta !== 0) {
            return matchDelta
          }

          const scoreDelta = right.row.currentScore - left.row.currentScore

          if (scoreDelta !== 0) {
            return scoreDelta
          }

          return right.row.updatedAt.localeCompare(left.row.updatedAt)
        })
        .slice(0, limit)
        .map(hit => ({
          matchedTerms: [...hit.matchedTerms],
          row: hit.row,
        }))
    },
    async searchScalar(input) {
      return searchScalarInternal(input)
    },
  }
}
