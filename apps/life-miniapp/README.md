# life-miniapp

## 做什么

作为客户化路线首发的微信小程序入口，负责：

- 登录与统一账号接入
- 生命列表与最近互动
- 生命主页与会话页
- 主动消息回流
- 基础通知设置

## 怎么用

- 开发启动：`pnpm dev:miniapp`
- 构建页面：`pnpm --filter @digital-life-capsule/life-miniapp build`
- 预览页面：`pnpm --filter @digital-life-capsule/life-miniapp preview`
- 当前已经具备：
  - 登录页
  - 生命目录页
  - 会话页
  - 最近回流恢复
- 通过 `@digital-life-capsule/life-hub-client` 接入真实 `life-hub` 服务

## 何时使用

- 需要实现微信小程序首发主路径时
- 需要把统一登录、生命目录、会话和回流链路跑成真实前台壳层时

## 何时不要使用

- 不要把后台运营能力写进这里
- 不要把桌面端专属增强逻辑写进这里
- 不要在这里复制领域真值或服务契约
