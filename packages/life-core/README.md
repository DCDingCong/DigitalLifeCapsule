# life-core

## 做什么
定义 DigitalLifeCapsule 的核心领域模型与基础运行时工具。

当前除了 `Life / Workspace / TemporarySession` 的基础对象外，还承载了：
- 身份层：`identity`
- 人格层：`persona`
- 自我模型：`selfModel`
- 人格状态机：`personaState`
- 人格提示上下文与回归快照生成

## 怎么用
- 承载 `Life`、`Workspace`、`TemporarySession` 等核心实体定义
- 提供 schema、类型、创建函数与更新函数
- 为上层工作台、模型调用链路提供稳定的人格上下文
- 为后续人格回归验证提供快照与状态机基础

## 何时使用
- 需要定义或消费核心领域对象时
- 需要创建生命工作空间或更新生命档案时
- 需要把人格、自我模型和状态机编译进系统提示时

## 何时不要使用
- 不要把 UI 组件写在这里
- 不要把具体平台的存储实现写在这里
- 不要把模型调用、HTTP 请求或浏览器能力直接塞进这里
