# DigitalLifeCapsule

DigitalLifeCapsule 是新产品的正式根目录，用于承载数字生命平台的产品文档、领域模型、实现代码与发布产物。

## 项目定位

DigitalLifeCapsule 的目标不是单一的“AI 伴侣”产品，而是一个支持多个数字生命共存、记忆隔离、关系建模与协同对话的本地优先平台。

## 仓库边界

- `c:/airi-main/airi-main`
  - Project AIRI 的研究与参考 fork
  - 只用于架构研究、迁移实验、兼容层与导入工具
- `c:/airi-main/DigitalLifeCapsule`
  - 新产品主仓目录
  - 用于产品设计、领域建模、实现开发与发布流程

## 初始目录结构

```text
DigitalLifeCapsule/
  apps/
  packages/
  services/
  docs/
  scripts/
  tests/
  assets/
  .github/
  AGENTS.md
  package.json
  pnpm-workspace.yaml
```

## 核心规则

- 新产品业务代码不得写入 AIRI fork。
- 新项目内部文档、备注说明、协作规则默认使用简体中文。
- 目录名与文件名默认使用 ASCII 与 kebab-case。
- 功能实现必须遵守“文档先行、边界先定、再做实现”的顺序。
- 确认技术或方案时，默认先参考原始 AIRI，再决定复用、裁剪或偏离。

## 技术参考原则

- 产品边界独立于 AIRI，但技术栈、工程经验与可验证能力可以参考 AIRI。
- 当 AIRI 已经验证了某条技术路线时，优先评估复用，而不是无理由重新发明。
- 这条“先参考原始 AIRI，再确认方案”的原则，属于当前阶段的默认开发主责。
- 参考对象包括但不限于：
  - Vue 3、TypeScript、Vite
  - Electron、Pinia、VueUse、UnoCSS
  - Eventa 风格的事件与编排能力
  - pnpm workspace、Vitest、ESLint 等工程基础设施
- 参考 AIRI 不等于照搬 AIRI 的产品命名、领域模型或目录语义。

## 先读文档

- [AGENTS.md](./AGENTS.md)
- [docs/README.md](./docs/README.md)
- [docs/prd/000-product-charter.md](./docs/prd/000-product-charter.md)
- [docs/process/writing-and-generation-policy.md](./docs/process/writing-and-generation-policy.md)
- [docs/adr/0003-reference-airi-stack-and-capabilities.md](./docs/adr/0003-reference-airi-stack-and-capabilities.md)

## 本地启动

在 `c:/airi-main/DigitalLifeCapsule` 目录下执行：

```bash
pnpm install
pnpm dev:web
```

说明：
- `life-web` 当前默认通过 Vite 开发代理访问火山模型接口，避免浏览器直连时的 CORS 问题。
- `.env.local` 里的 `VITE_M1_MODEL_BASE_URL` 继续使用火山提供的基地址，例如 `https://ark.cn-beijing.volces.com/api/coding/v3`。
- 开发环境下会自动转成同源的 `/api/coding/v3/chat/completions` 请求，再由 Vite 转发到火山接口。
