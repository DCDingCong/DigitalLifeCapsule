<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { getStudioLifeLabel, getStudioStatusLabel } from '@/display'
import { buildLifeDetailPath } from '@/life-route'
import { studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const router = useRouter()
const errorMessage = ref('')
const isLoading = ref(true)
const selectedLifeId = ref('')
const sharedMemories = ref<Awaited<ReturnType<typeof studioClient.getAdminSharedMemories>>>([])
const lives = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspaces>>>([])

const selectedLife = computed(() => lives.value.find(item => item.lifeId === selectedLifeId.value) ?? null)

async function loadSharedMemories() {
  if (!selectedLifeId.value)
    return

  isLoading.value = true
  errorMessage.value = ''

  try {
    sharedMemories.value = await studioClient.getAdminSharedMemories(selectedLifeId.value)
    studioState.currentLifeId = selectedLifeId.value
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '共享记忆列表加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function bootstrap() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    lives.value = await studioClient.getAdminLifeWorkspaces()
    selectedLifeId.value = studioState.currentLifeId || lives.value[0]?.lifeId || ''
    await loadSharedMemories()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '共享记忆页面初始化失败。'
    isLoading.value = false
  }
}

onMounted(() => {
  void bootstrap()
})
</script>

<template>
  <StudioShell
    description="按生命查看共享记忆，进一步进入共享记忆详情页检查发布状态与正文内容。"
    title="共享记忆"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>生命选择</h2>
          <p>先切换到目标生命，再查看它对所有用户共享的稳定记忆。</p>
        </div>
      </header>

      <div class="field-inline">
        <select v-model="selectedLifeId" class="text-input compact" @change="void loadSharedMemories()">
          <option v-for="life in lives" :key="life.lifeId" :value="life.lifeId">
            {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
          </option>
        </select>
      </div>
    </section>

    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>共享记忆列表</h2>
          <p>
            当前生命：
            <strong v-if="selectedLife">{{ getStudioLifeLabel({ displayName: selectedLife.displayName, lifeId: selectedLife.lifeId }) }}</strong>
          </p>
        </div>
      </header>

      <div v-if="isLoading" class="empty-state">
        正在加载共享记忆…
      </div>
      <div v-else-if="sharedMemories.length === 0" class="empty-state">
        当前生命还没有已发布共享记忆。
      </div>
      <ul v-else class="compact-list">
        <li v-for="memory in sharedMemories" :key="memory.memoryId" class="list-card">
          <div>
            <p class="item-title">{{ memory.summary }}</p>
            <p class="item-meta">{{ memory.content }}</p>
            <p class="muted-text">{{ memory.memoryId }} / {{ getStudioStatusLabel(memory.status) }}</p>
          </div>
          <div class="action-row">
            <button class="ghost-button" @click="router.push(`/shared-memories/${memory.memoryId}`)">
              详情
            </button>
            <button class="secondary-button" @click="router.push(buildLifeDetailPath(memory.lifeId))">
              返回生命详情
            </button>
          </div>
        </li>
      </ul>
    </section>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>
