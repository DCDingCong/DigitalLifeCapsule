# life-memory

## 做什么
定义单个数字生命记忆架构的基础模型，提供：

- 结构化私有记忆
- 记忆衰减、半衰期与强化分数
- 记忆画像派生
- 关系状态快照与基础阶段机
- 事件时间线
- 基于当前查询的召回排序
- 召回回写与命中原因保留
- 会话后记忆提炼、去重合并与长期升级
- 模型提示上下文构建

## 怎么用
- 用 `createPrivateMemoryEntry` 创建标准化记忆条目
- 用 `buildLifeMemoryProfile` 生成生命画像与关系状态快照
- 用 `buildLifeRelationshipState` 生成单生命关系阶段、信任、亲密和紧张分数
- 用 `buildLifeMemoryTimeline` 生成事件时间线
- 用 `selectPrivateMemoryRecallCandidates` 做本轮记忆粗排和调试预览
- 用 `selectPrivateMemoryEntriesForPrompt` 取出最终注入模型的记忆集合
- 用 `recordPrivateMemoryRecall` 在实际使用后回写召回痕迹
- 用 `refineSessionMemories` 在单轮会话完成后执行摘要、去重、合并与长期升级
- 用 `buildPrivateMemoryPromptContext` 把本轮召回记忆整理给模型

## 何时使用
- 任何涉及记忆写入、读取、检索、画像构建、关系快照和时间线生成的能力

## 何时不要使用
- 不要把页面交互、表单状态和视觉组件放进这里
- 不要把真正的多人关系图谱或房间编排逻辑直接塞进这里
- 不要把模型请求客户端与网络层耦合进这里
