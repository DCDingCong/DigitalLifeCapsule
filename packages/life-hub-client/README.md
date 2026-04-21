# life-hub-client

## 做什么
作为 `life-hub` 的前端访问层，统一封装面向客户交付链路需要的 HTTP 请求，包括：

- 生命目录读取
- 渠道身份解析
- 关系与记忆读取
- 会话发送
- 后台配置发布
- 敏感访问审计

## 怎么用
- 在前端入口中调用 `createLifeHubClient({ baseUrl })`
- 通过返回的客户端方法读取生命、关系、记忆和后台数据
- 需要请求上下文时，使用 `createClientRequestContext()`

## 何时用
- 需要让 `life-miniapp`、`life-studio` 或后续 Web / Desktop 壳层接入真实 `life-hub` 服务时

## 何时不要用
- 不要在这里写领域判断或 UI 状态逻辑
- 不要绕过 `life-customer-contracts` 直接发散接口格式
