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
