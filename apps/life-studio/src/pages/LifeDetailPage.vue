<script setup lang="ts">
import type { AdminLifeWorkspace } from '@digital-life-capsule/life-customer-contracts'
import type { PlatformConfigProfile } from '@digital-life-capsule/life-customer-domain'

import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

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
    personaState: {
      mode: 'observing',
      reason: '当前还没有足够的近期互动信号，先保持观察态。',
      stability: 'steady',
      updatedAt: '',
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
    sharedMemoryContent: '',
    sharedMemorySummary: '',
    selfModel: {
      existenceStatement: '',
      nonNegotiables: [],
      preferredTopics: [],
      roleToUser: '',
    },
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

function normalizeMultilineText(value: string) {
  return [...new Set(value.split('\n').map(item => item.trim()).filter(Boolean))]
}

function formatGovernanceTime(value: string | undefined) {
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

  return values.map((value) => {
    return proactiveTriggerOptions.find(option => option.value === value)?.label ?? value
  }).join('、')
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
      reason: '更新生命资料、共享记忆和生命级配置',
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
      reason: '从生命详情页生成待发布包',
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
    :description="workspace ? '在这里统一维护生命资料、共享记忆、生命级配置，并引用已发布的平台配置档案。' : '正在加载生命详情…'"
    :title="workspace ? getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId }) : '生命详情'"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载生命详情…
    </section>

    <div v-else class="detail-grid">
      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>生命资料</h2>
            <p class="lead">先让生命对象成立，再把共享记忆和配置纳入发布整包。</p>
          </div>
          <div class="pill-row">
            <span :class="['status-badge', form.status]">
              {{ getStudioStatusLabel(form.status) }}
            </span>
            <span class="muted-text">{{ form.isAvailable ? '当前在线' : '当前下线' }}</span>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>生命内部 ID</span>
            <input v-model="form.lifeId" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>展示名称</span>
            <input v-model="form.displayName" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>一句话简介</span>
            <input v-model="form.summary" class="text-input">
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

      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>结构化身份与人格</h2>
            <p class="lead">这里承接生命的结构化 identity、persona 和 selfModel，补齐后台此前缺失的主配置面。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>自称</span>
            <input v-model="form.identity.selfName" class="text-input">
          </label>
          <label class="field-group">
            <span>对用户称呼</span>
            <input v-model="form.identity.userName" class="text-input">
          </label>
          <label class="field-group">
            <span>代词</span>
            <input v-model="form.identity.pronouns" class="text-input" placeholder="例如 她/她">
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

          <label class="field-group field-span">
            <span>与用户的角色关系</span>
            <input v-model="form.selfModel.roleToUser" class="text-input">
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
        </div>
      </section>

      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>运行时状态与治理摘要</h2>
            <p class="lead">这部分来自运行期链路，只读展示当前人格状态、交互治理摘要和人性诠释摘要，不直接在后台改写。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>当前人格状态</span>
            <input :value="getStudioPersonaStateLabel(form.personaState)" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>状态更新时间</span>
            <input :value="formatGovernanceTime(form.personaState.updatedAt)" class="text-input" disabled>
          </label>
          <label class="field-group field-span">
            <span>当前人格状态说明</span>
            <textarea :value="form.personaState.reason || '暂无运行时状态说明'" class="text-input" disabled rows="4" />
          </label>

          <label class="field-group">
            <span>治理风险等级</span>
            <input :value="getStudioGovernanceRiskLabel(form.interactionGovernance?.riskLevel)" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>缓冲窗口</span>
            <input :value="getStudioGovernanceBufferLabel(form.interactionGovernance?.bufferMode)" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>关系推进上限</span>
            <input :value="getStudioGovernanceIntimacyCapLabel(form.interactionGovernance?.intimacyCap)" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>拒绝模式</span>
            <input :value="getStudioGovernanceRefusalModeLabel(form.interactionGovernance?.refusalMode)" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>治理惯性时长</span>
            <input :value="form.interactionGovernance ? `${form.interactionGovernance.inertiaHours} 小时` : '暂无'" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>不可逆痕迹权重</span>
            <input :value="form.interactionGovernance ? form.interactionGovernance.irreversibleTraceWeight.toFixed(2) : '暂无'" class="text-input" disabled>
          </label>
          <label class="field-group field-span">
            <span>交互治理摘要</span>
            <textarea :value="form.interactionGovernance?.summary || '当前还没有形成稳定的交互治理摘要。'" class="text-input" disabled rows="4" />
          </label>
          <label class="field-group field-span">
            <span>当前放行触发器</span>
            <textarea :value="formatTriggerText(form.interactionGovernance?.allowedProactiveTriggers)" class="text-input" disabled rows="3" />
          </label>
          <label class="field-group field-span">
            <span>当前抑制触发器</span>
            <textarea :value="formatTriggerText(form.interactionGovernance?.suppressedProactiveTriggers)" class="text-input" disabled rows="3" />
          </label>
          <label class="field-group field-span">
            <span>治理事件类型</span>
            <textarea :value="formatListText(form.interactionGovernance?.eventTypes)" class="text-input" disabled rows="3" />
          </label>
          <label class="field-group field-span">
            <span>治理摘要更新时间</span>
            <input :value="formatGovernanceTime(form.interactionGovernance?.updatedAt)" class="text-input" disabled>
          </label>

          <label class="field-group">
            <span>诠释不确定性</span>
            <input :value="getStudioInterpretationUncertaintyLabel(form.interpretationSummary?.uncertaintyLevel)" class="text-input" disabled>
          </label>
          <label class="field-group field-span">
            <span>人性诠释摘要</span>
            <textarea :value="form.interpretationSummary?.summary || '当前还没有形成稳定的人性诠释摘要。'" class="text-input" disabled rows="4" />
          </label>
          <label class="field-group field-span">
            <span>当前主假设</span>
            <textarea :value="formatListText(form.interpretationSummary?.topHypothesisKinds)" class="text-input" disabled rows="3" />
          </label>
          <label class="field-group field-span">
            <span>行动偏向</span>
            <textarea :value="formatListText(form.interpretationSummary?.actionBiases)" class="text-input" disabled rows="3" />
          </label>
          <label class="field-group field-span">
            <span>情绪含义</span>
            <textarea :value="formatListText(form.interpretationSummary?.emotionalImplications)" class="text-input" disabled rows="3" />
          </label>
          <label class="field-group field-span">
            <span>诠释摘要更新时间</span>
            <input :value="formatGovernanceTime(form.interpretationSummary?.updatedAt)" class="text-input" disabled>
          </label>
        </div>
      </section>

      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>人格治理</h2>
            <p class="lead">这里承接生命级 personaGovernance，后台可调治理开关与冷却时长，并持续观察自动纠偏和待确认建议。</p>
          </div>
        </header>

        <div class="field-grid">
          <div class="field-group">
            <span>自动纠偏开关</span>
            <label class="check-row">
              <input v-model="form.personaGovernance.autoCorrectionEnabled" type="checkbox">
              <span>允许对持续人格漂移执行最小自动纠偏</span>
            </label>
            <p class="field-hint">
              关闭后，治理层仍可生成待确认建议，但不会自动落补丁。
            </p>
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
            <input :value="formatGovernanceTime(form.personaGovernance.lastAutoCorrectionAt)" class="text-input" disabled>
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
            <input :value="formatGovernanceTime(form.personaGovernance.pendingCorrectionSuggestedAt)" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>待确认指纹</span>
            <input :value="form.personaGovernance.pendingCorrectionFingerprint || '暂无'" class="text-input" disabled>
          </label>
        </div>
      </section>

      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>当前语音包</h2>
            <p class="lead">这里先承接生命级 activeVoicePackId 和语音包列表。切换当前语音包时，会把语音模型、Provider、rate 和 voice 同步回下方 speechSettings，便于继续微调。</p>
          </div>
          <div class="pill-row">
            <span class="status-badge published">
              {{ activeVoicePack ? '已接入语音包' : '等待语音包' }}
            </span>
            <span class="muted-text">{{ form.voicePacks.length }} 个可用语音包</span>
            <button class="ghost-button" type="button" @click="router.push(`/lives/${lifeId}/voice-assets`)">
              查看语音资产
            </button>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>当前激活语音包</span>
            <input :value="activeVoicePack?.name || '暂无'" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>当前来源</span>
            <input :value="getStudioVoicePackSourceLabel(activeVoicePack?.sourceType)" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>当前 Voice</span>
            <input :value="activeVoicePack?.voiceId || '暂无'" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>当前语速倍率</span>
            <input :value="activeVoicePack ? activeVoicePack.rate.toFixed(2) : '暂无'" class="text-input" disabled>
          </label>
          <label class="field-group">
            <span>语音资产包数</span>
            <input :value="form.voiceAssetPackages.length ? `${form.voiceAssetPackages.length} 个` : '暂无'" class="text-input" disabled>
          </label>
          <label class="field-group field-span">
            <span>当前预览文案</span>
            <textarea :value="activeVoicePack?.previewText || '暂无预览文案'" class="text-input" disabled rows="3" />
          </label>
          <label class="field-group field-span">
            <span>当前语音包说明</span>
            <textarea :value="activeVoicePack?.description || '暂无语音包说明'" class="text-input" disabled rows="3" />
          </label>
        </div>

        <div v-if="form.voicePacks.length > 0" class="voice-pack-grid">
          <article v-for="voicePack in form.voicePacks" :key="voicePack.voicePackId" class="voice-pack-card">
            <div class="voice-pack-card-header">
              <div>
                <h3>{{ voicePack.name }}</h3>
                <p>{{ voicePack.description }}</p>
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
                @click="setActiveVoicePack(voicePack.voicePackId)"
              >
                {{ form.activeVoicePackId === voicePack.voicePackId ? '当前语音包' : '设为当前语音包' }}
              </button>
              <span class="muted-text">更新于 {{ formatGovernanceTime(voicePack.updatedAt) }}</span>
            </div>
          </article>
        </div>
        <p v-else class="field-hint">
          当前生命还没有可用语音包。后台会在首次保存或读取旧工作区时自动补默认内置语音包。
        </p>
      </section>

      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>主动触达与语音输出</h2>
            <p class="lead">这里承接生命级 proactiveSettings 和 speechSettings，让主动消息与语音输出从后台正式可配。</p>
          </div>
        </header>

        <div class="field-grid">
          <div class="field-group">
            <span>主动触达总开关</span>
            <label class="check-row">
              <input v-model="form.proactiveSettings.enabled" type="checkbox">
              <span>允许生命主动发起关系维护与后续跟进</span>
            </label>
            <p class="field-hint">
              关闭后，生命不会发起生命级主动任务，但不影响人工干预和关系审计。
            </p>
          </div>
          <div class="field-group">
            <span>语音输出总开关</span>
            <label class="check-row">
              <input v-model="form.speechSettings.enabled" type="checkbox">
              <span>允许生命生成语音回复</span>
            </label>
            <label class="check-row">
              <input v-model="form.speechSettings.autoPlayAssistant" :disabled="!form.speechSettings.enabled" type="checkbox">
              <span>助手消息自动播放</span>
            </label>
          </div>
          <div class="field-group field-span">
            <span>主动触达触发器</span>
            <div class="checkbox-grid">
              <label v-for="option in proactiveTriggerOptions" :key="option.value" class="checkbox-card">
                <input v-model="form.proactiveSettings.allowedTriggers" :disabled="!form.proactiveSettings.enabled" :value="option.value" type="checkbox">
                <div>
                  <strong>{{ option.label }}</strong>
                  <p>{{ option.description }}</p>
                </div>
              </label>
            </div>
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
            <span>语速倍率</span>
            <input v-model.number="form.speechSettings.rate" class="text-input" :disabled="!form.speechSettings.enabled" max="2" min="0.25" step="0.05" type="number">
          </label>
        </div>
      </section>

      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>共享记忆与生命级配置</h2>
            <p class="lead">生命只能引用已发布的平台档案，避免把密钥和敏感配置散落在生命草稿中。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>共享记忆摘要</span>
            <input v-model="form.sharedMemorySummary" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>共享记忆正文</span>
            <textarea v-model="form.sharedMemoryContent" class="text-input" rows="5" />
          </label>
          <label class="field-group">
            <span>模型名称</span>
            <input v-model="form.configDraft.model" class="text-input">
          </label>
          <label class="field-group">
            <span>语气</span>
            <input v-model="form.configDraft.tone" class="text-input">
          </label>
          <label class="field-group">
            <span>语音</span>
            <input v-model="form.configDraft.voice" class="text-input">
          </label>
          <label class="field-group">
            <span>网关与模型路由</span>
            <select v-model="form.configDraft.gatewayRouteProfileId" class="text-input">
              <option :value="null">未选择</option>
              <option v-for="profile in gatewayProfiles" :key="profile.profileId" :value="profile.profileId">
                {{ profile.label }}
              </option>
            </select>
          </label>
          <label class="field-group">
            <span>语音与表达档案</span>
            <select v-model="form.configDraft.voiceExpressionProfileId" class="text-input">
              <option :value="null">未选择</option>
              <option v-for="profile in voiceProfiles" :key="profile.profileId" :value="profile.profileId">
                {{ profile.label }}
              </option>
            </select>
          </label>
          <label class="field-group">
            <span>治理与主动策略模板</span>
            <select v-model="form.configDraft.governanceProfileId" class="text-input">
              <option :value="null">未选择</option>
              <option v-for="profile in governanceProfiles" :key="profile.profileId" :value="profile.profileId">
                {{ profile.label }}
              </option>
            </select>
          </label>
        </div>

        <div class="action-row">
          <button class="primary-button" :disabled="isSaving" @click="saveWorkspace">
            {{ isSaving ? '保存中…' : '保存草稿' }}
          </button>
          <button class="secondary-button" @click="router.push(`/preview/${form.lifeId}`)">
            进入真实预览
          </button>
          <button class="secondary-button" @click="router.push(`/lives/${form.lifeId}/availability`)">
            上下线工作台
          </button>
          <button class="ghost-button" :disabled="isGenerating" @click="generateBundle">
            {{ isGenerating ? '生成中…' : '生成待发布包' }}
          </button>
        </div>
      </section>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </div>
  </StudioShell>
</template>

<style scoped>
.check-row {
  align-items: center;
  display: flex;
  gap: 0.75rem;
  margin-top: 0.75rem;
}

.check-row input {
  margin: 0;
}

.field-hint {
  color: var(--ios-text-secondary);
  font-size: 0.9rem;
  line-height: 1.5;
  margin-top: 0.75rem;
}

.checkbox-grid {
  display: grid;
  gap: 0.9rem;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  margin-top: 0.75rem;
}

.checkbox-card {
  align-items: flex-start;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 1rem;
  display: flex;
  gap: 0.8rem;
  min-height: 100%;
  padding: 0.9rem 1rem;
}

.checkbox-card input {
  margin-top: 0.2rem;
}

.checkbox-card strong {
  display: block;
  font-size: 0.95rem;
  font-weight: 600;
}

.checkbox-card p {
  color: var(--ios-text-secondary);
  font-size: 0.88rem;
  line-height: 1.45;
  margin: 0.3rem 0 0;
}

.voice-pack-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  margin-top: 1.5rem;
}

.voice-pack-card {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1rem 1.1rem;
}

.voice-pack-card-header {
  align-items: flex-start;
  display: flex;
  gap: 1rem;
  justify-content: space-between;
}

.voice-pack-card-header h3 {
  font-size: 1rem;
  font-weight: 600;
  margin: 0;
}

.voice-pack-card-header p {
  color: var(--ios-text-secondary);
  font-size: 0.9rem;
  line-height: 1.5;
  margin: 0.35rem 0 0;
}

.voice-pack-meta {
  color: var(--ios-text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 0.9rem;
  font-size: 0.86rem;
}

.voice-pack-preview,
.voice-pack-sample {
  color: var(--ios-text-main);
  font-size: 0.9rem;
  line-height: 1.55;
  margin: 0;
}

.voice-pack-sample {
  color: var(--ios-text-secondary);
}

.voice-pack-actions {
  align-items: center;
  display: flex;
  gap: 0.9rem;
  justify-content: space-between;
}
</style>
