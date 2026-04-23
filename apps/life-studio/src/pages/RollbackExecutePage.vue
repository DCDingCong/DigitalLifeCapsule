<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel } from '@/display'
import {
  buildLifeReleaseRecordsPath,
  buildLifeRollbackRecordsPath,
  resolveLifeIdFromRouteParam,
} from '@/life-route'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))
const releaseId = computed(() => route.params.releaseId as string)

const errorMessage = ref('')
const isLoading = ref(true)
const isSubmitting = ref(false)
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const releaseRecord = ref<Awaited<ReturnType<typeof studioClient.getReleaseRecords>>[number] | null>(null)
const result = ref<Awaited<ReturnType<typeof studioClient.rollbackLife>> | null>(null)
const form = reactive({
  reason: '发布后发现配置异常，按生命整包回滚。',
})

async function loadContext() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [currentWorkspace, releaseRecords] = await Promise.all([
      studioClient.getAdminLifeWorkspace(lifeId.value),
      studioClient.getReleaseRecords(lifeId.value),
    ])
    workspace.value = currentWorkspace
    releaseRecord.value = releaseRecords.find(item => item.releaseId === releaseId.value) ?? null
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '回滚执行页加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function executeRollback() {
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    result.value = await studioClient.rollbackLife(lifeId.value, {
      context: createStudioContext(lifeId.value),
      reason: form.reason,
      releaseId: releaseId.value,
    })
    await router.push(buildLifeRollbackRecordsPath(lifeId.value))
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命整包回滚失败。'
  }
  finally {
    isSubmitting.value = false
  }
}

onMounted(() => {
  void loadContext()
})
</script>

<template>
  <StudioShell
    :description="workspace ? '正式版首批回滚按生命整包执行，不支持对象级自由拼装回滚。' : '正在加载回滚执行页…'"
    :title="workspace ? `${getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId })} / 执行回滚` : '执行回滚'"
  >
    <section v-if="isLoading" class="panel-card empty-state">正在加载回滚执行页…</section>

    <div v-else class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>回滚目标</h2>
            <p>确认这次要回滚到的发布记录，并填写回滚原因。</p>
          </div>
        </header>

        <div v-if="releaseRecord" class="preview-card">
          <p class="item-title">{{ releaseRecord.summary }}</p>
          <p class="item-meta">{{ releaseRecord.actor }} / {{ new Date(releaseRecord.createdAt).toLocaleString('zh-CN') }}</p>
          <pre class="code-block">{{ releaseRecord.diffJson }}</pre>
        </div>

        <label class="field-group field-span">
          <span>回滚原因</span>
          <textarea v-model="form.reason" class="text-input" rows="4" />
        </label>

        <div class="action-row">
          <button class="primary-button" :disabled="isSubmitting" @click="executeRollback">
            {{ isSubmitting ? '回滚中…' : '执行生命整包回滚' }}
          </button>
          <button class="ghost-button" @click="router.push(buildLifeReleaseRecordsPath(lifeId))">
            返回发布记录
          </button>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>执行说明</h2>
            <p>整包回滚会同时恢复生命资料、共享记忆和生命级配置。</p>
          </div>
        </header>
        <ul class="compact-list">
          <li class="list-card">回滚动作会写入独立回滚记录。</li>
          <li class="list-card">回滚失败不会进入不确定状态，会保留失败原因。</li>
          <li class="list-card">所有回滚动作都会进入审计中心。</li>
        </ul>

        <div v-if="result" class="preview-card">
          <p class="item-title">最近一次回滚结果</p>
          <p class="item-meta">{{ result.rollbackRecord.summary }}</p>
        </div>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
  </StudioShell>
</template>
