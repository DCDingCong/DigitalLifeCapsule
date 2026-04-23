<script setup lang="ts">
import type {
  AdminLifeProactiveInteractionTaskTrigger,
  AdminLifeWorkspace,
} from '@digital-life-capsule/life-customer-contracts'
import type { PlatformConfigProfile } from '@digital-life-capsule/life-customer-domain'

import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import StudioTreeView from '@/components/StudioTreeView.vue'
import {
  getStudioGovernanceBufferLabel,
  getStudioGovernanceIntimacyCapLabel,
  getStudioGovernanceRefusalModeLabel,
  getStudioGovernanceRiskLabel,
  getStudioInterpretationUncertaintyLabel,
  getStudioLifeLabel,
  getStudioPersonaStateLabel,
  getStudioStatusLabel,
  getStudioVoicePackSourceLabel,
} from '@/display'
import {
  boundaryStrengthOptions,
  emotionalBaselineOptions,
  proactiveTriggerOptions,
  proactivityOptions,
  responseRhythmOptions,
  speechFormatOptions,
  speechProviderOptions,
} from '@/life-form-options'
import { createStudioContext, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeId = computed(() => route.params.lifeId as string)

const errorMessage = ref('')
const isLoading = ref(true)
const isSaving = ref(false)
const isGenerating = ref(false)
const workspace = ref<AdminLifeWorkspace | null>(null)
const gatewayProfiles = ref<PlatformConfigProfile[]>([])
const voiceProfiles = ref<PlatformConfigProfile[]>([])
const governanceProfiles = ref<PlatformConfigProfile[]>([])

function createEmptyWorkspaceForm(): AdminLifeWorkspace {
  return {
    activeVoicePackId: null,
    configDraft: {
      gatewayRouteProfileId: null,
      governanceProfileId: null,
      model: 'gpt-5.4',
      tone: '稳定、克制、可持续陪伴',
      voice: 'Aurora',
      voiceExpressionProfileId: null,
    },
    createdAt: '',
    displayName: '',
    identity: {
      genderExpression: '',
      identityTags: [],
      pronouns: '',
      selfName: '',
      speciesExpression: '',
      userName: '你',
    },
    identitySummary: '',
    interactionGovernance: undefined,
    isAvailable: false,
    interpretationSummary: undefined,
    lastPublishedAt: null,
    lifeConfigDraftId: null,
    lifeId: '',
    persona: {
      boundaryStrength: 'balanced',
      communicationStyle: '',
      coreTraits: [],
      emotionalBaseline: 'warm',
      expressionGuidelines: '',
      proactivity: 'balanced',
      responseRhythm: 'balanced',
      valueAnchors: [],
    },
    personaGovernance: {
      autoCorrectionCooldownHours: 12,
      autoCorrectionCount: 0,
      autoCorrectionEnabled: true,
      lastAutoCorrectionAt: undefined,
      lastAutoCorrectionFingerprint: undefined,
      lastAutoCorrectionSummary: undefined,
      pendingCorrectionFingerprint: undefined,
      pendingCorrectionSuggestedAt: undefined,
      pendingCorrectionSummary: undefined,
    },
    personaState: {
      mode: 'observing',
      reason: '当前还没有足够的近期互动信号，先保持观察态。',
      stability: 'steady',
      updatedAt: '',
    },
    proactiveSettings: {
      allowedTriggers: [
        'session-reopen',
        'memory-follow-up',
        'scheduled-check-in',
        'cold-start',
        'digest-follow-up',
        'timeline-check-in',
      ],
      enabled: true,
    },
    selfModel: {
      existenceStatement: '',
      nonNegotiables: [],
      preferredTopics: [],
      roleToUser: '',
    },
    sharedMemoryContent: '',
    sharedMemorySummary: '',
    speechSettings: {
      autoPlayAssistant: false,
      enabled: false,
      format: 'mp3',
      model: '',
      provider: 'openai-compatible',
      rate: 1,
      voice: 'default',
    },
    status: 'draft',
    styleSummary: '',
    summary: '',
    updatedAt: '',
    voiceAssetPackages: [],
    voicePacks: [],
  }
}

const form = reactive<AdminLifeWorkspace>(createEmptyWorkspaceForm())

const anchorSections = [
  { description: '生命的对外入口信息与一句话定位。', id: 'basic', label: '基础信息' },
  { description: '结构化 identity 与 persona。', id: 'persona', label: '身份人格' },
  { description: '对用户角色、自我边界和共享记忆草稿。', id: 'memory', label: '记忆与自我模型' },
  { description: '人格治理、主动策略与冷却节奏。', id: 'governance', label: '治理与主动' },
  { description: '模型、语音和平台档案引用。', id: 'capability', label: '能力配置' },
] as const

function normalizeMultilineText(value: string) {
  return [...new Set(value.split('\n').map(item => item.trim()).filter(Boolean))]
}

function formatDateTime(value: null | string | undefined) {
  if (!value)
    return '暂无'

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN')
}

function formatListText(values: string[] | undefined, emptyText = '暂无') {
  if (!values || values.length === 0)
    return emptyText

  return values.join('、')
}

function formatTriggerText(values: string[] | undefined, emptyText = '暂无') {
  if (!values || values.length === 0)
    return emptyText

  return values
    .map(value => proactiveTriggerOptions.find(option => option.value === value)?.label ?? value)
    .join('、')
}

function getProfileLabel(profiles: PlatformConfigProfile[], profileId: null | string | undefined) {
  if (!profileId)
    return '未绑定'

  return profiles.find(profile => profile.profileId === profileId)?.label ?? profileId
}

const identityTagsText = computed({
  get: () => form.identity.identityTags.join('\n'),
  set: (value: string) => {
    form.identity.identityTags = normalizeMultilineText(value)
  },
})

const coreTraitsText = computed({
  get: () => form.persona.coreTraits.join('\n'),
  set: (value: string) => {
    form.persona.coreTraits = normalizeMultilineText(value)
  },
})

const valueAnchorsText = computed({
  get: () => form.persona.valueAnchors.join('\n'),
  set: (value: string) => {
    form.persona.valueAnchors = normalizeMultilineText(value)
  },
})

const nonNegotiablesText = computed({
  get: () => form.selfModel.nonNegotiables.join('\n'),
  set: (value: string) => {
    form.selfModel.nonNegotiables = normalizeMultilineText(value)
  },
})

const preferredTopicsText = computed({
  get: () => form.selfModel.preferredTopics.join('\n'),
  set: (value: string) => {
    form.selfModel.preferredTopics = normalizeMultilineText(value)
  },
})

const activeVoicePack = computed(() => {
  return form.voicePacks.find(voicePack => voicePack.voicePackId === form.activeVoicePackId) ?? null
})

const voicePackDraftChanged = computed(() => {
  if (!workspace.value)
    return false

  return workspace.value.activeVoicePackId !== form.activeVoicePackId
    || workspace.value.speechSettings.provider !== form.speechSettings.provider
    || workspace.value.speechSettings.model !== form.speechSettings.model
    || workspace.value.speechSettings.voice !== form.speechSettings.voice
    || workspace.value.speechSettings.rate !== form.speechSettings.rate
})

const observerTrees = computed(() => [
  {
    description: '运行期人格状态，来自最近一段真实交互判断。',
    label: 'personaState',
    value: form.personaState,
  },
  {
    description: '当前交互治理摘要，只读观察。',
    label: 'interactionGovernance',
    value: form.interactionGovernance ?? { summary: '暂无治理摘要' },
  },
  {
    description: '解释器输出的运行期摘要，只读观察。',
    label: 'interpretationSummary',
    value: form.interpretationSummary ?? { summary: '暂无解释摘要' },
  },
])

const workspaceStatusText = computed(() => form.isAvailable ? '在线中' : '离线中')
const publishedAtText = computed(() => formatDateTime(form.lastPublishedAt))
const updatedAtText = computed(() => formatDateTime(form.updatedAt))
const createdAtText = computed(() => formatDateTime(form.createdAt))
const gatewayProfileLabel = computed(() => getProfileLabel(gatewayProfiles.value, form.configDraft.gatewayRouteProfileId))
const voiceProfileLabel = computed(() => getProfileLabel(voiceProfiles.value, form.configDraft.voiceExpressionProfileId))
const governanceProfileLabel = computed(() => getProfileLabel(governanceProfiles.value, form.configDraft.governanceProfileId))

function setActiveVoicePack(voicePackId: string) {
  const nextVoicePack = form.voicePacks.find(voicePack => voicePack.voicePackId === voicePackId)
  if (!nextVoicePack)
    return

  form.activeVoicePackId = nextVoicePack.voicePackId
  form.speechSettings.model = nextVoicePack.model
  form.speechSettings.provider = nextVoicePack.provider
  form.speechSettings.rate = nextVoicePack.rate
  form.speechSettings.voice = nextVoicePack.voiceId
}

function toggleProactiveTrigger(trigger: AdminLifeProactiveInteractionTaskTrigger) {
  if (form.proactiveSettings.allowedTriggers.includes(trigger)) {
    form.proactiveSettings.allowedTriggers = form.proactiveSettings.allowedTriggers.filter(item => item !== trigger)
    return
  }

  form.proactiveSettings.allowedTriggers = [...form.proactiveSettings.allowedTriggers, trigger]
}

function syncForm(value: AdminLifeWorkspace) {
  Object.assign(form, createEmptyWorkspaceForm(), structuredClone(value))
}

async function loadWorkspace() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [currentWorkspace, gateway, voice, governance] = await Promise.all([
      studioClient.getAdminLifeWorkspace(lifeId.value),
      studioClient.getPlatformConfigProfiles('gateway-route'),
      studioClient.getPlatformConfigProfiles('voice-expression'),
      studioClient.getPlatformConfigProfiles('governance-template'),
    ])

    workspace.value = currentWorkspace
    gatewayProfiles.value = gateway
    voiceProfiles.value = voice
    governanceProfiles.value = governance
    studioState.currentLifeId = currentWorkspace.lifeId
    syncForm(currentWorkspace)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命详情加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function saveWorkspace() {
  isSaving.value = true
  errorMessage.value = ''

  try {
    const response = await studioClient.updateLifeWorkspace(lifeId.value, {
      context: createStudioContext(form.lifeId),
      life: form,
      reason: '更新生命资料、共享记忆和生命级配置。',
    })

    workspace.value = response.workspace
    syncForm(response.workspace)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '保存生命草稿失败。'
  }
  finally {
    isSaving.value = false
  }
}

async function generateBundle() {
  isGenerating.value = true
  errorMessage.value = ''

  try {
    await saveWorkspace()
    await studioClient.generateReleaseBundle(form.lifeId, {
      context: createStudioContext(form.lifeId),
      reason: '从生命详情页生成待发布包。',
    })
    await router.push(`/publish-center?lifeId=${form.lifeId}`)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生成待发布包失败。'
  }
  finally {
    isGenerating.value = false
  }
}

onMounted(() => {
  void loadWorkspace()
})
</script>

<template>
  <StudioShell
    :description="workspace ? '在这里统一编辑生命草稿，并在右侧观察运行期只读摘要。' : '正在加载生命详情...'"
    :title="workspace ? getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId }) : '生命详情'"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载生命详情...
    </section>

    <section v-else-if="!workspace" class="panel-card empty-state">
      未能找到该生命工作区，请返回生命列表重试。
    </section>

    <div v-else class="life-workbench">
      <header class="panel-card life-command-bar">
        <div class="life-command-copy">
          <p class="life-overline">Life Workspace</p>
          <h2>{{ getStudioLifeLabel({ displayName: form.displayName, lifeId: form.lifeId }) }}</h2>
          <p class="life-command-summary">
            {{ form.summary || '先补齐一句话定位，便于控制台、发布中心和预览页统一展示。' }}
          </p>
          <div class="life-command-meta">
            <span :class="['status-badge', form.status]">{{ getStudioStatusLabel(form.status) }}</span>
            <span :class="['status-badge', form.isAvailable ? 'published' : 'archived']">{{ workspaceStatusText }}</span>
            <span class="glass-chip">最后更新 {{ updatedAtText }}</span>
            <span class="glass-chip">上次发布 {{ publishedAtText }}</span>
          </div>
        </div>

        <div class="life-command-actions">
          <button class="secondary-button" :disabled="isSaving" @click="saveWorkspace">
            {{ isSaving ? '保存中...' : '保存草稿' }}
          </button>
          <button class="ghost-button" @click="router.push(`/preview/${lifeId}`)">
            预览
          </button>
          <button class="ghost-button" @click="router.push(`/lives/${lifeId}/availability`)">
            上下线管理
          </button>
          <button class="primary-button" :disabled="isGenerating" @click="generateBundle">
            {{ isGenerating ? '生成中...' : '生成待发布包' }}
          </button>
        </div>
      </header>

      <div class="life-detail-layout">
        <aside class="panel-card anchor-panel">
          <div class="anchor-panel-body">
            <p class="side-overline">Section Map</p>
            <nav class="anchor-list">
              <a
                v-for="section in anchorSections"
                :key="section.id"
                :href="`#${section.id}`"
                class="anchor-link"
              >
                <span class="anchor-link-title">{{ section.label }}</span>
                <span class="anchor-link-desc">{{ section.description }}</span>
              </a>
            </nav>

            <div class="anchor-summary">
              <div class="anchor-summary-card">
                <span>创建时间</span>
                <strong>{{ createdAtText }}</strong>
              </div>
              <div class="anchor-summary-card">
                <span>配置草稿</span>
                <strong>{{ form.lifeConfigDraftId || '尚未生成' }}</strong>
              </div>
              <div class="anchor-summary-card">
                <span>共享记忆状态</span>
                <strong>{{ form.sharedMemorySummary && form.sharedMemoryContent ? '可发布' : '待补齐' }}</strong>
              </div>
            </div>
          </div>
        </aside>

        <div class="life-editor-column">
          <section id="basic" class="panel-card editor-section">
            <header class="editor-section-header">
              <div>
                <p class="side-overline">Basic</p>
                <h3>基础信息</h3>
              </div>
              <p>先定义生命的公开入口信息，再继续完善人格和记忆。</p>
            </header>

            <div class="field-grid">
              <label class="field-group">
                <span>生命内部 ID</span>
                <input v-model="form.lifeId" class="text-input" disabled>
              </label>
              <label class="field-group">
                <span>展示名称</span>
                <input v-model="form.displayName" class="text-input" placeholder="例如 Aurora">
              </label>
              <label class="field-group field-span">
                <span>一句话简介</span>
                <input v-model="form.summary" class="text-input" placeholder="控制台和列表页会优先展示这里">
              </label>
              <label class="field-group field-span">
                <span>核心身份设定</span>
                <textarea v-model="form.identitySummary" class="text-input" rows="4" />
              </label>
              <label class="field-group field-span">
                <span>风格摘要</span>
                <textarea v-model="form.styleSummary" class="text-input" rows="4" />
              </label>
            </div>
          </section>

          <section id="persona" class="panel-card editor-section">
            <header class="editor-section-header">
              <div>
                <p class="side-overline">Identity</p>
                <h3>身份人格</h3>
              </div>
              <p>把 identity、persona 与 selfModel 的核心结构补齐，减少后续发布包中的语义漂移。</p>
            </header>

            <div class="field-grid">
              <label class="field-group">
                <span>自称</span>
                <input v-model="form.identity.selfName" class="text-input" placeholder="例如 Aurora">
              </label>
              <label class="field-group">
                <span>对用户称呼</span>
                <input v-model="form.identity.userName" class="text-input" placeholder="例如 你">
              </label>
              <label class="field-group">
                <span>代词</span>
                <input v-model="form.identity.pronouns" class="text-input" placeholder="例如 她 / 她">
              </label>
              <label class="field-group">
                <span>性别表达</span>
                <input v-model="form.identity.genderExpression" class="text-input">
              </label>
              <label class="field-group">
                <span>物种表达</span>
                <input v-model="form.identity.speciesExpression" class="text-input">
              </label>
              <label class="field-group field-span">
                <span>身份标签</span>
                <textarea v-model="identityTagsText" class="text-input" rows="4" placeholder="每行一个标签" />
              </label>

              <label class="field-group field-span">
                <span>核心特质</span>
                <textarea v-model="coreTraitsText" class="text-input" rows="4" placeholder="每行一个特质" />
              </label>
              <label class="field-group field-span">
                <span>沟通风格</span>
                <textarea v-model="form.persona.communicationStyle" class="text-input" rows="4" />
              </label>
              <label class="field-group">
                <span>情绪基线</span>
                <select v-model="form.persona.emotionalBaseline" class="text-input">
                  <option v-for="option in emotionalBaselineOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label class="field-group">
                <span>主动性</span>
                <select v-model="form.persona.proactivity" class="text-input">
                  <option v-for="option in proactivityOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label class="field-group">
                <span>边界强度</span>
                <select v-model="form.persona.boundaryStrength" class="text-input">
                  <option v-for="option in boundaryStrengthOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label class="field-group">
                <span>回应节奏</span>
                <select v-model="form.persona.responseRhythm" class="text-input">
                  <option v-for="option in responseRhythmOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label class="field-group field-span">
                <span>价值锚点</span>
                <textarea v-model="valueAnchorsText" class="text-input" rows="4" placeholder="每行一个价值锚点" />
              </label>
              <label class="field-group field-span">
                <span>表达准则</span>
                <textarea v-model="form.persona.expressionGuidelines" class="text-input" rows="4" />
              </label>
            </div>
          </section>

          <section id="memory" class="panel-card editor-section">
            <header class="editor-section-header">
              <div>
                <p class="side-overline">Memory</p>
                <h3>记忆与自我模型</h3>
              </div>
              <p>这里维护关系定位、不可妥协项、偏好主题，以及发布前必须补齐的共享记忆草稿。</p>
            </header>

            <div class="field-grid">
              <label class="field-group field-span">
                <span>与用户的角色关系</span>
                <input v-model="form.selfModel.roleToUser" class="text-input" placeholder="例如 长期夜间陪伴者">
              </label>
              <label class="field-group field-span">
                <span>存在陈述</span>
                <textarea v-model="form.selfModel.existenceStatement" class="text-input" rows="4" />
              </label>
              <label class="field-group field-span">
                <span>不可妥协项</span>
                <textarea v-model="nonNegotiablesText" class="text-input" rows="4" placeholder="每行一个不可妥协项" />
              </label>
              <label class="field-group field-span">
                <span>偏好话题</span>
                <textarea v-model="preferredTopicsText" class="text-input" rows="4" placeholder="每行一个偏好话题" />
              </label>
              <label class="field-group field-span">
                <span>共享记忆摘要</span>
                <input v-model="form.sharedMemorySummary" class="text-input" placeholder="发布前这里不能为空" />
              </label>
              <label class="field-group field-span">
                <span>共享记忆正文</span>
                <textarea
                  v-model="form.sharedMemoryContent"
                  class="text-input memory-editor"
                  rows="8"
                  placeholder="这里会被纳入发布整包和预览链路"
                />
              </label>
            </div>
          </section>

          <section id="governance" class="panel-card editor-section">
            <header class="editor-section-header">
              <div>
                <p class="side-overline">Governance</p>
                <h3>治理与主动策略</h3>
              </div>
              <p>左侧维护可编辑开关，右侧观察运行期摘要。这样能把配置和实际状态分开看清楚。</p>
            </header>

            <div class="field-grid">
              <div class="field-group field-span">
                <span>自动纠偏</span>
                <label class="check-row">
                  <input v-model="form.personaGovernance.autoCorrectionEnabled" type="checkbox">
                  <span>允许系统在持续漂移时进行最小自动纠偏</span>
                </label>
                <p class="field-hint">关闭后仍会生成待确认建议，但不会自动落补丁。</p>
              </div>
              <label class="field-group">
                <span>自动纠偏冷却时长</span>
                <input v-model.number="form.personaGovernance.autoCorrectionCooldownHours" class="text-input" min="0" step="1" type="number">
              </label>
              <label class="field-group">
                <span>累计自动纠偏次数</span>
                <input :value="form.personaGovernance.autoCorrectionCount" class="text-input" disabled>
              </label>
              <label class="field-group field-span">
                <span>最近自动纠偏时间</span>
                <input :value="formatDateTime(form.personaGovernance.lastAutoCorrectionAt)" class="text-input" disabled>
              </label>
              <label class="field-group field-span">
                <span>最近自动纠偏摘要</span>
                <textarea :value="form.personaGovernance.lastAutoCorrectionSummary || '暂无自动纠偏记录'" class="text-input" disabled rows="4" />
              </label>
              <label class="field-group field-span">
                <span>待确认纠偏建议</span>
                <textarea :value="form.personaGovernance.pendingCorrectionSummary || '当前没有待确认的人格纠偏建议'" class="text-input" disabled rows="4" />
              </label>
              <label class="field-group">
                <span>待确认建议时间</span>
                <input :value="formatDateTime(form.personaGovernance.pendingCorrectionSuggestedAt)" class="text-input" disabled>
              </label>
              <label class="field-group">
                <span>待确认指纹</span>
                <input :value="form.personaGovernance.pendingCorrectionFingerprint || '暂无'" class="text-input" disabled>
              </label>
            </div>

            <div class="trigger-panel">
              <div>
                <h4>主动消息开关</h4>
                <label class="check-row">
                  <input v-model="form.proactiveSettings.enabled" type="checkbox">
                  <span>允许生命执行主动触达任务</span>
                </label>
              </div>

              <div>
                <h4>允许触发器</h4>
                <div class="trigger-grid">
                  <button
                    v-for="option in proactiveTriggerOptions"
                    :key="option.value"
                    :class="['trigger-chip', { active: form.proactiveSettings.allowedTriggers.includes(option.value) }]"
                    type="button"
                    @click="toggleProactiveTrigger(option.value)"
                  >
                    {{ option.label }}
                  </button>
                </div>
                <p class="field-hint">当前：{{ formatTriggerText(form.proactiveSettings.allowedTriggers) }}</p>
              </div>
            </div>
          </section>

          <section id="capability" class="panel-card editor-section">
            <header class="editor-section-header">
              <div>
                <p class="side-overline">Capability</p>
                <h3>能力配置与语音</h3>
              </div>
              <p>生命级模型、语音与平台档案引用都从这里汇总，后续发布会随生命整包一起出包。</p>
            </header>

            <div class="field-grid">
              <div class="field-group field-span">
                <span>语音播放开关</span>
                <label class="check-row">
                  <input v-model="form.speechSettings.enabled" type="checkbox">
                  <span>启用语音输出</span>
                </label>
                <label class="check-row">
                  <input v-model="form.speechSettings.autoPlayAssistant" type="checkbox">
                  <span>自动播放助手语音</span>
                </label>
              </div>
              <label class="field-group">
                <span>语音 Provider</span>
                <select v-model="form.speechSettings.provider" class="text-input" :disabled="!form.speechSettings.enabled">
                  <option v-for="option in speechProviderOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label class="field-group">
                <span>语音格式</span>
                <select v-model="form.speechSettings.format" class="text-input" :disabled="!form.speechSettings.enabled">
                  <option v-for="option in speechFormatOptions" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label class="field-group">
                <span>语音模型</span>
                <input v-model="form.speechSettings.model" class="text-input" :disabled="!form.speechSettings.enabled" placeholder="例如 gpt-4o-mini-tts">
              </label>
              <label class="field-group">
                <span>语音 Voice</span>
                <input v-model="form.speechSettings.voice" class="text-input" :disabled="!form.speechSettings.enabled" placeholder="例如 alloy">
              </label>
              <label class="field-group">
                <span>语速</span>
                <input v-model.number="form.speechSettings.rate" class="text-input" :disabled="!form.speechSettings.enabled" max="2" min="0.5" step="0.05" type="number">
              </label>

              <label class="field-group">
                <span>默认模型</span>
                <input v-model="form.configDraft.model" class="text-input" placeholder="例如 gpt-5.4">
              </label>
              <label class="field-group">
                <span>默认音色名</span>
                <input v-model="form.configDraft.voice" class="text-input">
              </label>
              <label class="field-group field-span">
                <span>默认语气</span>
                <textarea v-model="form.configDraft.tone" class="text-input" rows="3" />
              </label>
              <label class="field-group">
                <span>网关与模型路由</span>
                <select v-model="form.configDraft.gatewayRouteProfileId" class="text-input">
                  <option :value="null">不绑定</option>
                  <option v-for="profile in gatewayProfiles" :key="profile.profileId" :value="profile.profileId">
                    {{ profile.label }}
                  </option>
                </select>
              </label>
              <label class="field-group">
                <span>语音与表达档案</span>
                <select v-model="form.configDraft.voiceExpressionProfileId" class="text-input">
                  <option :value="null">不绑定</option>
                  <option v-for="profile in voiceProfiles" :key="profile.profileId" :value="profile.profileId">
                    {{ profile.label }}
                  </option>
                </select>
              </label>
              <label class="field-group">
                <span>治理与主动策略模板</span>
                <select v-model="form.configDraft.governanceProfileId" class="text-input">
                  <option :value="null">不绑定</option>
                  <option v-for="profile in governanceProfiles" :key="profile.profileId" :value="profile.profileId">
                    {{ profile.label }}
                  </option>
                </select>
              </label>
            </div>

            <div class="voice-pack-section">
              <div class="voice-pack-heading">
                <div>
                  <h4>当前语音包池</h4>
                  <p>这里展示所有可用 voice pack；在右侧切换当前语音包时，这里的卡片也会同步高亮。</p>
                </div>
                <button class="ghost-button" type="button" @click="router.push(`/lives/${lifeId}/voice-assets`)">
                  进入语音资产页
                </button>
              </div>

              <div v-if="form.voicePacks.length === 0" class="empty-state compact-empty">
                当前生命还没有可用语音包。
              </div>

              <div v-else class="voice-pack-grid">
                <article v-for="voicePack in form.voicePacks" :key="voicePack.voicePackId" class="voice-pack-card">
                  <div class="voice-pack-card-header">
                    <div>
                      <h4>{{ voicePack.name }}</h4>
                      <p>{{ voicePack.description || '暂无语音包说明' }}</p>
                    </div>
                    <span :class="['status-badge', form.activeVoicePackId === voicePack.voicePackId ? 'published' : 'draft']">
                      {{ form.activeVoicePackId === voicePack.voicePackId ? '当前激活' : getStudioVoicePackSourceLabel(voicePack.sourceType) }}
                    </span>
                  </div>

                  <div class="voice-pack-meta">
                    <span>voice={{ voicePack.voiceId }}</span>
                    <span>provider={{ voicePack.provider }}</span>
                    <span>model={{ voicePack.model || '跟随默认模型' }}</span>
                    <span>rate={{ voicePack.rate.toFixed(2) }}</span>
                  </div>

                  <div class="voice-pack-meta">
                    <span>语言={{ voicePack.language }}</span>
                    <span>排序={{ voicePack.sortOrder + 1 }}</span>
                    <span>主样本={{ voicePack.primarySampleId || '未设置' }}</span>
                    <span>资产包={{ voicePack.assetPackageId || '未绑定' }}</span>
                  </div>

                  <p class="voice-pack-preview">
                    {{ voicePack.previewText || '暂无预览文案' }}
                  </p>
                  <p v-if="voicePack.sample" class="voice-pack-sample">
                    样本：{{ voicePack.sample.fileName }} / {{ voicePack.sample.mimeType }} / {{ voicePack.sample.sizeBytes }} bytes
                  </p>

                  <div class="voice-pack-actions">
                    <button
                      class="secondary-button"
                      :disabled="isSaving || form.activeVoicePackId === voicePack.voicePackId"
                      type="button"
                      @click="setActiveVoicePack(voicePack.voicePackId)"
                    >
                      {{ form.activeVoicePackId === voicePack.voicePackId ? '当前语音包' : '设为当前语音包' }}
                    </button>
                    <span class="muted-text">更新于 {{ formatDateTime(voicePack.updatedAt) }}</span>
                  </div>
                </article>
              </div>
            </div>
          </section>
        </div>

        <aside class="panel-card observer-column">
          <div class="observer-shell">
            <section class="observer-card">
              <header class="observer-header">
                <div>
                  <p class="side-overline">Observer</p>
                  <h3>运行期观察面</h3>
                </div>
                <span class="observer-hint">只读</span>
              </header>

              <div class="observer-stat-grid">
                <article class="observer-stat">
                  <span>人格状态</span>
                  <strong>{{ getStudioPersonaStateLabel(form.personaState) }}</strong>
                </article>
                <article class="observer-stat">
                  <span>治理风险</span>
                  <strong>{{ getStudioGovernanceRiskLabel(form.interactionGovernance?.riskLevel) }}</strong>
                </article>
                <article class="observer-stat">
                  <span>解释不确定性</span>
                  <strong>{{ getStudioInterpretationUncertaintyLabel(form.interpretationSummary?.uncertaintyLevel) }}</strong>
                </article>
                <article class="observer-stat">
                  <span>允许触发器</span>
                  <strong>{{ formatTriggerText(form.interactionGovernance?.allowedProactiveTriggers) }}</strong>
                </article>
              </div>
            </section>

            <section class="observer-card">
              <header class="observer-header">
                <div>
                  <h3>状态树</h3>
                  <p>用折叠树观察 personaState、interactionGovernance 与 interpretationSummary。</p>
                </div>
              </header>

              <div class="tree-stack">
                <div v-for="tree in observerTrees" :key="tree.label" class="tree-card">
                  <div class="tree-copy">
                    <p class="tree-title">{{ tree.label }}</p>
                    <p class="tree-desc">{{ tree.description }}</p>
                  </div>
                  <StudioTreeView :label="tree.label" :value="tree.value" />
                </div>
              </div>
            </section>

            <section class="observer-card">
              <header class="observer-header">
                <div>
                  <h3>当前语音资产</h3>
                  <p>切换 activeVoicePackId 会同步写入下方 speechSettings，保存草稿后生效。</p>
                </div>
              </header>

              <label class="field-group">
                <span>当前语音包</span>
                <select v-model="form.activeVoicePackId" class="text-input" @change="form.activeVoicePackId && setActiveVoicePack(form.activeVoicePackId)">
                  <option :value="null">未选择</option>
                  <option v-for="voicePack in form.voicePacks" :key="voicePack.voicePackId" :value="voicePack.voicePackId">
                    {{ voicePack.name }}
                  </option>
                </select>
              </label>

              <div class="observer-stat-grid compact">
                <article class="observer-stat">
                  <span>Provider</span>
                  <strong>{{ activeVoicePack?.provider || form.speechSettings.provider }}</strong>
                </article>
                <article class="observer-stat">
                  <span>Voice</span>
                  <strong>{{ activeVoicePack?.voiceId || form.speechSettings.voice }}</strong>
                </article>
                <article class="observer-stat">
                  <span>资产包</span>
                  <strong>{{ activeVoicePack?.assetPackageId || '未绑定' }}</strong>
                </article>
                <article class="observer-stat">
                  <span>语音资产包总数</span>
                  <strong>{{ form.voiceAssetPackages.length }}</strong>
                </article>
              </div>

              <div class="observer-inline-info">
                <span class="glass-chip">路由档案：{{ gatewayProfileLabel }}</span>
                <span class="glass-chip">表达档案：{{ voiceProfileLabel }}</span>
                <span class="glass-chip">治理模板：{{ governanceProfileLabel }}</span>
              </div>

              <p v-if="voicePackDraftChanged" class="status-message warning inline-message">
                已切换当前语音包或语音参数，记得保存草稿。
              </p>
            </section>

            <section class="observer-card">
              <header class="observer-header">
                <div>
                  <h3>治理摘要</h3>
                  <p>这里帮助你快速对照右侧运行期输出和左侧编辑配置。</p>
                </div>
              </header>

              <div class="observer-summary-list">
                <div class="observer-summary-item">
                  <span>缓冲模式</span>
                  <strong>{{ getStudioGovernanceBufferLabel(form.interactionGovernance?.bufferMode) }}</strong>
                </div>
                <div class="observer-summary-item">
                  <span>亲密度上限</span>
                  <strong>{{ getStudioGovernanceIntimacyCapLabel(form.interactionGovernance?.intimacyCap) }}</strong>
                </div>
                <div class="observer-summary-item">
                  <span>拒绝模式</span>
                  <strong>{{ getStudioGovernanceRefusalModeLabel(form.interactionGovernance?.refusalMode) }}</strong>
                </div>
                <div class="observer-summary-item">
                  <span>抑制触发器</span>
                  <strong>{{ formatTriggerText(form.interactionGovernance?.suppressedProactiveTriggers) }}</strong>
                </div>
                <div class="observer-summary-item">
                  <span>事件类型</span>
                  <strong>{{ formatListText(form.interactionGovernance?.eventTypes) }}</strong>
                </div>
              </div>
            </section>
          </div>
        </aside>
      </div>

      <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
    </div>
  </StudioShell>
</template>

<style scoped>
.life-workbench {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.life-command-bar {
  align-items: flex-start;
  display: flex;
  gap: 20px;
  justify-content: space-between;
  padding: 28px;
  position: sticky;
  top: 0;
  z-index: 15;
}

.life-command-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
}

.life-overline,
.side-overline {
  color: rgba(79, 70, 229, 0.8);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  margin: 0;
  text-transform: uppercase;
}

.life-command-copy h2,
.editor-section-header h3,
.observer-header h3 {
  color: var(--studio-text);
  font-size: 1.7rem;
  font-weight: 520;
  letter-spacing: -0.03em;
  margin: 0;
}

.life-command-summary,
.editor-section-header p,
.observer-header p,
.tree-desc,
.voice-pack-card-header p {
  color: var(--studio-text-soft);
  line-height: 1.7;
  margin: 0;
}

.life-command-meta,
.observer-inline-info {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.glass-chip {
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 999px;
  color: var(--studio-text-soft);
  font-size: 0.84rem;
  padding: 8px 14px;
}

.life-command-actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: flex-end;
  max-width: 420px;
}

.life-detail-layout {
  display: grid;
  gap: 24px;
  grid-template-columns: 220px minmax(0, 1fr) 360px;
  align-items: start;
}

.anchor-panel,
.observer-column {
  position: sticky;
  top: 128px;
}

.anchor-panel-body,
.observer-shell {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.anchor-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.anchor-link {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 22px;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  text-decoration: none;
  transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease;
}

.anchor-link:hover {
  background: rgba(255, 255, 255, 0.66);
  border-color: rgba(79, 70, 229, 0.26);
  transform: translateY(-2px);
}

.anchor-link-title {
  color: var(--studio-text);
  font-weight: 650;
}

.anchor-link-desc {
  color: var(--studio-text-faint);
  font-size: 0.83rem;
  line-height: 1.55;
}

.anchor-summary {
  display: grid;
  gap: 12px;
}

.anchor-summary-card,
.observer-stat,
.observer-summary-item {
  background: rgba(255, 255, 255, 0.44);
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
}

.anchor-summary-card span,
.observer-stat span,
.observer-summary-item span,
.tree-title {
  color: var(--studio-text-faint);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.anchor-summary-card strong,
.observer-stat strong,
.observer-summary-item strong {
  color: var(--studio-text);
  font-size: 0.98rem;
  font-weight: 620;
}

.life-editor-column {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.editor-section {
  padding: 26px;
  scroll-margin-top: 128px;
}

.editor-section-header {
  align-items: flex-start;
  display: flex;
  gap: 18px;
  justify-content: space-between;
  margin-bottom: 22px;
}

.trigger-panel,
.voice-pack-section {
  background: rgba(255, 255, 255, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.68);
  border-radius: 26px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 20px;
  padding: 20px;
}

.trigger-panel h4,
.voice-pack-heading h4,
.voice-pack-card h4 {
  color: var(--studio-text);
  font-size: 1rem;
  font-weight: 620;
  margin: 0;
}

.voice-pack-heading {
  align-items: flex-start;
  display: flex;
  gap: 16px;
  justify-content: space-between;
}

.voice-pack-heading p {
  color: var(--studio-text-soft);
  line-height: 1.7;
  margin: 8px 0 0;
}

.trigger-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}

.trigger-chip {
  background: rgba(255, 255, 255, 0.54);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 999px;
  color: var(--studio-text-soft);
  cursor: pointer;
  font-size: 0.86rem;
  padding: 10px 16px;
  transition: all 0.2s ease;
}

.trigger-chip.active {
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.16), rgba(59, 130, 246, 0.16));
  border-color: rgba(79, 70, 229, 0.3);
  color: var(--studio-accent-strong);
}

.memory-editor {
  min-height: 220px;
}

.observer-column {
  background: rgba(220, 226, 240, 0.56);
}

.observer-card {
  background: rgba(255, 255, 255, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.68);
  border-radius: 26px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
}

.observer-header {
  align-items: flex-start;
  display: flex;
  gap: 12px;
  justify-content: space-between;
}

.observer-hint {
  background: rgba(79, 70, 229, 0.14);
  border-radius: 999px;
  color: var(--studio-accent-strong);
  font-size: 0.76rem;
  font-weight: 700;
  padding: 7px 12px;
}

.observer-stat-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.observer-stat-grid.compact {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.tree-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tree-card {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
}

.tree-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.observer-summary-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.inline-message {
  margin: 0;
}

.compact-empty {
  margin: 0;
  min-height: 140px;
}

.voice-pack-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
}

.voice-pack-card {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.74);
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
}

.voice-pack-card-header,
.voice-pack-actions {
  align-items: flex-start;
  display: flex;
  gap: 12px;
  justify-content: space-between;
}

.voice-pack-meta {
  color: var(--studio-text-soft);
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  font-size: 0.84rem;
}

.voice-pack-preview,
.voice-pack-sample {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 0;
}

.voice-pack-sample {
  color: var(--studio-text-faint);
}

@media (max-width: 1380px) {
  .life-detail-layout {
    grid-template-columns: 200px minmax(0, 1fr);
  }

  .observer-column {
    grid-column: 1 / -1;
    position: static;
  }
}

@media (max-width: 1120px) {
  .life-command-bar,
  .editor-section-header,
  .voice-pack-heading,
  .voice-pack-card-header,
  .voice-pack-actions,
  .observer-header {
    flex-direction: column;
  }

  .life-detail-layout {
    grid-template-columns: 1fr;
  }

  .anchor-panel {
    position: static;
  }

  .observer-stat-grid {
    grid-template-columns: 1fr;
  }
}
</style>
