# life-interaction-governance

## 做什么

提供 `P6` 交互变数治理的最小运行时能力：

- 交互治理事件抽取
- 治理画像生成
- 治理审计记录
- 长期治理报告

## 怎么用

- 在应用层把用户消息、关系状态、人格治理结果和最近解释结果映射成最小输入
- 调用 `buildInteractionGovernanceEvents(...)`
- 再调用 `buildInteractionGovernanceProfile(...)`
- 需要持久化时，调用 `createInteractionGovernanceAuditRecord(...)`
- 需要长期统计时，调用 `buildInteractionGovernanceLongTermReport(...)`

## 何时用

- 需要决定当前是否进入修复缓冲、边界缓冲或冷却窗口
- 需要约束主动触达、关系回写和回复节奏
- 需要输出 `P6` 长期治理报告

## 何时不要用

- 不要把它当作关系状态机本身
- 不要让它直接生成用户可见文案
- 不要把复杂 NLP 或模型推理塞进首版治理层
