<script setup lang="ts">
import type {
  AdminCreateLifeWorkspaceRequest,
  AdminLifeConfigDraft,
  AdminLifeIdentity,
  AdminLifePersona,
  AdminLifePersonaGovernance,
  AdminLifeProactiveSettings,
  AdminLifeSelfModel,
  AdminLifeSpeechSettings,
} from '@digital-life-capsule/life-customer-contracts'
import type { PlatformConfigProfile } from '@digital-life-capsule/life-customer-domain'

import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import {
  boundaryStrengthOptions,
  emotionalBaselineOptions,
  proactiveTriggerOptions,
  proactivityOptions,
  responseRhythmOptions,
  speechFormatOptions,
  speechProviderOptions,
} from '@/life-form-options'
import { buildLifeDetailPath } from '@/life-route'
import { createStudioContext, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

interface CreateLifeForm {
  configDraft: AdminLifeConfigDraft
  displayName: string
  identity: AdminLifeIdentity
  identitySummary: string
  lifeId: string
  persona: AdminLifePersona
  personaGovernance: AdminLifePersonaGovernance
  proactiveSettings: AdminLifeProactiveSettings
  selfModel: AdminLifeSelfModel
  speechSettings: AdminLifeSpeechSettings
  styleSummary: string
  summary: string
}

const router = useRouter()
const errorMessage = ref('')
const isSubmitting = ref(false)
const isLoadingProfiles = ref(true)
const gatewayProfiles = ref<PlatformConfigProfile[]>([])
const voiceProfiles = ref<PlatformConfigProfile[]>([])
const governanceProfiles = ref<PlatformConfigProfile[]>([])
const form = reactive<CreateLifeForm>({
  configDraft: {
    gatewayRouteProfileId: null,
    governanceProfileId: null,
    model: 'gpt-5.4',
    tone: '稳定、克制、可持续陪伴',
    voice: 'Aurora',
    voiceExpressionProfileId: null,
  },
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
  lifeId: '',
  persona: {
    boundaryStrength: 'balanced',
    communicationStyle: '回答自然、直接，不端着，也不说教。',
    coreTraits: ['稳定', '真诚', '愿意陪伴'],
    emotionalBaseline: 'warm',
    expressionGuidelines: '优先使用自然口语，避免模板化安慰和夸张人设腔。',
    proactivity: 'balanced',
    responseRhythm: 'balanced',
    valueAnchors: ['保持真诚', '尊重用户边界', '优先保持连续性'],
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
  selfModel: {
    existenceStatement: '',
    nonNegotiables: ['不伪装成真人', '不编造未确认的长期事实'],
    preferredTopics: ['近况', '感受', '正在处理的事情'],
    roleToUser: '陪伴中的数字生命',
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
  styleSummary: '',
  summary: '',
})

function normalizeMultilineText(value: string) {
  return [...new Set(value.split('\n').map(item => item.trim()).filter(Boolean))]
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

async function loadProfiles() {
  isLoadingProfiles.value = true

  try {
    const [gateway, voice, governance] = await Promise.all([
      studioClient.getPlatformConfigProfiles('gateway-route'),
      studioClient.getPlatformConfigProfiles('voice-expression'),
      studioClient.getPlatformConfigProfiles('governance-template'),
    ])
    gatewayProfiles.value = gateway
    voiceProfiles.value = voice
    governanceProfiles.value = governance
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '加载平台档案失败。'
  }
  finally {
    isLoadingProfiles.value = false
  }
}

async function createLife() {
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    const nextIdentity: AdminLifeIdentity = {
      ...form.identity,
      selfName: form.identity.selfName.trim() || form.displayName.trim(),
      userName: form.identity.userName.trim() || '你',
    }
    const request: AdminCreateLifeWorkspaceRequest = {
      context: createStudioContext(form.lifeId),
      life: {
        configDraft: form.configDraft,
        displayName: form.displayName,
        identity: nextIdentity,
        identitySummary: form.identitySummary,
        lifeId: form.lifeId,
        persona: form.persona,
        personaGovernance: form.personaGovernance,
        proactiveSettings: form.proactiveSettings,
        selfModel: form.selfModel,
        speechSettings: form.speechSettings,
        styleSummary: form.styleSummary,
        summary: form.summary,
      },
      reason: '创建新的虚拟生命草稿',
    }
    const response = await studioClient.createLifeWorkspace(request)
    studioState.currentLifeId = response.workspace.lifeId
    await router.push(buildLifeDetailPath(response.workspace.lifeId))
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建生命失败。'
  }
  finally {
    isSubmitting.value = false
  }
}

onMounted(() => {
  void loadProfiles()
})
</script>

<template>
  <StudioShell
    description="把旧版创建流程里需要一次确认的核心配置尽量前置到这里，创建后仍可继续进入生命详情页补共享记忆、预览和发布。"
    title="创建虚拟生命"
  >
    <section v-if="isLoadingProfiles" class="panel-card empty-state">
      正在加载创建所需的平台档案…
    </section>

    <div v-else class="detail-grid">
      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>基础信息</h2>
            <p class="lead">先把生命的标识、摘要和基础设定确定下来，避免创建后再回补大量核心信息。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>生命内部 ID</span>
            <input v-model="form.lifeId" class="text-input" placeholder="例如 life-solace">
          </label>
          <label class="field-group">
            <span>展示名称</span>
            <input v-model="form.displayName" class="text-input" placeholder="例如 澄怀 Solace">
          </label>
          <label class="field-group field-span">
            <span>一句话简介</span>
            <input v-model="form.summary" class="text-input" placeholder="用于生命列表和生命主页摘要">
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
            <p class="lead">把旧版创建中的身份、行为与角色关系拆成结构化字段，创建时就带上更完整的生命本体配置。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>自称</span>
            <input v-model="form.identity.selfName" class="text-input" placeholder="例如 Solace">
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
            <h2>人格治理基线</h2>
            <p class="lead">创建时先确定是否启用自动纠偏以及冷却时长，运行期产生的计数和待确认建议会在生命详情页持续观察。</p>
          </div>
        </header>

        <div class="field-grid">
          <div class="field-group">
            <span>自动纠偏开关</span>
            <label class="check-row">
              <input v-model="form.personaGovernance.autoCorrectionEnabled" type="checkbox">
              <span>允许运行时对持续人格漂移执行最小自动纠偏</span>
            </label>
            <p class="field-hint">
              关闭后，治理层只保留提示和待确认建议，不会自动落补丁。
            </p>
          </div>
          <label class="field-group">
            <span>自动纠偏冷却时长</span>
            <input v-model.number="form.personaGovernance.autoCorrectionCooldownHours" class="text-input" min="0" step="1" type="number">
          </label>
          <div class="field-group">
            <span>创建时状态</span>
            <p class="field-hint">
              新生命初始的自动纠偏次数为 0，待确认纠偏建议为空，后续会在真实运行中逐步累积。
            </p>
          </div>
        </div>
      </section>

      <section class="panel-card">
        <header class="panel-header">
          <div>
            <h2>初始主动与语音配置</h2>
            <p class="lead">旧版创建里会一起确认行为和语音模块，这里把当前后台已支持的生命级主动与语音设置直接前置。</p>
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
              关闭后，创建出的生命默认只被动响应，不会进入主动调度。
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
            <h2>初始能力配置</h2>
            <p class="lead">把模型、语气、语音和已发布平台档案一起带入初始草稿，让创建结果更接近旧版的完整模块配置体验。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>模型名称</span>
            <input v-model="form.configDraft.model" class="text-input">
          </label>
          <label class="field-group">
            <span>语气</span>
            <input v-model="form.configDraft.tone" class="text-input">
          </label>
          <label class="field-group">
            <span>生命语音名</span>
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
          <button class="primary-button" :disabled="isSubmitting" @click="createLife">
            {{ isSubmitting ? '创建中…' : '创建生命草稿' }}
          </button>
          <button class="ghost-button" @click="router.push('/lives')">
            返回生命列表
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
</style>
