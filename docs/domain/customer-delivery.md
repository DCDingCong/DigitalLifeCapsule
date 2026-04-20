# 领域模型：Customer Delivery

## 目的

`Customer Delivery` 领域对象用于承接面向客户交付路线中的正式主键、生命周期、版本边界和跨端恢复约束。

它不替代原有 `Life / Memory / Relationship / Workspace` 核心模型，而是在客户化交付场景下，把以下对象正式补齐：
- `User`
- `LifeUserRelation`
- `SharedLifeMemory`
- `PrivateLifeMemory`
- `LifeCapabilityConfig`
- `LifeCoreProfileVersion`
- `LifeUserExpressionVersion`
- `ConversationSession`
- `AuditLog`

当前代码基线已落在 [packages/life-customer-domain](/C:/airi-main/DigitalLifeCapsule/packages/life-customer-domain/README.md)。

## 总体建模原则

- 账号主体与渠道身份映射分离
- 生命本体稳定层与关系演化层分离
- 共享记忆与私有记忆分离
- 会话主键与渠道会话标识分离
- 敏感访问必须显式审计

## 对象定义

### 1. `User`

职责：
- 表示统一平台账号
- 绑定多个渠道身份
- 提供跨端恢复的统一用户主键

最小字段：
- `userId`
- `status`
- `channelIdentities`
- `displayName`
- `createdAt`
- `updatedAt`
- `lastSeenAt`

主键：
- `userId`

建议索引：
- `status + updatedAt`

生命周期：
- `pending`
- `active`
- `suspended`
- `deleted`

### 2. `LifeUserRelation`

职责：
- 表示某个生命与某个用户之间的关系对象
- 承载亲密度、关系阶段、边界状态与主动上下文

最小字段：
- `relationId`
- `lifeId`
- `userId`
- `status`
- `relationshipState`
- `intimacyScore`
- `boundaryState`
- `proactiveContext`
- `activeExpressionVersionId`
- `createdAt`
- `updatedAt`

主键：
- `relationId`

派生主键：
- `relationId = lifeId + ":" + userId`

建议索引：
- `lifeId + userId`
- `lifeId + status + updatedAt`

生命周期：
- `new`
- `active`
- `paused`
- `archived`

### 3. `SharedLifeMemory`

职责：
- 承载生命本体共享记忆
- 保存该生命稳定成立的核心记忆、基础背景和公共设定

最小字段：
- `memoryId`
- `lifeId`
- `scope`
- `status`
- `summary`
- `content`
- `keywords`
- `publishedVersionId`
- `createdAt`
- `updatedAt`

主键：
- `memoryId`

建议索引：
- `lifeId + status + updatedAt`
- `lifeId + publishedVersionId`

生命周期：
- `draft`
- `published`
- `archived`

### 4. `PrivateLifeMemory`

职责：
- 承载某个生命面对某个用户形成的私有记忆
- 显式区分关系私有范围，不允许混入生命共享范围

最小字段：
- `memoryId`
- `lifeId`
- `userId`
- `relationId`
- `retention`
- `status`
- `summary`
- `content`
- `keywords`
- `sessionId`
- `createdAt`
- `updatedAt`

主键：
- `memoryId`

建议索引：
- `lifeId + userId + retention + updatedAt`
- `relationId + status + updatedAt`
- `sessionId + updatedAt`

生命周期：
- `active`
- `suppressed`
- `archived`

### 5. `LifeCapabilityConfig`

职责：
- 承载某个生命的客户化能力配置
- 区分公共配置与后台管理员配置

最小字段：
- `configId`
- `lifeId`
- `scope`
- `status`
- `profile`
- `publishedVersionId`
- `createdAt`
- `updatedAt`

主键：
- `configId`

建议索引：
- `lifeId + scope + status`
- `lifeId + publishedVersionId`

生命周期：
- `draft`
- `published`
- `archived`

### 6. `LifeCoreProfileVersion`

职责：
- 承载生命本体稳定设定的版本快照
- 约束生命核心记忆和背景不会被关系演化直接覆盖

最小字段：
- `versionId`
- `lifeId`
- `coreIdentitySummary`
- `summary`
- `releaseNote`
- `status`
- `createdAt`
- `publishedAt`

主键：
- `versionId`

建议索引：
- `lifeId + status + createdAt`

生命周期：
- `draft`
- `published`
- `archived`

### 7. `LifeUserExpressionVersion`

职责：
- 承载某个生命面对某个用户形成的语气、亲近表达和局部互动风格版本
- 显式表达“关系演化层”

最小字段：
- `versionId`
- `lifeId`
- `userId`
- `relationId`
- `source`
- `expressionNotes`
- `status`
- `createdAt`
- `publishedAt`

主键：
- `versionId`

建议索引：
- `lifeId + userId + status + createdAt`
- `relationId + status + createdAt`

生命周期：
- `draft`
- `published`
- `archived`

### 8. `ConversationSession`

职责：
- 表示客户化路线中的正式会话对象
- 区分统一会话主键与渠道会话标识

最小字段：
- `sessionId`
- `lifeId`
- `userId`
- `channel`
- `channelSessionId`
- `status`
- `createdAt`
- `updatedAt`
- `lastActivityAt`

主键：
- `sessionId`

建议索引：
- `lifeId + userId + status`
- `channel + channelSessionId`

生命周期：
- `active`
- `closed`
- `archived`

### 9. `AuditLog`

职责：
- 承载后台敏感访问和高风险动作的审计记录

最小字段：
- `logId`
- `actor`
- `actorRole`
- `action`
- `targetType`
- `targetId`
- `reason`
- `createdAt`

主键：
- `logId`

建议索引：
- `targetType + targetId`
- `actorRole + createdAt`

## 对象连接关系

连接关系建议为：
- `User 1 - N ChannelIdentity`
- `Life 1 - N LifeUserRelation`
- `LifeUserRelation 1 - N PrivateLifeMemory`
- `Life 1 - N SharedLifeMemory`
- `Life 1 - N LifeCapabilityConfig`
- `Life 1 - N LifeCoreProfileVersion`
- `LifeUserRelation 1 - N LifeUserExpressionVersion`
- `LifeUserRelation 1 - N ConversationSession`
- `AuditLog` 可指向配置、关系、私有记忆和共享记忆等任意目标对象

## 跨端恢复主键

客户化路线的跨端恢复不以渠道账号为主键，而以统一平台账号为基准。

正式恢复键至少包含：
- `lifeId`
- `userId`
- `sessionId`
- `channel`

当前代码层已提供：
- 构造函数：`buildCrossChannelSessionRecoveryKey`
- 解析函数：`parseCrossChannelSessionRecoveryKey`

## 与现有领域的边界

- `Life` 继续承载生命核心语义，但客户化交付中的稳定版本与关系演化版本改由 `LifeCoreProfileVersion / LifeUserExpressionVersion` 承接
- `Memory` 继续承载记忆语义，但客户化交付中的共享/私有边界由 `SharedLifeMemory / PrivateLifeMemory` 正式固化
- `Relationship` 继续承载关系规则，但客户化交付中的正式关系主键与生命周期由 `LifeUserRelation` 承接
- `Workspace` 不再作为客户化交付中的隔离主键；客户化隔离主键优先落在 `lifeId / userId / sessionId / channel`

## 当前实现备注

- 当前客户化对象代码已进入 `packages/life-customer-domain`
- 当前已补对象 schema、创建函数、索引元数据、生命周期映射和跨端恢复键工具
- 当前尚未补仓储接口与服务契约，这部分转入 `C7`
