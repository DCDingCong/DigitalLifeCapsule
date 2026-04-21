<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { getStudioProviderTypeLabel, getStudioStatusLabel } from '@/display'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const errorMessage = ref('')
const isLoading = ref(true)
const isSubmitting = ref(false)
const profiles = ref<Awaited<ReturnType<typeof studioClient.getProviderSecretProfiles>>>([])
const editingProfileId = ref<string | null>(null)
const form = reactive({
  configJson: '{\n  "apiKey": ""\n}',
  label: '',
  profileType: 'model-provider' as 'gateway-provider' | 'model-provider' | 'voice-provider',
  summary: '',
})

const pageTitle = computed(() => editingProfileId.value ? '编辑 Provider 与密钥档案' : '新建 Provider 与密钥档案')

async function loadProfiles() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    profiles.value = await studioClient.getProviderSecretProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

function resetForm() {
  editingProfileId.value = null
  form.label = ''
  form.summary = ''
  form.profileType = 'model-provider'
  form.configJson = '{\n  "apiKey": ""\n}'
}

function fillForm(profile: (typeof profiles.value)[number]) {
  editingProfileId.value = profile.profileId
  form.label = profile.label
  form.summary = profile.summary
  form.profileType = profile.profileType
  form.configJson = JSON.stringify(profile.maskedConfig, null, 2)
}

async function submitProfile() {
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    JSON.parse(form.configJson)
    await studioClient.upsertProviderSecretProfile({
      context: createStudioContext('platform-config-center'),
      profile: {
        configJson: form.configJson,
        label: form.label,
        profileId: editingProfileId.value,
        profileType: form.profileType,
        summary: form.summary,
      },
      reason: editingProfileId.value ? '更新 Provider 与密钥档案草稿' : '创建 Provider 与密钥档案草稿',
    })
    await loadProfiles()
    resetForm()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案保存失败。'
  }
  finally {
    isSubmitting.value = false
  }
}

async function publishProfile(profileId: string) {
  try {
    await studioClient.publishProviderSecretProfile(profileId, '发布 Provider 与密钥档案', createStudioContext('platform-config-center'))
    await loadProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案发布失败。'
  }
}

async function archiveProfile(profileId: string) {
  try {
    await studioClient.archiveProviderSecretProfile(profileId, '归档 Provider 与密钥档案', createStudioContext('platform-config-center'))
    await loadProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案归档失败。'
  }
}

onMounted(() => {
  void loadProfiles()
})
</script>

<template>
  <StudioShell
    description="统一托管模型、语音、网关等敏感凭据，生命只能引用已发布档案，不直接持有密钥。"
    title="Provider 与密钥档案"
  >
    <div class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>{{ pageTitle }}</h2>
            <p>首版采用后台集中托管，配置以 JSON 形式录入并加密存储。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>档案名称</span>
            <input v-model="form.label" class="text-input">
          </label>
          <label class="field-group">
            <span>Provider 类型</span>
            <select v-model="form.profileType" class="text-input">
              <option value="model-provider">模型服务</option>
              <option value="voice-provider">语音服务</option>
              <option value="gateway-provider">网关服务</option>
            </select>
          </label>
          <label class="field-group field-span">
            <span>摘要</span>
            <input v-model="form.summary" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>密钥配置 JSON</span>
            <textarea v-model="form.configJson" class="text-input" rows="8" />
          </label>
        </div>

        <div class="action-row">
          <button class="primary-button" :disabled="isSubmitting" @click="submitProfile">
            {{ isSubmitting ? '保存中…' : editingProfileId ? '更新草稿' : '创建草稿' }}
          </button>
          <button class="ghost-button" @click="resetForm">
            重置表单
          </button>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>已有档案</h2>
            <p>支持编辑、发布和归档，生命只引用已发布版本。</p>
          </div>
        </header>

        <div v-if="isLoading" class="empty-state">正在加载档案…</div>
        <ul v-else class="compact-list">
          <li v-for="profile in profiles" :key="profile.profileId" class="list-card list-card-stacked">
            <div>
              <p class="item-title">{{ profile.label }}</p>
              <p class="item-meta">{{ getStudioProviderTypeLabel(profile.profileType) }} / {{ profile.summary }}</p>
              <p class="muted-text">状态：{{ getStudioStatusLabel(profile.status) }}</p>
            </div>
            <pre class="code-block">{{ JSON.stringify(profile.maskedConfig, null, 2) }}</pre>
            <div class="action-row">
              <button class="ghost-button" @click="fillForm(profile)">编辑</button>
              <button class="secondary-button" @click="publishProfile(profile.profileId)">发布</button>
              <button class="ghost-button" @click="archiveProfile(profile.profileId)">归档</button>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
  </StudioShell>
</template>
