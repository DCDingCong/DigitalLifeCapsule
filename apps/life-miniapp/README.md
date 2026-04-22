# life-miniapp

## 做什么

作为客户化路线首发的微信小程序入口，负责：

- 登录与统一账号接入
- 生命列表与最近互动
- 生命主页与会话页
- 主动消息回流
- 基础通知设置

## 怎么用

- 浏览器联调壳层：
  - 开发启动：`pnpm dev:miniapp`
  - 构建页面：`pnpm --filter @digital-life-capsule/life-miniapp build`
  - 预览页面：`pnpm --filter @digital-life-capsule/life-miniapp preview`
- 微信宿主调试：
  - 目录：[`apps/life-miniapp/wechat-host`](/C:/airi-main/DigitalLifeCapsule/apps/life-miniapp/wechat-host/README.md)
  - 用微信开发者工具直接导入这个目录
- 当前已经具备：
  - 浏览器联调用的正式 6 页壳层
  - 可导入微信开发者工具的原生宿主骨架
  - `生命 / 最近 / 我的` 一级入口
  - 本地身份快照、最近会话恢复与通知偏好持久化
  - `wx.request` 到真实 `life-hub` 的端侧适配

## 何时使用

- 需要实现微信小程序首发主路径时
- 需要把统一登录、生命目录、会话和回流链路跑成真实前台壳层时
- 需要进入微信开发者工具做真实宿主调试时

## 何时不要使用

- 不要把后台运营能力写进这里
- 不要把桌面端专属增强逻辑写进这里
- 不要在这里复制领域真值或服务契约
