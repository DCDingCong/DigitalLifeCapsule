<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel, getStudioStatusLabel } from '@/display'
import { buildLifeDetailPath } from '@/life-route'
import { studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const memoryId = computed(() => route.params.memoryId as string)

const errorMessage = ref('')
const isLoading = ref(true)
const memory = ref<Awaited<ReturnType<typeof studioClient.getSharedMemoryDetail>> | null>(null)
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)

async function loadDetail() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    memory.value = await studioClient.getSharedMemoryDetail(memoryId.value)
    workspace.value = await studioClient.getAdminLifeWorkspace(memory.value.lifeId)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '共享记忆详情加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadDetail()
})
</script>

<template>
  <StudioShell
    :description="memory ? '这里展示共享记忆正文、状态和所属生命，方便判断是否需要回到生命详情继续修改。' : '正在加载共享记忆详情…'"
    :title="memory ? memory.summary : '共享记忆详情'"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载共享记忆详情…
    </section>

    <div v-else-if="memory" class="detail-grid">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>共享记忆正文</h2>
            <p>这是对所有用户可见的生命级稳定记忆。</p>
          </div>
        </header>
        <div class="preview-card">
          <p class="item-title">{{ memory.summary }}</p>
          <p class="item-meta">{{ memory.content }}</p>
          <p class="muted-text">状态：{{ getStudioStatusLabel(memory.status) }}</p>
          <p class="muted-text">记忆 ID：{{ memory.memoryId }}</p>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>所属生命</h2>
            <p>若要修改共享记忆草稿，请返回生命详情页继续编辑。</p>
          </div>
        </header>
        <div class="preview-card">
          <p class="item-title">
            {{ getStudioLifeLabel({ displayName: workspace?.displayName, lifeId: memory.lifeId }) }}
          </p>
          <p class="item-meta">{{ workspace?.summary }}</p>
          <div class="action-row">
            <button class="ghost-button" @click="router.push('/shared-memories')">
              返回列表
            </button>
            <button class="primary-button" @click="router.push(buildLifeDetailPath(memory.lifeId))">
              返回生命详情
            </button>
          </div>
        </div>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>
