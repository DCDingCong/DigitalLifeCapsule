# 领域模型：VoicePack

## 目标

`VoicePack` 用来描述某个数字生命当前可选的一组声音配置。

它不是播放器状态，也不是原始音频素材集合本体，而是：

- 生命级语音表达的候选集合
- 当前激活声音与 provider 引用之间的桥接层
- 后续“引用式导入”和“样本式导入”的统一承载对象

## 当前职责

- 绑定所属生命 `lifeId`
- 保存语音包名称与说明
- 保存来源类型 `sourceType`
- 保存 provider / model / voiceId / rate
- 保存试听文案 `previewText`
- 关联可选的本地资产包 `assetPackageId`
- 通过 `sortOrder` 参与当前生命内部的排序
- 为 `Life.activeVoicePackId` 提供可切换引用目标

## 当前结构

- `voicePackId`
- `lifeId`
- `name`
- `description`
- `sourceType`
- `provider`
- `model`
- `voiceId`
- `rate`
- `language`
- `previewText`
- `primarySampleId`
- `assetPackageId`
- `sortOrder`
- `createdAt`
- `updatedAt`

## `sourceType`

当前首版支持三类：

- `builtin`
  - 平台内置的默认语音预设
- `provider-reference`
  - 引用第三方 provider 已有声音
- `user-imported`
  - 当前用于样本式导入和本地资产包导入
  - 也用于成品语音包导入

## 与 `Life` 的关系

- 一个 `Life` 可以拥有多个 `VoicePack`
- `Life` 主记录只保存 `activeVoicePackId`
- 切换激活语音包时，运行时会把语音包里的最小播放参数同步回 `Life.speechSettings`

## 当前实现边界

- 已落地 `voicePackRepo`
- 已支持每个生命初始化默认内置语音包
- 已支持 provider 默认声音的试听
- 已支持把 provider 默认声音以 `provider-reference` 方式引用到当前生命

当前已落地：

- 样本式导入
- 本地资产包托管
- 成品语音包导入
- 语音包删除、重命名和排序管理
- 成品语音包导出与 `v1` 版本化
- 本地资产包批量预览
- 资产包重命名、单资产重命名 / 删除与主预览资产切换
- 统一 `listVoices` 发现接口与 provider 能力声明
- 语音表达区的轻量能力状态露出

当前仍未落地：

- `P8 -> P5` 的表现策略继续下沉

## provider 能力声明

当前 `VoicePack` 领域已经开始依赖统一的 voice 发现结果，但 provider HTTP 细节仍然留在应用层。

当前 discovery 结果至少包含：

- `options`
- `capability.provider`
- `capability.supportsVoiceDiscovery`
- `capability.discoveryMode`
- `capability.statusLabel`
- `capability.statusReason`

当前首版只内建：

- `openai-compatible`

当前允许的发现模式：

- `dynamic`
- `builtin-fallback`
- `disabled`

说明：

- `VoicePack` 领域知道“当前可发现哪些声音”和“为什么当前是回退状态”
- 但 `VoicePack` 领域不直接承载端点、HTTP 错误或 provider 私有报文字段

## 不变量

- `VoicePack` 不保存浏览器播放状态
- `VoicePack` 不直接保存音频缓存实体
- `VoicePack` 不直接保存音频二进制
- `VoicePack` 只承载“如何发声”的配置，不承载“说什么”的内容
