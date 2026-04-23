<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { getStudioAuditActionLabel, getStudioTargetTypeLabel } from '@/display'
import { studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const errorMessage = ref('')
const isLoading = ref(true)
const selectedAction = ref('all')
const auditLogs = ref<Awaited<ReturnType<typeof studioClient.getAuditCenter>>>([])

const filteredLogs = computed(() => {
  if (selectedAction.value === 'all')
    return auditLogs.value

  return auditLogs.value.filter(log => log.action === selectedAction.value)
})

async function loadAuditCenter() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    auditLogs.value = await studioClient.getAuditCenter(30)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '审计中心加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadAuditCenter()
})
</script>

<template>
  <StudioShell
    description="集中查看后台最近发生的发布、更新与敏感复核，保证所有关键动作可追溯。"
    title="审计中心"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>审计筛选</h2>
          <p>先按动作类型过滤，再定位具体目标对象。</p>
        </div>
      </header>
      <div class="field-inline">
        <select v-model="selectedAction" class="text-input compact">
          <option value="all">
            全部动作
          </option>
          <option value="create">
            创建生命草稿
          </option>
          <option value="update">
            更新生命草稿
          </option>
          <option value="publish">
            发布生命
          </option>
          <option value="read-sensitive">
            敏感读取
          </option>
        </select>
      </div>
    </section>

    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>最近留痕</h2>
          <p>优先检查创建、发布、敏感复核等高价值动作。</p>
        </div>
      </header>

      <div v-if="isLoading" class="empty-state">
        正在加载审计中心…
      </div>
      <div v-else-if="filteredLogs.length === 0" class="empty-state">
        当前筛选条件下没有审计记录。
      </div>
      <div v-else class="panel-scroll-body">
        <ol class="timeline-list">
        <li v-for="log in filteredLogs" :key="log.logId" class="timeline-item">
          <div class="timeline-dot" />
          <div class="timeline-content timeline-content-wide">
            <div class="timeline-headline">
              <p class="timeline-title">
                {{ getStudioAuditActionLabel(log.action) }}
              </p>
              <span class="status-badge draft">
                {{ getStudioTargetTypeLabel(log.targetType) }}
              </span>
            </div>
            <p class="timeline-meta">
              {{ log.actor }} · {{ new Date(log.createdAt).toLocaleString('zh-CN') }}
            </p>
            <p class="item-meta">
              {{ log.reason }}
            </p>
            <p class="muted-text">
              目标：{{ log.targetId }}
            </p>
          </div>
        </li>
        </ol>
      </div>
    </section>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>
