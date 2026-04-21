# ADR 0008：客户化统一会话编排服务与领域层边界

## 状态

已接受

## 日期

2026-04-20

## 背景

客户化路线需要把当前偏前端工作台式的会话装配，转成正式服务化入口。
但如果直接把：
- HTTP 入口
- 渠道适配
- 关系读取
- 记忆召回
- 模型调用
- 审计写回

全部塞进一个模块，会再次把领域规则和服务编排混在一起。

## 决策

采用“领域层 + 契约层 + 服务模块层”三段边界：

### 1. 领域层

位置：
- `packages/life-*`
- `packages/life-customer-domain`

职责：
- 提供领域对象
- 提供领域规则
- 不感知渠道、HTTP 和后台菜单

### 2. 契约层

位置：
- `packages/life-customer-contracts`

职责：
- 提供 `RequestContext`
- 提供仓储接口
- 提供入口请求 / 响应契约

### 3. 服务模块层

位置：
- `services/life-hub`

职责：
- 解析请求
- 调用仓储接口
- 调用领域规则
- 执行模型调用和写回顺序

## 服务模块拆分

首批固定为：
- `session`
- `relation`
- `memory`
- `identity`
- `admin`

## `packages/life-orchestrator` 与 `services/life-hub` 的边界

### `packages/life-orchestrator`

负责：
- 编排规则
- 上下文装配顺序
- 写回协调顺序

不负责：
- API 入口
- 渠道 SDK
- 审计存储

### `services/life-hub`

负责：
- 服务入口
- 仓储适配
- 模型调用接缝
- 审计写入

不负责：
- 重写领域规则
- 定义新领域真值

## 影响

- 后续实现时，新增服务能力默认先补契约包，再补 `life-hub`
- `life-orchestrator` 保持领域协调层，不变成 service-only 包
- 前台和后台都通过契约层访问统一服务模块
