<script setup lang="ts">
import type { AdminLifeWorkspace } from '@digital-life-capsule/life-customer-contracts'
import type { PlatformConfigProfile } from '@digital-life-capsule/life-customer-domain'

import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel, getStudioStatusLabel } from '@/display'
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
const form = reactive<AdminLifeWorkspace>({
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
  identitySummary: '',
  isAvailable: false,
  lastPublishedAt: null,
  lifeConfigDraftId: null,
  lifeId: '',
  sharedMemoryContent: '',
  sharedMemorySummary: '',
  status: 'draft',
  styleSummary: '',
  summary: '',
  updatedAt: '',
})

function syncForm(value: AdminLifeWorkspace) {
  Object.assign(form, structuredClone(value))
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
