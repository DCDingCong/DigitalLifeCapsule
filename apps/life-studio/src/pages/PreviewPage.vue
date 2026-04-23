<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel, getStudioPreviewScenarioLabel } from '@/display'
import { buildLifeDetailPath, resolveLifeIdFromRouteParam } from '@/life-route'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))

const errorMessage = ref('')
const isLoading = ref(true)
const isRunning = ref(false)
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const history = ref<Awaited<ReturnType<typeof studioClient.getPreviewScenarios>>>([])
const previewResult = ref<Awaited<ReturnType<typeof studioClient.previewLife>> | null>(null)
const form = reactive({
  message: '你好，今天想和你继续聊聊最近的状态。',
  relationId: '',
  scenarioType: 'session-turn' as 'life-card' | 'proactive-message' | 'session-turn',
  userId: 'user-demo',
})

async function loadPreviewContext() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [currentWorkspace, scenarios] = await Promise.all([
      studioClient.getAdminLifeWorkspace(lifeId.value),
      studioClient.getPreviewScenarios(lifeId.value),
    ])
    workspace.value = currentWorkspace
    history.value = scenarios
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '预览上下文加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function runPreview() {
  isRunning.value = true
  errorMessage.value = ''

  try {
    previewResult.value = await studioClient.previewLife(lifeId.value, {
      context: createStudioContext(lifeId.value),
      message: form.scenarioType === 'life-card' ? undefined : form.message,
      reason: `执行${getStudioPreviewScenarioLabel(form.scenarioType)}`,
      relationId: form.relationId || null,
      scenarioType: form.scenarioType,
      userId: form.userId || null,
    })
    history.value = await studioClient.getPreviewScenarios(lifeId.value)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '真实预览执行失败。'
  }
  finally {
    isRunning.value = false
  }
}

onMounted(() => {
  void loadPreviewContext()
})
</script>

<template>
  <StudioShell
    :description="workspace ? '这里走真实服务链路预览生命主页、会话回复和主动消息，不再依赖纯前端模拟。' : '正在加载预览页…'"
    :title="workspace ? `${getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId })} / 真实预览` : '真实预览'"
  >
    <div class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>执行预览</h2>
            <p>首版支持生命主页、会话回复和主动消息三种真实链路预览。</p>
          </div>
        </header>

        <div class="field-grid">
          <label class="field-group">
            <span>预览场景</span>
            <select v-model="form.scenarioType" class="text-input">
              <option value="life-card">生命主页预览</option>
              <option value="session-turn">会话回复预览</option>
              <option value="proactive-message">主动消息预览</option>
            </select>
          </label>
          <label class="field-group">
            <span>测试用户 ID</span>
            <input v-model="form.userId" class="text-input">
          </label>
          <label class="field-group">
            <span>关系 ID（可选）</span>
            <input v-model="form.relationId" class="text-input">
          </label>
          <label class="field-group field-span">
            <span>测试输入</span>
            <textarea v-model="form.message" class="text-input" rows="4" />
          </label>
        </div>

        <div class="action-row">
          <button class="primary-button" :disabled="isRunning" @click="runPreview">
            {{ isRunning ? '预览中…' : '执行真实预览' }}
          </button>
          <button class="ghost-button" @click="router.push(buildLifeDetailPath(lifeId))">
            返回生命详情
          </button>
        </div>

        <div v-if="previewResult" class="panel-card">
          <header class="section-heading">
            <div>
              <h2>最新预览输出</h2>
              <p>这里展示最近一次真实预览结果。</p>
            </div>
          </header>
          <div class="preview-card">
            <p class="item-title">{{ previewResult.lifeCardTitle }}</p>
            <p class="item-meta">{{ previewResult.lifeCardSummary }}</p>
            <p v-if="previewResult.sessionReply" class="item-meta">会话回复：{{ previewResult.sessionReply }}</p>
            <p v-if="previewResult.proactiveMessage" class="item-meta">主动消息：{{ previewResult.proactiveMessage }}</p>
          </div>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>预览历史</h2>
            <p>每次预览都会留下场景记录，方便回看最近的测试输出。</p>
          </div>
        </header>
        <div v-if="isLoading" class="empty-state">正在加载预览历史…</div>
        <ol v-else class="timeline-list">
          <li v-for="scenario in history" :key="scenario.scenarioId" class="timeline-item">
            <div class="timeline-dot" />
            <div class="timeline-content timeline-content-wide">
              <p class="timeline-title">{{ getStudioPreviewScenarioLabel(scenario.scenarioType) }}</p>
              <p class="timeline-meta">{{ new Date(scenario.createdAt).toLocaleString('zh-CN') }}</p>
              <p class="item-meta">{{ scenario.summary }}</p>
            </div>
          </li>
        </ol>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
  </StudioShell>
</template>
