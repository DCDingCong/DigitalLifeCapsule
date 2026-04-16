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
  searchScalar: (input: DuckDbMemoryScalarSearchInput) => Promise<DuckDbMemoryRow[]>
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
      return collectRows(
        connection,
        `
          SELECT *
          FROM dlc_memory_entries
          WHERE life_id = '${escapeSqlString(lifeId)}'
          ORDER BY updated_at DESC;
        `.trim(),
      )
    },
    async searchScalar(input) {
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
    },
  }
}
