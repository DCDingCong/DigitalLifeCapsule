# 领域补充：VoicePack 样本导入

## 目标

补充说明 `VoicePack.sample`、`voiceSampleRepo` 和 `voiceAssetPackageRepo` 的职责边界，避免把音频资产直接塞进主模型。

## 新增概念

### `LifeVoicePackSample`

这是挂在 `VoicePack` 上的最小样本元数据，只描述：

- `sampleId`
- `assetId`
- `fileName`
- `mimeType`
- `sizeBytes`
- `importedAt`

它不保存音频二进制本体。

### `primarySampleId`

这是挂在 `VoicePack` 上的可选引用，用来指向当前资产包里的“主预览资产”。

约束：

- 一个 `VoicePack` 最多只有一个 `primarySampleId`
- 若未显式指定，则回退到当前资产包中的第一条样本
- 若主预览资产被删除，则自动回退到剩余第一条
- 若样本被删空，则保留 `VoicePack` 本体，但清空 `primarySampleId` 和 `sample`

### `voiceSampleRepo`

这是工作台侧独立仓储，用来保存：

- `sampleId`
- `assetId`
- `voicePackId`
- `audioData`
- 与样本元数据一致的最小索引字段

### `voiceAssetPackageRepo`

这是工作台侧独立仓储，用来保存：

- `assetPackageId`
- `lifeId`
- `name`
- `description`
- `sourceType`
- `assetIds`

它负责描述“这一组本地音频资产属于哪个生命、对应哪个资产包”，但不直接保存音频二进制。

## 领域边界

### 为什么样本不写进 `VoicePack`

原因有三点：

1. `VoicePack` 是表达配置对象，不是音频资产对象
2. 音频二进制会污染主记录，增加恢复和同步成本
3. 后续无论是否进入真正的资产包系统，都需要把“配置”和“资产”拆开

### 当前样本式导入的真实语义

当前的 `user-imported` 不是“本地训练出一个新 voice”，而是：

- 保存参考音频样本
- 同时绑定一个 provider voice
- 生成一个可被当前生命激活和试听的 `VoicePack`

### 当前本地资产包导入的真实语义

当前的 `local-package` 是：

- 把多个本地音频文件托管到 `voiceSampleRepo`
- 用 `voiceAssetPackageRepo` 记录这组文件属于哪个生命和资产包
- 同时绑定一个 provider voice，生成可激活的 `VoicePack`

它仍不是：

- 本地训练出一个新 voice
- 完全脱离 provider 的本地 TTS

### 当前成品语音包导入的真实语义

当前的“成品语音包导入”是：

- 导入一个单文件 JSON 包
- 读取其中封装好的语音包元数据和 base64 内嵌音频资产
- 直接生成当前生命可激活的 `VoicePack` 和本地资产记录

它仍不是：

- zip 解包平台
- 训练任务系统
- 本地 cloning

### 当前成品语音包导出的真实语义

当前的“成品语音包导出”是：

- 从一个 `VoicePack` 及其关联本地资产构建单文件 JSON
- 当前版本固定为 `v1`
- 对无本地资产的 `provider-reference` 语音包，允许导出 metadata-only 包

它仍不是：

- zip 打包平台
- 跨设备同步协议
- 训练产物管理系统

## 当前不变项

- `VoicePack` 仍不承担浏览器播放状态
- `VoicePack` 仍不直接保存音频二进制
- `Life` 主记录仍只保存 `activeVoicePackId`

## 后续扩展方向

- 样本校验与去重
- 更稳定的跨 provider voice 发现协议
- `P8 -> P5` 的表现策略下沉
