<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { getStudioLifeLabel } from '@/display'
import { createStudioContext, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const errorMessage = ref('')
const isLoading = ref(true)
const isPublishing = ref(false)
const isSaving = ref(false)
const selectedLifeId = ref('')
const publishedConfig = ref<Awaited<ReturnType<typeof studioClient.getPublishedConfig>> | null>(null)
const workbench = ref<Awaited<ReturnType<typeof studioClient.getAdminWorkbench>> | null>(null)
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const configDraft = reactive({
  model: '',
  tone: '',
  voice: '',
})

const availableLives = computed(() => workbench.value?.lives ?? [])
const canPublish = computed(() =>
  Boolean(
    workspace.value
    && configDraft.model.trim()
    && configDraft.tone.trim()
    && configDraft.voice.trim(),
  ),
)

function syncDraft() {
  configDraft.model = workspace.value?.configDraft.model ?? ''
  configDraft.tone = workspace.value?.configDraft.tone ?? ''
  configDraft.voice = workspace.value?.configDraft.voice ?? ''
}

function buildWorkspaceDraft() {
  if (!workspace.value)
    return null

  return {
    ...workspace.value,
    configDraft: {
      gatewayRouteProfileId: workspace.value.configDraft.gatewayRouteProfileId ?? null,
      governanceProfileId: workspace.value.configDraft.governanceProfileId ?? null,
      model: configDraft.model.trim(),
      tone: configDraft.tone.trim(),
      voice: configDraft.voice.trim(),
      voiceExpressionProfileId: workspace.value.configDraft.voiceExpressionProfileId ?? null,
    },
  }
}

function buildPublishedConfig(input: NonNullable<typeof workspace.value>) {
  const timestamp = new Date().toISOString()
  const currentConfigId = publishedConfig.value?.configId
    ?? `cfg-${input.lifeId.replace(/^life-/, '')}`

  return {
    configId: currentConfigId,
    createdAt: publishedConfig.value?.createdAt ?? timestamp,
    lifeId: input.lifeId,
    profile: {
      gatewayRouteProfileId: input.configDraft.gatewayRouteProfileId ?? '',
      governanceProfileId: input.configDraft.governanceProfileId ?? '',
      model: input.configDraft.model,
      tone: input.configDraft.tone,
      voice: input.configDraft.voice,
      voiceExpressionProfileId: input.configDraft.voiceExpressionProfileId ?? '',
    },
    publishedVersionId: publishedConfig.value?.publishedVersionId ?? null,
    scope: publishedConfig.value?.scope ?? 'admin-managed',
    status: 'published' as const,
    updatedAt: timestamp,
  }
}

async function loadCapabilityConfig() {
  if (!selectedLifeId.value) {
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''

  try {
    const [draftWorkspace, currentPublishedConfig] = await Promise.all([
      studioClient.getAdminLifeWorkspace(selectedLifeId.value),
      studioClient.getPublishedConfig(selectedLifeId.value),
    ])
    workspace.value = draftWorkspace
    publishedConfig.value = currentPublishedConfig
    studioState.currentLifeId = selectedLifeId.value
    syncDraft()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '能力配置加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function saveDraftConfig() {
  const nextWorkspace = buildWorkspaceDraft()
  if (!nextWorkspace)
    return null

  isSaving.value = true
  errorMessage.value = ''

  try {
    const response = await studioClient.updateLifeWorkspace(nextWorkspace.lifeId, {
      context: createStudioContext(nextWorkspace.lifeId),
      life: nextWorkspace,
      reason: '从能力配置页更新草稿配置',
    })
    workspace.value = response.workspace
    syncDraft()
    return response.workspace
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '草稿配置保存失败。'
    return null
  }
  finally {
    isSaving.value = false
  }
}

async function publishDraftConfig() {
  const savedWorkspace = await saveDraftConfig()
  if (!savedWorkspace)
    return

  isPublishing.value = true
  errorMessage.value = ''

  try {
    await studioClient.publishConfig({
      config: buildPublishedConfig(savedWorkspace),
      context: createStudioContext(savedWorkspace.lifeId),
      reason: '从能力配置页正式发布生命能力配置',
    })
    publishedConfig.value = await studioClient.getPublishedConfig(savedWorkspace.lifeId)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '正式发布能力配置失败。'
  }
  finally {
    isPublishing.value = false
  }
}

async function bootstrap() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const result = await studioClient.getAdminWorkbench()
    workbench.value = result
    selectedLifeId.value = studioState.currentLifeId || result.lives[0]?.lifeId || ''
    await loadCapabilityConfig()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '能力配置页面初始化失败。'
    isLoading.value = false
  }
}

onMounted(() => {
  void bootstrap()
})
</script>

<template>
  <StudioShell
    description="把模型、语气、语音草稿从生命详情里拆出来，形成独立配置页。"
    title="能力配置"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>生命选择</h2>
          <p>切换生命后，草稿配置和当前生效配置会一起刷新。</p>
        </div>
      </header>
      <div class="field-inline">
        <select v-model="selectedLifeId" class="text-input compact" @change="void loadCapabilityConfig()">
          <option v-for="life in availableLives" :key="life.lifeId" :value="life.lifeId">
            {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
          </option>
        </select>
      </div>
    </section>

    <div class="two-column-grid">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>草稿配置</h2>
            <p>管理员在这里维护即将进入发布链路的生命配置。本页只调整模型、语气和语音，平台档案引用沿用生命详情页。</p>
          </div>
        </header>

        <div v-if="isLoading" class="empty-state">
          正在加载草稿配置…
        </div>
        <div v-else class="field-grid">
          <label class="field-group">
            <span>模型</span>
            <input v-model="configDraft.model" class="text-input">
          </label>
          <label class="field-group">
            <span>语音</span>
            <input v-model="configDraft.voice" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>语气</span>
            <textarea v-model="configDraft.tone" class="text-input" rows="4" />
          </label>
          <div class="action-row field-span">
            <button class="primary-button" :disabled="isSaving" @click="void saveDraftConfig()">
              {{ isSaving ? '保存中…' : '保存草稿配置' }}
            </button>
            <button class="secondary-button" :disabled="isPublishing || !canPublish" @click="void publishDraftConfig()">
              {{ isPublishing ? '发布中…' : '正式发布当前配置' }}
            </button>
          </div>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>当前生效配置</h2>
            <p>这里显示当前线上生效的能力配置，用来和草稿做对照。</p>
          </div>
        </header>

        <div v-if="isLoading" class="empty-state">
          正在加载生效配置…
        </div>
        <div v-else-if="!publishedConfig" class="empty-state">
          当前生命还没有已发布配置。
        </div>
        <div v-else class="preview-card">
          <p class="item-title">
            {{ getStudioLifeLabel({ displayName: workspace?.displayName, lifeId: publishedConfig.lifeId }) }}
          </p>
          <p class="item-meta">
            当前模型：{{ publishedConfig.profile.model || '未设置' }}
          </p>
          <p class="item-meta">
            当前语音：{{ publishedConfig.profile.voice || '未设置' }}
          </p>
          <p class="item-meta">
            当前语气：{{ publishedConfig.profile.tone || '未设置' }}
          </p>
          <p class="item-meta">
            当前路由档案：{{ publishedConfig.profile.gatewayRouteProfileId || '未设置' }}
          </p>
          <p class="item-meta">
            当前语音表达档案：{{ publishedConfig.profile.voiceExpressionProfileId || '未设置' }}
          </p>
          <p class="item-meta">
            当前治理模板：{{ publishedConfig.profile.governanceProfileId || '未设置' }}
          </p>
          <p class="muted-text">
            最近发布时间：{{ new Date(publishedConfig.updatedAt).toLocaleString('zh-CN') }}
          </p>
        </div>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>
