# life-memory-duckdb

## 做什么
提供 `DuckDB WASM` 版的记忆数据库技术 Spike 底座，用来验证 `DigitalLifeCapsule` 后续从规则召回升级到嵌入式数据库 + 可扩展 RAG 记忆层的可行性。

当前阶段重点不是替换现有 `localforage` 闭环，而是先提供：

- DuckDB WASM 初始化入口
- 记忆表结构建表语句
- 结构化记忆写入
- 标量检索验证
- 向量表预留

## 怎么用
- 用 `createDuckDbMemorySpike` 初始化浏览器内 DuckDB 实例。
- 用 `ingestEntries` 把结构化记忆写入实验库。
- 用 `searchScalar` 做当前阶段的关键字检索验证。
- 用 `getSchemaSql` 和 `getStatus` 检查这条技术路线的落地状态。

## 何时使用
- 需要为 `P1` 的嵌入式数据库底座做技术 Spike 时。
- 需要验证 DuckDB WASM 是否适合作为本地 RAG 记忆层底座时。

## 何时不要使用
- 不要把它当成当前正式生产记忆仓储。
- 不要在这里直接耦合页面状态或会话 UI 逻辑。
- 不要在没有完成向量方案验证前宣称它已经是完整 RAG 引擎。
