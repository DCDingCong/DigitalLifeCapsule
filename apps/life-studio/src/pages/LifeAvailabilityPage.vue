<script setup lang="ts">
import type { AdminLifeWorkspace } from '@digital-life-capsule/life-customer-contracts'

import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel } from '@/display'
import { buildLifeDetailPath, resolveLifeIdFromRouteParam } from '@/life-route'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))

const errorMessage = ref('')
const isLoading = ref(true)
const isSaving = ref(false)
const workspace = ref<AdminLifeWorkspace | null>(null)
const form = reactive({
  isAvailable: false,
})

async function loadWorkspace() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    workspace.value = await studioClient.getAdminLifeWorkspace(lifeId.value)
    form.isAvailable = workspace.value.isAvailable
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命上下线状态加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function saveAvailability() {
  if (!workspace.value)
    return

  isSaving.value = true
  errorMessage.value = ''

  try {
    const response = await studioClient.updateLifeWorkspace(lifeId.value, {
      context: createStudioContext(lifeId.value),
      life: {
        ...workspace.value,
        isAvailable: form.isAvailable,
      },
      reason: form.isAvailable ? '将生命切换为在线状态' : '将生命切换为下线状态',
    })
    workspace.value = response.workspace
    form.isAvailable = response.workspace.isAvailable
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命上下线状态保存失败。'
  }
  finally {
    isSaving.value = false
  }
}

onMounted(() => {
  void loadWorkspace()
})
</script>

<template>
  <StudioShell
    :description="workspace ? '在这里独立管理生命是否对外可用，并把切换动作纳入审计。' : '正在加载生命上下线工作台…'"
    :title="workspace ? `${getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId })} / 上下线工作台` : '生命上下线工作台'"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载生命上下线状态…
    </section>

    <section v-else-if="workspace" class="panel-card">
      <header class="section-heading">
        <div>
          <h2>当前状态</h2>
          <p>生命的上下线状态会直接影响前台目录是否展示、是否可进入会话。</p>
        </div>
      </header>

      <div class="metric-grid">
        <article class="metric-card">
          <p class="metric-label">当前生命</p>
          <p class="item-title">{{ getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId }) }}</p>
        </article>
        <article class="metric-card">
          <p class="metric-label">当前可用状态</p>
          <p class="metric-value">{{ form.isAvailable ? '在线' : '下线' }}</p>
        </article>
      </div>

      <div class="action-row">
        <button class="secondary-button" @click="form.isAvailable = !form.isAvailable">
          {{ form.isAvailable ? '切换为下线' : '切换为在线' }}
        </button>
        <button class="primary-button" :disabled="isSaving" @click="saveAvailability">
          {{ isSaving ? '保存中…' : '保存状态' }}
        </button>
        <button class="ghost-button" @click="router.push(buildLifeDetailPath(workspace.lifeId))">
          返回生命详情
        </button>
      </div>
    </section>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>
