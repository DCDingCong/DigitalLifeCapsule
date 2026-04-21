# life-studio

## 做什么

作为客户化路线的正式后台入口，负责：

- 生命管理
- 共享记忆管理
- 主动策略管理
- 配置与网关管理
- 审计与敏感访问

## 怎么用

- 开发启动：`pnpm dev:studio`
- 构建后台：`pnpm --filter @digital-life-capsule/life-studio build`
- 预览后台：`pnpm --filter @digital-life-capsule/life-studio preview`
- 当前已经具备：
  - 后台登录页
  - 生命与配置联调面板
  - 敏感读取与审计联调面板
  - 后台导航包和字段权限表展示
- 通过 `@digital-life-capsule/life-hub-client` 接入真实 `life-hub` 服务

## 何时使用

- 需要平台运营或平台管理员进入正式后台时
- 需要把后台配置发布、敏感读取和审计查看跑成真实后台壳层时

## 何时不要使用

- 不要在这里沉淀可复用领域逻辑
- 不要在这里实现通用导入器
- 不要绕过审计直接访问私有敏感数据
