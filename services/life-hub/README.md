# life-hub

## 做什么

作为客户化路线的正式服务编排入口，当前优先承载：

- 统一会话入口
- 关系读取入口
- 共享 / 私有记忆读取入口
- 渠道身份映射入口
- 后台发布与敏感访问入口

## 怎么用

- 开发启动：`pnpm dev:hub`
- 构建服务：`pnpm --filter @digital-life-capsule/life-hub build`
- 运行服务：`pnpm --filter @digital-life-capsule/life-hub start`
- 默认提供：
  - `GET /health`
  - `GET /api/v1/lives`
  - `POST /api/v1/identity/resolve`
  - `POST /api/v1/relations/read`
  - `POST /api/v1/memories/read`
  - `POST /api/v1/sessions/turn`
  - `GET /api/v1/admin/config/:lifeId`
  - `POST /api/v1/admin/publish-config`
  - `POST /api/v1/admin/sensitive-read`
  - `GET /api/v1/admin/audit-logs`
- 当前内置文件持久化适配和演示数据，足够支撑预发布联调

## 何时使用

- 需要服务化会话编排、后台敏感访问与统一审计时
- 需要把 `life-miniapp`、`life-studio` 或后续 Web / Desktop 壳层接到统一客户化契约时

## 何时不要使用

- 不要把纯前端状态逻辑放进这里
- 不要把领域真值直接下沉到服务层
- 不要在这里绕过后台审计和角色校验
