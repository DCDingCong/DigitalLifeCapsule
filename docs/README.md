# DigitalLifeCapsule 文档区

该目录用于存放 DigitalLifeCapsule 的产品、领域、架构、质量与研发流程文档。

## 目录结构

- `prd/`
  - 产品章程、MVP 范围，以及后续功能规格说明
- `domain/`
  - 核心领域模型定义与约束
- `adr/`
  - 架构决策记录
- `tech/`
  - 技术规格、技术框架与阶段性落地方案
- `qa/`
  - 交付门禁、评审规则与验收标准
- `process/`
  - 发布、变更管理与研发协作流程

## 工作规则

- 在相关 PRD 和领域边界未写清之前，不开始功能实现。
- 核心领域模型变更时，必须同步更新对应领域文档；必要时补充 ADR。
- 文档保持简洁、最新、以决策为中心。
- 决策变化时，更新原始文档，不允许代码和文档长期漂移。
- 默认使用简体中文撰写项目内部文档与备注说明。

## 关联规范

- [项目 Agent 规范](../AGENTS.md)
- [写作与生成规范](./process/writing-and-generation-policy.md)
- [仓库布局说明](./process/repo-layout.md)
- [首版产品收敛与开源竞品分析](./prd/056-first-release-product-convergence.md)
- [技术栈参考 ADR](./adr/0003-reference-airi-stack-and-capabilities.md)
- [技术规格文档](./tech/README.md)
