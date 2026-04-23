<script setup lang="ts">
import type {
  AdminLifeWorkspace,
  AdminProactiveInteractionTaskTrigger,
  LifeDirectoryEntry,
} from '@digital-life-capsule/life-customer-contracts'
import type { PlatformConfigProfile } from '@digital-life-capsule/life-customer-domain'

import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  getStudioLifeLabel,
  getStudioStatusLabel,
  getStudioVoicePackSourceLabel,
} from '@/display'
import {
  buildLifeAvailabilityPath,
  buildLifeDetailPath,
  buildLifeObserverPath,
  buildLifePreviewPath,
  buildLifeVoiceAssetsPath,
  resolveLifeIdFromRouteParam,
} from '@/life-route'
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
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))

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

type EditorSectionId = (typeof anchorSections)[number]['id']

const activeSectionId = ref<EditorSectionId>(anchorSections[0].id)

function normalizeMultilineText(value: string) {
  return [...new Set(value.split('\n').map(item => item.trim()).filter(Boolean))]
}

function formatDateTime(value: null | string | undefined) {
  if (!value)
    return '暂无'

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN')
}

function formatTriggerText(values: string[] | undefined, emptyText = '暂无') {
  if (!values || values.length === 0)
    return emptyText

  return values
    .map(value => proactiveTriggerOptions.find(option => option.value === value)?.label ?? value)
    .join('、')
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

const activeSection = computed(() => anchorSections.find(section => section.id === activeSectionId.value) ?? anchorSections[0])
const activeLifeLabel = computed(() => getStudioLifeLabel({ displayName: form.displayName, lifeId: form.lifeId }))
const availableLives = computed<LifeDirectoryEntry[]>(() => {
  if (studioState.lives.length > 0)
    return studioState.lives

  if (!workspace.value)
    return []

  return [{
    displayName: workspace.value.displayName,
    isAvailable: workspace.value.isAvailable,
    lifeId: workspace.value.lifeId,
    summary: workspace.value.summary,
  }]
})
const workspaceStatusText = computed(() => form.isAvailable ? '在线中' : '离线中')
const publishedAtText = computed(() => formatDateTime(form.lastPublishedAt))
const updatedAtText = computed(() => formatDateTime(form.updatedAt))
const createdAtText = computed(() => formatDateTime(form.createdAt))
const sharedMemoryStatusText = computed(() => form.sharedMemorySummary && form.sharedMemoryContent ? '可发布' : '待补齐')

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

function toggleProactiveTrigger(trigger: AdminProactiveInteractionTaskTrigger) {
  if (form.proactiveSettings.allowedTriggers.includes(trigger)) {
    form.proactiveSettings.allowedTriggers = form.proactiveSettings.allowedTriggers.filter(item => item !== trigger)
    return
  }

  form.proactiveSettings.allowedTriggers = [...form.proactiveSettings.allowedTriggers, trigger]
}

function syncForm(value: AdminLifeWorkspace) {
  Object.assign(form, createEmptyWorkspaceForm(), structuredClone(value))
}

function isEditorSectionId(value: unknown): value is EditorSectionId {
  return typeof value === 'string' && anchorSections.some(section => section.id === value)
}

function syncActiveSection(value: unknown) {
  activeSectionId.value = isEditorSectionId(value) ? value : anchorSections[0].id
}

async function loadWorkspace() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const livesPromise = studioState.lives.length > 0
      ? Promise.resolve(studioState.lives)
      : studioClient.getAdminLifeWorkspaces()

    const [currentWorkspace, gateway, voice, governance, lives] = await Promise.all([
      studioClient.getAdminLifeWorkspace(lifeId.value),
      studioClient.getPlatformConfigProfiles('gateway-route'),
      studioClient.getPlatformConfigProfiles('voice-expression'),
      studioClient.getPlatformConfigProfiles('governance-template'),
      livesPromise,
    ])

    workspace.value = currentWorkspace
    gatewayProfiles.value = gateway
    voiceProfiles.value = voice
    governanceProfiles.value = governance
    studioState.lives = lives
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

function handleLifeChange(nextLifeId: string) {
  if (!nextLifeId || nextLifeId === lifeId.value)
    return

  void router.push({
    path: buildLifeDetailPath(nextLifeId),
    query: { ...route.query, section: activeSectionId.value },
  })
}

function handleLifePickerChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLSelectElement))
    return

  handleLifeChange(target.value)
}

function goToObserverPage() {
  void router.push(buildLifeObserverPath(lifeId.value))
}

function setActiveSection(sectionId: EditorSectionId) {
  if (sectionId === activeSectionId.value && route.query.section === sectionId)
    return

  activeSectionId.value = sectionId
  void router.replace({
    query: {
      ...route.query,
      section: sectionId,
    },
  })
}

watch(() => route.query.section, (value) => {
  syncActiveSection(Array.isArray(value) ? value[0] : value)
}, { immediate: true })

watch(lifeId, () => {
  void loadWorkspace()
}, { immediate: true })
</script>

<template>
  <StudioShell
    :description="workspace ? '在这里维护生命草稿、人格配置与发布前能力档案。' : '正在加载生命详情...'"
    :title="workspace ? getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId }) : '生命详情'"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载生命详情...
    </section>

    <section v-else-if="!workspace" class="panel-card empty-state">
      未能找到该生命工作区，请返回生命列表重试。
    </section>

    <div v-else class="life-workbench">
      <header class="panel-card life-toolbar">
        <div class="life-toolbar-group life-toolbar-life">
          <label class="toolbar-field life-picker">
            <span class="toolbar-label">当前生命</span>
            <select :value="lifeId" class="text-input toolbar-select" @change="handleLifePickerChange">
              <option v-for="life in availableLives" :key="life.lifeId" :value="life.lifeId">
                {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
              </option>
            </select>
          </label>

          <div class="life-toolbar-copy">
            <strong>{{ activeLifeLabel }}</strong>
            <span>{{ form.summary || '请补充一句话简介，便于列表与发布场景统一识别。' }}</span>
          </div>
        </div>

        <div class="life-toolbar-group life-toolbar-status">
          <span :class="['status-badge', form.status]">{{ getStudioStatusLabel(form.status) }}</span>
          <span :class="['status-badge', form.isAvailable ? 'published' : 'archived']">{{ workspaceStatusText }}</span>
          <span class="glass-chip">最后更新 {{ updatedAtText }}</span>
          <span class="glass-chip">上次发布 {{ publishedAtText }}</span>
        </div>

        <div class="life-toolbar-actions">
          <button class="ghost-button" @click="goToObserverPage">
            运行与观察
          </button>
          <button class="ghost-button" @click="router.push(buildLifePreviewPath(lifeId))">
            预览
          </button>
          <button class="ghost-button" @click="router.push(buildLifeAvailabilityPath(lifeId))">
            上下线管理
          </button>
          <button class="secondary-button" :disabled="isSaving" @click="saveWorkspace">
            {{ isSaving ? '保存中...' : '保存草稿' }}
          </button>
          <button class="primary-button" :disabled="isGenerating" @click="generateBundle">
            {{ isGenerating ? '生成中...' : '生成待发布包' }}
          </button>
        </div>
      </header>

      <div class="life-detail-layout">
        <aside class="panel-card section-nav-panel">
          <div class="section-nav-shell">
            <p class="side-overline">Config Tabs</p>
            <nav class="section-tab-list">
              <button
                v-for="section in anchorSections"
                :key="section.id"
                :class="['section-tab', { active: activeSectionId === section.id }]"
                type="button"
                @click="setActiveSection(section.id)"
              >
                <span class="section-tab-label">{{ section.label }}</span>
              </button>
            </nav>

            <div class="section-nav-footer">
              <div class="section-nav-card">
                <span>创建时间</span>
                <strong>{{ createdAtText }}</strong>
              </div>
              <div class="section-nav-card">
                <span>配置草稿</span>
                <strong>{{ form.lifeConfigDraftId || '尚未生成' }}</strong>
              </div>
              <div class="section-nav-card">
                <span>共享记忆状态</span>
                <strong>{{ sharedMemoryStatusText }}</strong>
              </div>
            </div>
          </div>
        </aside>

        <section class="panel-card editor-stage">
          <header class="editor-stage-header">
            <div class="editor-stage-copy">
              <p class="side-overline">Editor</p>
              <h3>{{ activeSection.label }}</h3>
              <p>{{ activeSection.description }}</p>
            </div>

            <div class="editor-stage-meta">
              <span class="glass-chip">生命 ID {{ form.lifeId }}</span>
              <span class="glass-chip">当前语音包 {{ form.activeVoicePackId || '未选择' }}</span>
            </div>
          </header>

          <div class="editor-stage-body">
          <section v-show="activeSectionId === 'basic'" id="basic" class="editor-section">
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

          <section v-show="activeSectionId === 'persona'" id="persona" class="editor-section">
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

          <section v-show="activeSectionId === 'memory'" id="memory" class="editor-section">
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

          <section v-show="activeSectionId === 'governance'" id="governance" class="editor-section">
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

          <section v-show="activeSectionId === 'capability'" id="capability" class="editor-section">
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
                <button class="ghost-button" type="button" @click="router.push(buildLifeVoiceAssetsPath(lifeId))">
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
        </section>
      </div>

      <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
    </div>
  </StudioShell>
</template>

<style scoped>
.life-workbench {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 24px;
  min-height: 0;
  overflow: hidden;
}

.side-overline,
.toolbar-label {
  color: rgba(79, 70, 229, 0.8);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  margin: 0;
  text-transform: uppercase;
}

.life-toolbar {
  align-items: center;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: space-between;
  padding: 20px 24px;
}

.life-toolbar-group {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}

.life-toolbar-life {
  flex: 1 1 420px;
}

.toolbar-field {
  align-items: center;
  display: flex;
  gap: 12px;
  min-width: 0;
}

.life-picker {
  flex: 0 1 340px;
}

.toolbar-select {
  min-width: 220px;
}

.life-toolbar-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.life-toolbar-copy strong {
  color: var(--studio-text);
  font-size: 1.02rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.life-toolbar-copy span {
  color: var(--studio-text-soft);
  font-size: 0.9rem;
  line-height: 1.6;
}

.life-toolbar-status,
.editor-stage-meta {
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

.life-toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-left: auto;
}

.life-detail-layout {
  display: grid;
  flex: 1;
  gap: 24px;
  grid-template-columns: 220px minmax(0, 1fr);
  min-height: 0;
}

.section-nav-panel,
.editor-stage {
  min-height: 0;
  overflow: hidden;
}

.section-nav-shell {
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
}

.section-tab-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.section-tab {
  background: rgba(255, 255, 255, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 18px;
  color: var(--studio-text-muted);
  cursor: pointer;
  padding: 14px 16px;
  text-align: left;
  transition: background 180ms ease, border-color 180ms ease, color 180ms ease, transform 180ms ease;
}

.section-tab:hover {
  background: rgba(255, 255, 255, 0.66);
  color: var(--studio-text);
  transform: translateY(-1px);
}

.section-tab.active {
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.14), rgba(255, 255, 255, 0.8));
  border-color: rgba(99, 102, 241, 0.24);
  color: var(--studio-text);
  box-shadow: var(--studio-shadow), var(--studio-inset);
}

.section-tab-label {
  display: block;
  font-size: 0.95rem;
  font-weight: 620;
}

.section-nav-footer {
  display: grid;
  gap: 10px;
  margin-top: auto;
}

.section-nav-card {
  background: rgba(255, 255, 255, 0.44);
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
}

.section-nav-card span {
  color: var(--studio-text-faint);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.section-nav-card strong {
  color: var(--studio-text);
  font-size: 0.98rem;
  font-weight: 620;
}

.editor-stage {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}

.editor-stage-header {
  align-items: flex-start;
  display: flex;
  gap: 16px;
  justify-content: space-between;
}

.editor-stage-copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.editor-stage-copy h3 {
  color: var(--studio-text);
  font-size: 1.8rem;
  font-weight: 560;
  letter-spacing: -0.04em;
  margin: 0;
}

.editor-stage-copy p {
  color: var(--studio-text-soft);
  line-height: 1.7;
  margin: 0;
  max-width: 56ch;
}

.editor-stage-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding-right: 0.15rem;
}

.editor-section {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-height: 100%;
}

.editor-section-header {
  display: none;
}

.trigger-panel,
.voice-pack-section {
  background: rgba(255, 255, 255, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.68);
  border-radius: 26px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 4px;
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

.voice-pack-heading p,
.voice-pack-card-header p,
.voice-pack-preview,
.voice-pack-sample {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 0;
}

.voice-pack-sample {
  color: var(--studio-text-faint);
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
  color: var(--studio-accent-hover);
}

.check-row {
  align-items: center;
  color: var(--studio-text);
  display: flex;
  gap: 10px;
}

.check-row input {
  margin: 0;
}

.field-hint {
  color: var(--studio-text-faint);
  font-size: 0.82rem;
  line-height: 1.6;
  margin: 0;
}

.memory-editor {
  min-height: 220px;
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

@media (max-width: 1180px) {
  .life-toolbar {
    align-items: flex-start;
  }

  .life-toolbar-actions {
    margin-left: 0;
  }
}

@media (max-width: 980px) {
  .life-workbench,
  .life-detail-layout,
  .editor-stage,
  .editor-stage-body,
  .section-nav-panel {
    min-height: auto;
    overflow: visible;
  }

  .life-detail-layout {
    grid-template-columns: 1fr;
  }

  .section-tab-list {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .section-tab {
    min-width: 150px;
  }

  .section-nav-footer {
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    margin-top: 0;
  }
}

@media (max-width: 720px) {
  .life-toolbar,
  .section-nav-panel,
  .editor-stage {
    padding: 20px;
  }

  .toolbar-field,
  .editor-stage-header,
  .voice-pack-heading,
  .voice-pack-card-header,
  .voice-pack-actions {
    align-items: flex-start;
    flex-direction: column;
  }

  .life-picker,
  .toolbar-select {
    width: 100%;
  }
}
</style>
