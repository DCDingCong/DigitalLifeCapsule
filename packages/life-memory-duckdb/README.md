# life-memory-duckdb

## 做什么
提供 `DuckDB WASM` 版的记忆数据库底座，当前已经作为 `DigitalLifeCapsule` 首版正式 RAG / rerank 链路里的候选召回后端。

当前阶段重点不是替换现有 `localforage` 持久化闭环，而是作为正式检索链路中的第一阶段候选召回后端，提供：

- DuckDB WASM 初始化入口
- 记忆表结构建表语句
- 结构化记忆写入
- 标量候选召回
- 多检索词召回池聚合
- 向量表预留

## 怎么用
- 用 `createDuckDbMemorySpike` 初始化浏览器内 DuckDB 实例。
- 用 `ingestEntries` 把结构化记忆写入实验库。
- 用 `searchScalar` 做当前阶段的关键字检索。
- 用 `searchRecallPool` 做正式链路里的第一阶段候选召回。
- 用 `getSchemaSql` 和 `getStatus` 检查这条技术路线的落地状态。

## 何时使用
- 需要为 `P1` 的首版正式 RAG / rerank 链路提供候选召回后端时。
- 需要继续验证 DuckDB WASM 是否适合作为后续向量化本地 RAG 记忆层底座时。

## 何时不要使用
- 不要把它误认为已经取代了当前 `localforage` 作为唯一正式记忆仓储。
- 不要在这里直接耦合页面状态或会话 UI 逻辑。
- 不要在没有完成向量方案验证前宣称它已经是完整 RAG 引擎。
