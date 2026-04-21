<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel } from '@/display'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()

const errorMessage = ref('')
const isLoading = ref(true)
const isGenerating = ref(false)
const isPublishing = ref(false)
const workbench = ref<Awaited<ReturnType<typeof studioClient.getAdminWorkbench>> | null>(null)
const selectedLifeId = ref('')
const bundle = ref<Awaited<ReturnType<typeof studioClient.generateReleaseBundle>> | null>(null)

const currentLife = computed(() => workbench.value?.lives.find(item => item.lifeId === selectedLifeId.value) ?? null)

async function loadWorkbench() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    workbench.value = await studioClient.getAdminWorkbench()
    selectedLifeId.value = typeof route.query.lifeId === 'string'
      ? route.query.lifeId
      : workbench.value.pendingPublishes[0]?.lifeId ?? workbench.value.lives[0]?.lifeId ?? ''
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '发布中心加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function generateBundle() {
  if (!selectedLifeId.value)
    return

  isGenerating.value = true
  errorMessage.value = ''

  try {
    bundle.value = await studioClient.generateReleaseBundle(selectedLifeId.value, {
      context: createStudioContext(selectedLifeId.value),
      reason: '从发布中心生成生命待发布包',
    })
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '待发布包生成失败。'
  }
  finally {
    isGenerating.value = false
  }
}

async function publishBundle() {
  if (!selectedLifeId.value)
    return

  isPublishing.value = true
  errorMessage.value = ''

  try {
    await studioClient.publishLifeWorkspace({
      bundleId: bundle.value?.bundle.bundleId ?? null,
      context: createStudioContext(selectedLifeId.value),
      lifeId: selectedLifeId.value,
      reason: '从发布中心执行生命整包发布',
    })
    await loadWorkbench()
    await router.push(`/release-records/${selectedLifeId.value}`)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命整包发布失败。'
  }
  finally {
    isPublishing.value = false
  }
}

watch(selectedLifeId, () => {
  bundle.value = null
})

onMounted(() => {
  void loadWorkbench()
})
</script>

<template>
  <StudioShell
    description="先生成生命待发布包并查看差异，再执行正式发布。"
    title="发布中心"
  >
    <div class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>发布对象</h2>
            <p>选择目标生命后，先生成待发布包，再决定是否执行正式发布。</p>
          </div>
        </header>

        <div v-if="isLoading" class="empty-state">
          正在加载发布中心…
        </div>
        <div v-else class="field-grid">
          <label class="field-group field-span">
            <span>目标生命</span>
            <select v-model="selectedLifeId" class="text-input">
              <option v-for="life in workbench?.lives ?? []" :key="life.lifeId" :value="life.lifeId">
                {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
              </option>
            </select>
          </label>
        </div>

        <div v-if="currentLife" class="preview-card">
          <p class="item-title">{{ getStudioLifeLabel({ displayName: currentLife.displayName, lifeId: currentLife.lifeId }) }}</p>
          <p class="item-meta">{{ currentLife.summary }}</p>
          <p class="muted-text">当前状态：{{ currentLife.status === 'published' ? '已发布' : '草稿' }} / {{ currentLife.isAvailable ? '在线' : '下线' }}</p>
        </div>

        <div class="action-row">
          <button class="secondary-button" :disabled="isGenerating || !selectedLifeId" @click="generateBundle">
            {{ isGenerating ? '生成中…' : '生成待发布包' }}
          </button>
          <button class="primary-button" :disabled="isPublishing || !selectedLifeId" @click="publishBundle">
            {{ isPublishing ? '发布中…' : '执行发布' }}
          </button>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>待发布包差异</h2>
            <p>生成后会在这里展示差异 JSON，便于发布前确认。</p>
          </div>
        </header>
        <div v-if="!bundle" class="empty-state">
          先生成待发布包，差异内容才会出现在这里。
        </div>
        <div v-else class="preview-card">
          <p class="item-title">{{ bundle.bundle.summary }}</p>
          <pre class="code-block">{{ bundle.diffJson }}</pre>
          <div class="action-row">
            <button class="ghost-button" @click="router.push(`/release-records/${bundle.bundle.lifeId}`)">
              查看发布记录
            </button>
            <button class="ghost-button" @click="router.push(`/rollback-records/${bundle.bundle.lifeId}`)">
              查看回滚记录
            </button>
          </div>
        </div>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
  </StudioShell>
</template>
