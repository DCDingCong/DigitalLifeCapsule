<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel, getStudioStatusLabel } from '@/display'
import { buildLifeReleaseRecordsPath, resolveLifeIdFromRouteParam } from '@/life-route'
import { studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))

const errorMessage = ref('')
const isLoading = ref(true)
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const records = ref<Awaited<ReturnType<typeof studioClient.getRollbackRecords>>>([])

async function loadRecords() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [currentWorkspace, currentRecords] = await Promise.all([
      studioClient.getAdminLifeWorkspace(lifeId.value),
      studioClient.getRollbackRecords(lifeId.value),
    ])
    workspace.value = currentWorkspace
    records.value = currentRecords
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '回滚记录加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadRecords()
})
</script>

<template>
  <StudioShell
    :description="workspace ? '这里集中查看生命整包回滚记录、结果和原因。' : '正在加载回滚记录…'"
    :title="workspace ? `${getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId })} / 回滚记录` : '回滚记录'"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>回滚记录列表</h2>
          <p>这里记录每次整包回滚的结果与原因，确保发布链路可追溯。</p>
        </div>
      </header>
      <div v-if="isLoading" class="empty-state">正在加载回滚记录…</div>
      <div v-else-if="records.length === 0" class="empty-state">当前生命还没有回滚记录。</div>
      <ul v-else class="compact-list">
        <li v-for="record in records" :key="record.rollbackId" class="list-card list-card-stacked">
          <div>
            <p class="item-title">{{ record.summary }}</p>
            <p class="item-meta">{{ record.actor }} / {{ new Date(record.createdAt).toLocaleString('zh-CN') }}</p>
            <p class="muted-text">结果：{{ getStudioStatusLabel(record.result) }}</p>
          </div>
          <pre class="code-block">{{ record.diffJson }}</pre>
          <div class="action-row">
            <button class="ghost-button" @click="router.push(buildLifeReleaseRecordsPath(record.lifeId))">
              查看发布记录
            </button>
          </div>
        </li>
      </ul>
    </section>

    <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
  </StudioShell>
</template>
