<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel } from '@/display'
import {
  buildLifeRollbackExecutePath,
  buildLifeRollbackRecordsPath,
  resolveLifeIdFromRouteParam,
} from '@/life-route'
import { studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))

const errorMessage = ref('')
const isLoading = ref(true)
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const records = ref<Awaited<ReturnType<typeof studioClient.getReleaseRecords>>>([])

async function loadRecords() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [currentWorkspace, currentRecords] = await Promise.all([
      studioClient.getAdminLifeWorkspace(lifeId.value),
      studioClient.getReleaseRecords(lifeId.value),
    ])
    workspace.value = currentWorkspace
    records.value = currentRecords
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '发布记录加载失败。'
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
    :description="workspace ? '这里集中展示生命整包发布记录、差异与是否可回滚。' : '正在加载发布记录…'"
    :title="workspace ? `${getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId })} / 发布记录` : '发布记录'"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>发布记录列表</h2>
          <p>正式后台按生命整包发布，并在这里记录每次发布差异。</p>
        </div>
      </header>

      <div v-if="isLoading" class="empty-state">正在加载发布记录…</div>
      <div v-else-if="records.length === 0" class="empty-state">当前生命还没有发布记录。</div>
      <ul v-else class="compact-list">
        <li v-for="record in records" :key="record.releaseId" class="list-card list-card-stacked">
          <div>
            <p class="item-title">{{ record.summary }}</p>
            <p class="item-meta">{{ record.actor }} / {{ new Date(record.createdAt).toLocaleString('zh-CN') }}</p>
          </div>
          <pre class="code-block">{{ record.diffJson }}</pre>
          <div class="action-row">
            <button class="ghost-button" @click="router.push(buildLifeRollbackExecutePath(record.lifeId, record.releaseId))">
              执行回滚
            </button>
            <button class="ghost-button" @click="router.push(buildLifeRollbackRecordsPath(record.lifeId))">
              查看回滚记录
            </button>
          </div>
        </li>
      </ul>
    </section>

    <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
  </StudioShell>
</template>
