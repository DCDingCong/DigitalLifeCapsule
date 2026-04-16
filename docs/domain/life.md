# 领域模型：Life

## 目的

`Life` 是产品中数字生命实例的核心实体。

## 职责

- 拥有稳定身份与唯一标识
- 关联外显形态与语音引用
- 持有心智配置引用
- 拥有私有记忆空间
- 参与关系网络与工作空间

## 必填字段

- `lifeId`
- `version`
- `displayName`
- `pronouns`
- `species`
- `identitySummary`
- `mindProfileId`
- `voiceProfileId`
- `embodimentProfileId`
- `privateMemoryStoreId`
- `createdAt`
- `updatedAt`

## 不变量

- 每个生命必须且只能有一个私有记忆所有权引用。
- 一个生命可以出现在多条关系中。
- 一个生命可以出现在多个工作空间中，但激活状态由工作空间决定。
- 一个生命定义中不得直接存储另一个生命的私有记忆。

## 备注

- `Life` 是产品级实体，不只是一个 prompt 包装层。
- 亲密关系设定是可选能力，不能写死进基础类型。
