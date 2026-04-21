<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { getStudioLifeLabel } from '@/display'
import { createStudioContext, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const errorMessage = ref('')
const isLoading = ref(true)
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

function syncDraft() {
  configDraft.model = workspace.value?.configDraft.model ?? ''
  configDraft.tone = workspace.value?.configDraft.tone ?? ''
  configDraft.voice = workspace.value?.configDraft.voice ?? ''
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
  if (!workspace.value)
    return

  isSaving.value = true
  errorMessage.value = ''

  try {
    const response = await studioClient.updateLifeWorkspace(workspace.value.lifeId, {
      context: createStudioContext(workspace.value.lifeId),
      life: {
        ...workspace.value,
        configDraft: {
          model: configDraft.model,
          tone: configDraft.tone,
          voice: configDraft.voice,
        },
      },
      reason: '从能力配置页更新草稿配置',
    })
    workspace.value = response.workspace
    syncDraft()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '草稿配置保存失败。'
  }
  finally {
    isSaving.value = false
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
            <p>管理员在这里维护即将进入发布链路的生命配置。</p>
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
