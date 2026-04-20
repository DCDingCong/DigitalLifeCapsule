# 领域模型：Workspace

## 目的

`Workspace` 是用户组织多个生命、会话、关系与共享上下文的容器。

## 职责

- 在同一个用户环境下组织多个生命
- 追踪会话或房间中的激活生命
- 持有共享记忆引用
- 提供编排上下文

## 必填字段

- `workspaceId`
- `displayName`
- `ownerId`
- `lifeIds`
- `sharedMemoryStoreIds`
- `createdAt`
- `updatedAt`

## 不变量

- 工作空间拥有激活状态，但不拥有生命定义本身。
- 一个工作空间可以包含零个或多个生命。
- 绑定到工作空间的共享记忆仍然需要显式读取权限。

## 备注

- 工作空间是多生命交互的产品级承载单元。
- 会话状态应与持久化工作空间状态分开建模。
- 面向客户交付路线中，`Workspace` 不再作为跨端恢复和数据隔离的正式主键；正式主键约束改由 [customer-delivery](./customer-delivery.md) 中的 `lifeId / userId / sessionId / channel` 组合承接。
