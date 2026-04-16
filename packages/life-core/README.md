# life-core

## 做什么
定义 DigitalLifeCapsule 的核心领域模型与基础运行时工具。

当前覆盖：
- `Life / Workspace / TemporarySession`
- `identity / persona / selfModel / personaState`
- 会话摘要与上下文窗口
- `P4` 回复分片与主动调度基础模型

## 怎么用
- 承载核心 schema、类型、创建函数与更新函数
- 为工作台、模型调用链路和本地持久化提供稳定的领域边界
- 为后续人格回归、主动调度和会话编排提供共享数据结构

## 何时使用
- 需要定义或消费核心领域对象时
- 需要创建生命、工作空间、会话或主动调度任务时
- 需要在应用层之外复用稳定 schema 和 parse 边界时

## 何时不要用
- 不要把 UI 组件写在这里
- 不要把平台相关的存储实现写在这里
- 不要把 HTTP 请求或浏览器能力直接塞进这里

## 当前补充
- `TemporarySessionMessage` 已支持 `groupId / sliceIndex / sliceType / streamStatus`
- 可将单条 assistant 回复拆成 1 到 3 个有顺序的回复分片
- 支持将流式占位消息原地替换为同组多条 assistant 分片，供 `P4-A` 会话链路复用
- 新增 `ProactiveInteractionTaskRecord`，用于承载 `P4-B` 主动调度队列的持久化基础结构
- 主动调度任务已支持 `trigger / source / urgency / nextRunAt / maxAttempts / readyAt` 等字段
