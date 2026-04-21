<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'

import { getStudioStatusLabel } from '@/display'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const errorMessage = ref('')
const isLoading = ref(true)
const isSubmitting = ref(false)
const providerProfiles = ref<Awaited<ReturnType<typeof studioClient.getProviderSecretProfiles>>>([])
const profiles = ref<Awaited<ReturnType<typeof studioClient.getPlatformConfigProfiles>>>([])
const editingProfileId = ref<string | null>(null)
const form = reactive({
  configJson: '{\n  "defaultModel": "gpt-5.4",\n  "transport": "gateway"\n}',
  label: '',
  providerProfileId: '',
  summary: '',
})

async function loadProfiles() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [providers, allProfiles] = await Promise.all([
      studioClient.getProviderSecretProfiles('gateway-provider'),
      studioClient.getPlatformConfigProfiles('gateway-route'),
    ])
    providerProfiles.value = providers
    profiles.value = allProfiles
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '网关与模型路由加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

function resetForm() {
  editingProfileId.value = null
  form.label = ''
  form.summary = ''
  form.providerProfileId = ''
  form.configJson = '{\n  "defaultModel": "gpt-5.4",\n  "transport": "gateway"\n}'
}

function fillForm(profile: (typeof profiles.value)[number]) {
  editingProfileId.value = profile.profileId
  form.label = profile.label
  form.summary = profile.summary
  form.providerProfileId = profile.providerProfileId ?? ''
  form.configJson = JSON.stringify(profile.config, null, 2)
}

async function submitProfile() {
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    const config = JSON.parse(form.configJson) as Record<string, string>
    await studioClient.upsertPlatformConfigProfile({
      context: createStudioContext('platform-config-center'),
      profile: {
        config,
        label: form.label,
        profileId: editingProfileId.value,
        profileKind: 'gateway-route',
        providerProfileId: form.providerProfileId || null,
        summary: form.summary,
      },
      reason: editingProfileId.value ? '更新网关与模型路由草稿' : '创建网关与模型路由草稿',
    })
    await loadProfiles()
    resetForm()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '网关与模型路由保存失败。'
  }
  finally {
    isSubmitting.value = false
  }
}

async function publishProfile(profileId: string) {
  try {
    await studioClient.publishPlatformConfigProfile(profileId, '发布网关与模型路由档案', createStudioContext('platform-config-center'))
    await loadProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '网关与模型路由发布失败。'
  }
}

async function archiveProfile(profileId: string) {
  try {
    await studioClient.archivePlatformConfigProfile(profileId, '归档网关与模型路由档案', createStudioContext('platform-config-center'))
    await loadProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '网关与模型路由归档失败。'
  }
}

onMounted(() => {
  void loadProfiles()
})
</script>

<template>
  <StudioShell
    description="维护生命可引用的网关与模型路由档案，生命草稿中只保存已发布档案 ID。"
    title="网关与模型路由"
  >
    <div class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>{{ editingProfileId ? '编辑路由档案' : '新建路由档案' }}</h2>
            <p>这里定义默认模型、传输方式和 Provider 绑定关系。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>档案名称</span>
            <input v-model="form.label" class="text-input">
          </label>
          <label class="field-group">
            <span>绑定 Provider</span>
            <select v-model="form.providerProfileId" class="text-input">
              <option value="">未绑定</option>
              <option v-for="provider in providerProfiles" :key="provider.profileId" :value="provider.profileId">
                {{ provider.label }}
              </option>
            </select>
          </label>
          <label class="field-group field-span">
            <span>摘要</span>
            <input v-model="form.summary" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>路由配置 JSON</span>
            <textarea v-model="form.configJson" class="text-input" rows="8" />
          </label>
        </div>

        <div class="action-row">
          <button class="primary-button" :disabled="isSubmitting" @click="submitProfile">
            {{ isSubmitting ? '保存中…' : editingProfileId ? '更新草稿' : '创建草稿' }}
          </button>
          <button class="ghost-button" @click="resetForm">重置表单</button>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>已建路由档案</h2>
            <p>发布后，生命详情页就可以引用这些路由档案。</p>
          </div>
        </header>
        <div v-if="isLoading" class="empty-state">正在加载路由档案…</div>
        <ul v-else class="compact-list">
          <li v-for="profile in profiles" :key="profile.profileId" class="list-card list-card-stacked">
            <div>
              <p class="item-title">{{ profile.label }}</p>
              <p class="item-meta">{{ profile.summary }}</p>
              <p class="muted-text">状态：{{ getStudioStatusLabel(profile.status) }}</p>
            </div>
            <pre class="code-block">{{ JSON.stringify(profile.config, null, 2) }}</pre>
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
