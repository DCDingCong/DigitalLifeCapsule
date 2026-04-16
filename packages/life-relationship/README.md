# life-relationship

## 做什么

承载关系状态机与关系事件的最小运行时能力，当前优先服务于：

- 单生命与用户之间的关系状态
- 关系事件写回
- 冲突 / 修复 / 靠近 / 退缩的状态推进
- 关系上下文提示构建

## 怎么用

- 用 `createDefaultRelationshipState` 创建默认关系状态
- 用 `inferRelationshipEventFromTurn` 从一轮对话里推断关系事件
- 用 `applyRelationshipEvent` 把事件推进到关系状态
- 用 `explainRelationshipStage` 解释“为什么当前处于这个关系阶段”
- 用 `describeRelationshipEventImpact` 标记最近事件是在升温、降温、冻结还是修复关系
- 用 `resolveRelationshipReplyGuidance` 生成当前关系下的回复重点、节奏和避让项
- 用 `buildRelationshipPromptContext` 构造给模型的关系上下文

## 何时使用

- 需要表达“当前生命如何看待与用户的关系”时
- 需要把关系从轻量快照推进成可持久化状态机时

## 何时不要使用

- 不要把私有记忆存储直接写进这里
- 不要把多生命房间编排逻辑直接塞进这里
