# 领域模型：Relationship

## 目的

关系模型用于描述一个生命如何看待另一个生命，或用户如何定义两个生命之间的连接。

## 模型形态

关系是有方向的边。

- `sourceLifeId`
- `targetLifeId`
- `relationType`
- `affinity`
- `trust`
- `familiarity`
- `dependency`
- `boundaryNotes`
- `visibility`
- `updatedAt`

## 规则

- 关系边默认非对称。
- 如需反向关系，必须单独存储。
- 关系类型不会自动授予记忆访问权限。
- 关系值默认允许用户编辑；如需系统自动更新，必须显式允许。

## 候选关系类型

- creator
- companion
- friend
- rival
- partner
- guardian
- roommate
- coworker
- observer

## 待解问题

- MVP 界面中哪些关系字段允许直接编辑？
- 哪些字段应在后续版本中改为计算得出？

## 当前实现备注

- 当前仓库中的关系运行时已落到 `stage / trust / intimacy / tension / repairPressure` 五组分数与阶段快照。
- 主动消息投递后的关系事件回写不再只看触发源，也开始受 `P2` 人格治理结果约束。
- 当人格治理处于收紧期时，主动关系回写会主动收缩升温幅度，并优先保持低压修复节奏。
- 回复链路当前会读取 `P7` 诠释结果，`noise / busy` 等低信号场景不会再轻易误写成关系事件。
- 关系回写当前会读取 `P6` 交互治理摘要，边界/冷却窗口下会进一步收紧升温与信任推进。

## 客户化交付备注

面向客户交付路线中，正式的“生命与用户关系对象”已经补为 [customer-delivery](./customer-delivery.md) 中的 `LifeUserRelation`。

这意味着：
- 当前 `Relationship` 文档继续承载关系规则和关系语义
- 客户化路线中的主键、生命周期、版本引用和会话连接关系，改由 `LifeUserRelation` 承接
