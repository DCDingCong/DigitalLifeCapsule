# life-customer-domain

## 做什么

定义面向客户交付路线需要补齐的正式领域对象与结构化约束，当前优先承载：

- `User`
- `LifeUserRelation`
- `SharedLifeMemory`
- `PrivateLifeMemory`
- `LifeCapabilityConfig`
- `LifeCoreProfileVersion`
- `LifeUserExpressionVersion`
- `ConversationSession`
- `AuditLog`
- 跨端恢复键与索引元数据

## 怎么用

- 用导出的 schema 校验客户化对象
- 用导出的 `create*` 工厂函数创建标准化记录
- 用导出的索引元数据和主键构造函数约束仓储设计
- 用跨端恢复键工具构造和解析 `lifeId + userId + sessionId + channel` 的恢复标识

## 何时使用

- 需要定义客户化路线正式领域对象时
- 需要在服务编排前把主键、索引、生命周期和跨端恢复规则定稿时
- 需要为后续 ADR、仓储接口和服务契约提供统一对象基线时

## 何时不要使用

- 不要把页面状态、路由状态或 UI 组件塞进这里
- 不要把 HTTP 入口和渠道 SDK 直接塞进这里
- 不要把底层数据库驱动细节直接耦合进这里
