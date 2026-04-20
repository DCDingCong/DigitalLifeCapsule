# 领域模型：Life

## 目标

`Life` 是产品中的单个数字生命档案，负责承载稳定身份、固定人格、自我模型，以及运行时的人格治理状态。

## 当前职责

- 持有稳定且唯一的 `lifeId`
- 绑定工作空间 `workspaceId`
- 绑定私有记忆空间 `privateMemoryStoreId`
- 保存固定人格参数 `persona`
- 保存自我模型 `selfModel`
- 保存运行时人格状态 `personaState`
- 保存人格治理信息 `personaGovernance`
- 保存生命级主动触达设置 `proactiveSettings`
- 保存生命级语音输出设置 `speechSettings`
- 保存当前激活语音包引用 `activeVoicePackId`
- 保存交互治理摘要 `interactionGovernance`
- 保存人性诠释摘要 `interpretationSummary`

## 当前结构

### 基础标识

- `lifeId`
- `version`
- `displayName`
- `summary`
- `source`
- `createdAt`
- `updatedAt`
- `activeVoicePackId`

### 身份模型 `identity`

- `selfName`
- `userName`
- `pronouns`
- `genderExpression`
- `speciesExpression`
- `identityTags`

### 固定人格 `persona`

- `coreTraits`
- `communicationStyle`
- `emotionalBaseline`
- `proactivity`
- `boundaryStrength`
- `responseRhythm`
- `valueAnchors`
- `expressionGuidelines`

### 自我模型 `selfModel`

- `roleToUser`
- `existenceStatement`
- `nonNegotiables`
- `preferredTopics`

### 运行时人格状态 `personaState`

- `mode`
- `stability`
- `reason`
- `updatedAt`

说明：
- `persona` 表示长期设定。
- `personaState` 表示当前会话阶段下的运行时状态，不替代固定人格档案。
- `personaState` 会同时受最近用户输入、人格回归趋势、关系窗口（高压 / 修复 / 亲近）和主动触发源影响。

### 人格治理 `personaGovernance`

- `autoCorrectionEnabled`
- `autoCorrectionCooldownHours`
- `autoCorrectionCount`
- `lastAutoCorrectionAt`
- `lastAutoCorrectionFingerprint`
- `lastAutoCorrectionSummary`
- `pendingCorrectionFingerprint`
- `pendingCorrectionSuggestedAt`
- `pendingCorrectionSummary`

说明：
- 该结构用于约束自动纠偏执行，不直接定义人格内容。
- 默认启用自动纠偏，但必须受冷却时间、指纹去重和待确认纠偏状态约束。
- `lastAutoCorrectionFingerprint` 用于避免同类漂移在短时间内重复自动应用。
- `pendingCorrection*` 用于记录已进入半自动流程、但还未直接落补丁的纠偏建议。

### 主动触达设置 `proactiveSettings`

- `enabled`
- `allowedTriggers`

说明：
- 该结构只负责控制某个生命是否允许进入主动调度，不定义主动内容本身。
- `allowedTriggers` 当前覆盖 `cold-start / digest-follow-up / memory-follow-up / timeline-check-in / scheduled-check-in / session-reopen`。
- 设置关闭或收紧后，调度层会优先回收未执行的主动任务。

### 语音输出设置 `speechSettings`

- `enabled`
- `autoPlayAssistant`
- `provider`
- `model`
- `voice`
- `rate`
- `format`

说明：
- 该结构只负责定义某个生命是否启用语音输出，以及默认声线、语速和格式偏好。
- `enabled` 和 `autoPlayAssistant` 默认都应关闭，必须由用户主动开启后才允许进入自动播报判定。
- `speechSettings` 属于生命级表达设置，不负责浏览器播放状态，也不保存音频缓存实体。
- 语音失败必须回退到文本，不允许让 TTS 状态反向污染主会话链路。

### 当前激活语音包引用 `activeVoicePackId`

- `activeVoicePackId`

说明：
- `Life` 只保存当前激活语音包的引用，不直接承载多个候选声音。
- 具体的语音包列表、来源类型和试听信息由独立 `VoicePack` 仓储管理。
- 切换 `activeVoicePackId` 时，会把对应语音包的最小运行参数同步回 `speechSettings`。

### 交互治理摘要 `interactionGovernance`

- `riskLevel`
- `bufferMode`
- `intimacyCap`
- `refusalMode`
- `inertiaHours`
- `irreversibleTraceWeight`
- `allowedProactiveTriggers`
- `suppressedProactiveTriggers`
- `eventTypes`
- `summary`
- `updatedAt`

说明：
- 该结构保存 `P6` 最近一次可直接读取的治理摘要。
- `allowedProactiveTriggers` 表示治理层当前真正放行的主动触发器清单；`boundary / cooldown` 窗口可收紧为空，`repair` 窗口默认只保留低压 `memory-follow-up`。
- 详细治理变化不堆进 `Life` 主记录，而是进入 append-only 审计层。

### 人性诠释摘要 `interpretationSummary`

- `topHypothesisKinds`
- `actionBiases`
- `emotionalImplications`
- `uncertaintyLevel`
- `summary`
- `updatedAt`

说明：
- 该结构保存 `P7` 最近一次可直接读取的解释摘要。
- 详细假设和证据变化进入独立解释审计层。

## 不变量

- 一个 `Life` 只能拥有一个私有记忆空间引用。
- `persona`、`selfModel`、`personaState`、`personaGovernance`、`proactiveSettings`、`speechSettings`、`activeVoicePackId`、`interactionGovernance`、`interpretationSummary` 职责分离，不允许混写。
- 自动纠偏只能写入最小补丁，不允许跳过治理层直接重写整个人格档案。
- `personaGovernance` 只记录治理状态，不替代回归样本和会话证据。

## 与其他领域的边界

- `Life` 不直接存储 `Memory` 内容，只保存记忆空间引用。
- `Life` 不直接存储 `Relationship` 状态，只通过外部关系记录关联。
- `Workspace` 负责交互入口和会话承载，不替代 `Life` 档案本身。
- 面向客户交付路线中，`Life` 的稳定本体版本与关系演化版本进一步拆到 [customer-delivery](./customer-delivery.md) 中的 `LifeCoreProfileVersion / LifeUserExpressionVersion`。

## 当前实现备注

- `P2` 已接入结构化纠偏建议、自动纠偏冷却策略、长期回归报告。
- 当前自动纠偏仍采用保守策略，只在持续漂移且满足治理条件时执行最小补丁。
- 运行时人格状态推进已区分关系高压窗口与修复窗口，并对 `cold-start / digest-follow-up / memory-follow-up / timeline-check-in / session-reopen / scheduled-check-in` 六类主动触发分别建模。
- 自动纠偏策略已从单一自动执行扩展到 `skip / semi-auto / auto-apply` 三层决策。
- 人格治理结果已开始反哺 `P3 / P4`：治理收紧时会压低主动升温幅度，并让修复型跟进优先于通用问候。
- 主动调度已接入生命级开关和触发源白名单，工作台可直接调整并即时影响待执行任务。
- `Life` 当前已额外挂载 `P6` 交互治理摘要与 `P7` 人性诠释摘要，供主动调度、关系回写、prompt 组装和表现策略直接读取。
- `Life` 当前已补生命级 `speechSettings`，用于承接 `P5-A` 的消息级 TTS 开关和基础声线偏好。
- `Life` 当前已补 `activeVoicePackId`，用于把当前生命与独立 `VoicePack` 仓储中的激活声音关联起来。
