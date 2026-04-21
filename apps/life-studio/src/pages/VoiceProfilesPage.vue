<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'

import { getStudioStatusLabel } from '@/display'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const errorMessage = ref('')
const isLoading = ref(true)
const isSubmitting = ref(false)
const profiles = ref<Awaited<ReturnType<typeof studioClient.getPlatformConfigProfiles>>>([])
const editingProfileId = ref<string | null>(null)
const form = reactive({
  configJson: '{\n  "voice": "Aurora",\n  "speakingRate": "1.0",\n  "presenceTone": "steady"\n}',
  label: '',
  summary: '',
})

async function loadProfiles() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    profiles.value = await studioClient.getPlatformConfigProfiles('voice-expression')
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '语音与表达档案加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

function resetForm() {
  editingProfileId.value = null
  form.label = ''
  form.summary = ''
  form.configJson = '{\n  "voice": "Aurora",\n  "speakingRate": "1.0",\n  "presenceTone": "steady"\n}'
}

function fillForm(profile: (typeof profiles.value)[number]) {
  editingProfileId.value = profile.profileId
  form.label = profile.label
  form.summary = profile.summary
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
        profileKind: 'voice-expression',
        summary: form.summary,
      },
      reason: editingProfileId.value ? '更新语音与表达档案草稿' : '创建语音与表达档案草稿',
    })
    await loadProfiles()
    resetForm()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '语音与表达档案保存失败。'
  }
  finally {
    isSubmitting.value = false
  }
}

async function publishProfile(profileId: string) {
  try {
    await studioClient.publishPlatformConfigProfile(profileId, '发布语音与表达档案', createStudioContext('platform-config-center'))
    await loadProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '语音与表达档案发布失败。'
  }
}

async function archiveProfile(profileId: string) {
  try {
    await studioClient.archivePlatformConfigProfile(profileId, '归档语音与表达档案', createStudioContext('platform-config-center'))
    await loadProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '语音与表达档案归档失败。'
  }
}

onMounted(() => {
  void loadProfiles()
})
</script>

<template>
  <StudioShell
    description="维护语音与表达档案，供生命在正式发布时引用。"
    title="语音与表达档案"
  >
    <div class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>{{ editingProfileId ? '编辑语音档案' : '新建语音档案' }}</h2>
            <p>这里定义语音、表达节奏与生命在场感参数。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>档案名称</span>
            <input v-model="form.label" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>摘要</span>
            <input v-model="form.summary" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>表达配置 JSON</span>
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
            <h2>已建语音档案</h2>
            <p>这些档案会出现在生命详情页的“语音与表达档案”下拉中。</p>
          </div>
        </header>
        <div v-if="isLoading" class="empty-state">正在加载语音档案…</div>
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
