# ADR 0006：P5 多模态表达系统分层架构

## 状态

- 状态：已接受
- 日期：2026-04-18

## 背景

随着 `P2/P3/P4/P6/P7/P8` 已经具备首版闭环，`P5` 不再适合继续完全后置。

但如果直接把：

- TTS
- ASR
- VAD
- Live2D
- VRM
- 唇形同步
- 表情同步

全部直接接进 `apps/life-web`，会立即出现三个问题：

1. 多模态绕过当前生命主链，形成第二套逻辑。
2. 语音、播放器、数字人渲染和领域状态混在一起，后续不可维护。
3. 一旦 renderer 或 provider 变化，会污染领域层和应用层。

同时，参考 AIRI 后可以确认：

- 音频 runtime 与 renderer runtime 必须独立分层
- provider-neutral 的语音契约是值得复用的工程经验
- VRM / Live2D 生命周期不应侵入核心领域层

## 决策

`P5` 采用“四层结构”，按渐进方式落地。

### 第一层：多模态契约层

职责：

- 定义统一的输入输出对象
- 不关心具体 provider，也不关心具体 renderer

建议位置：

- `packages/life-speech`
- `packages/life-presence`

### 第二层：语音 runtime 层

职责：

- 音频采集
- 播放
- 重采样
- VAD
- ASR / TTS 请求编排

建议位置：

- `packages/life-audio-runtime`

说明：

- 这一层参考 AIRI 的 `packages/audio` 和 `packages/stage-ui/src/workers/vad` 路线
- 但不沿用 AIRI 的包命名

### 第三层：存在感与外显状态层

职责：

- 读取 `P2/P3/P6/P7/P8`
- 输出统一 `PresenceState`
- 不直接渲染模型

建议位置：

- `packages/life-presence`

说明：

- `PresenceState` 只表达“当前该怎么显现”
- 不表达“用哪个模型渲染”

### 第四层：渲染驱动适配层

职责：

- 把统一 `PresenceState` 转成具体的 Live2D / VRM / 轻量画布表现

建议位置：

- `packages/life-renderer-live2d`
- `packages/life-renderer-vrm`

说明：

- 这层可以后置
- 不应先于语音输出和轻量在场感开工

## 不做的事

- 不把 Live2D / VRM runtime 放进 `life-core`
- 不让 TTS / ASR provider 直接进入页面组件
- 不让多模态绕过当前文本主链
- 不把 stage / avatar 语义提升成项目核心领域模型

## 结果

采用本 ADR 后，`P5` 的实现边界变为：

- `apps/life-web`
  - 先承接 `P5-A / P5-B / P5-C`
  - 以文本主链为核心，叠加消息级语音与轻量在场感
- `apps/life-studio`
  - 承接声线、外显和驱动配置
- `apps/life-desktop`
  - 后续承接更重的实时音频、设备权限和数字人表面

## 代价

- 早期会多出几个边界包，设计成本更高
- 第一阶段看起来“没有一把梭的多模态效果”

## 收益

- 不会为了做语音和数字人破坏当前文本主链
- renderer、provider、runtime 可以独立演进
- `P5` 可以逐步落地，而不是“要么全有，要么全无”
