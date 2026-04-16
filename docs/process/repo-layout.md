# 仓库布局说明

## 根目录职责

- `apps/`
  - 产品应用入口
- `packages/`
  - 通用领域能力、UI 与基础库
- `services/`
  - 长期运行服务
- `docs/`
  - 产品、架构、领域、质量与流程文档
- `scripts/`
  - 开发辅助脚本与迁移脚本
- `tests/`
  - 跨模块测试与场景验证
- `assets/`
  - 静态资源与模板素材

## 当前预设条目

- `apps/life-studio`
  - 创作与配置后台
- `apps/life-web`
  - Web 交互入口
- `apps/life-desktop`
  - 桌面应用入口
- `packages/life-core`
  - 核心领域模型
- `packages/life-memory`
  - 记忆模型与存储抽象
- `packages/life-relationship`
  - 关系图谱能力
- `packages/life-orchestrator`
  - 多生命编排能力
- `packages/life-ui`
  - 通用 UI 组件与界面基础设施
- `packages/life-importers`
  - 旧系统导入器与中间格式转换
- `services/life-hub`
  - 后续长期运行的协调服务

## 规则

- 业务领域逻辑优先进入 `packages/`，不要直接塞进应用入口。
- 应用层负责组装，不负责重新定义核心领域模型。
- 服务层只承载需要独立运行的能力。
