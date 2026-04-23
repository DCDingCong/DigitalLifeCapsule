<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioLifeLabel, getStudioStatusLabel } from '@/display'
import {
  buildLifeDetailPath,
  buildLifeReleaseRecordsPath,
  buildLifeRollbackRecordsPath,
} from '@/life-route'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()

const errorMessage = ref('')
const isLoading = ref(true)
const isLoadingWorkspace = ref(false)
const isGenerating = ref(false)
const isPublishing = ref(false)
const workbench = ref<Awaited<ReturnType<typeof studioClient.getAdminWorkbench>> | null>(null)
const workspaceDetail = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const selectedLifeId = ref('')
const bundle = ref<Awaited<ReturnType<typeof studioClient.generateReleaseBundle>> | null>(null)

const currentLife = computed(() => workbench.value?.lives.find(item => item.lifeId === selectedLifeId.value) ?? null)

const validationItems = computed(() => {
  const detail = workspaceDetail.value

  return [
    {
      description: '没有摘要时，发布中心不会放行正式发布。',
      label: '共享记忆摘要',
      passed: Boolean(detail?.sharedMemorySummary.trim()),
    },
    {
      description: '共享记忆正文会进入发布整包与预览链路。',
      label: '共享记忆正文',
      passed: Boolean(detail?.sharedMemoryContent.trim()),
    },
    {
      description: '至少需要选择一个明确的生命工作区。',
      label: '目标生命',
      passed: Boolean(selectedLifeId.value),
    },
  ]
})

const publishBlockedReason = computed(() => {
  const failed = validationItems.value.find(item => !item.passed)
  if (failed)
    return `${failed.label} 未完成，暂不能正式发布。`

  if (!bundle.value)
    return '先生成待发布包，才能进入正式发布。'

  return ''
})

const diffPayload = computed(() => {
  if (!bundle.value)
    return null

  try {
    return JSON.parse(bundle.value.diffJson) as { next: unknown, previous: unknown }
  }
  catch {
    return {
      next: bundle.value.diffJson,
      previous: null,
    }
  }
})

function toPrettyJson(value: unknown) {
  return JSON.stringify(value ?? null, null, 2)
}

function buildDiffLines(source: string, counterpart: string, tone: 'add' | 'remove') {
  const counterpartSet = new Set(counterpart.split('\n'))
  return source.split('\n').map((line, index) => ({
    index,
    text: line,
    tone: counterpartSet.has(line) ? 'neutral' : tone,
  }))
}

const diffColumns = computed(() => {
  if (!diffPayload.value) {
    return {
      next: [] as Array<{ index: number, text: string, tone: 'add' | 'neutral' | 'remove' }>,
      previous: [] as Array<{ index: number, text: string, tone: 'add' | 'neutral' | 'remove' }>,
    }
  }

  const previousText = toPrettyJson(diffPayload.value.previous)
  const nextText = toPrettyJson(diffPayload.value.next)

  return {
    next: buildDiffLines(nextText, previousText, 'add'),
    previous: buildDiffLines(previousText, nextText, 'remove'),
  }
})

const diffSummaryCards = computed(() => {
  if (!bundle.value)
    return []

  return [
    {
      description: currentLife.value?.summary || '当前线上版本会作为本次差异对比的基线。',
      label: '线上版本',
      value: currentLife.value?.lastPublishedAt ? '已有发布记录' : '首次发布',
    },
    {
      description: bundle.value.bundle.lifeId,
      label: '待发布包',
      value: bundle.value.bundle.summary,
    },
  ]
})

async function loadSelectedWorkspace() {
  if (!selectedLifeId.value) {
    workspaceDetail.value = null
    return
  }

  isLoadingWorkspace.value = true
  errorMessage.value = ''

  try {
    workspaceDetail.value = await studioClient.getAdminLifeWorkspace(selectedLifeId.value)
  }
  catch (error) {
    workspaceDetail.value = null
    errorMessage.value = error instanceof Error ? error.message : '生命详情加载失败。'
  }
  finally {
    isLoadingWorkspace.value = false
  }
}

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
      reason: '从发布中心生成生命待发布包。',
    })
    await loadSelectedWorkspace()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '待发布包生成失败。'
  }
  finally {
    isGenerating.value = false
  }
}

async function publishBundle() {
  if (!selectedLifeId.value || publishBlockedReason.value)
    return

  isPublishing.value = true
  errorMessage.value = ''

  try {
    await studioClient.publishLifeWorkspace({
      bundleId: bundle.value?.bundle.bundleId ?? null,
      context: createStudioContext(selectedLifeId.value),
      lifeId: selectedLifeId.value,
      reason: '从发布中心执行生命整包发布。',
    })
    await loadWorkbench()
    await router.push(buildLifeReleaseRecordsPath(selectedLifeId.value))
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命整包发布失败。'
  }
  finally {
    isPublishing.value = false
  }
}

watch(selectedLifeId, async () => {
  bundle.value = null
  await loadSelectedWorkspace()
})

onMounted(async () => {
  await loadWorkbench()
  await loadSelectedWorkspace()
})
</script>

<template>
  <StudioShell
    description="先生成待发布包，再对照线上版本确认差异，最后在底部确认栏执行正式发布。"
    title="发布中心"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载发布中心...
    </section>

    <div v-else class="publish-page">
      <section class="publish-top-grid">
        <article class="panel-card publish-selector-card">
          <header class="publish-card-header">
            <div>
              <p class="publish-overline">Step 1</p>
              <h2>选定发布对象</h2>
            </div>
            <span class="glass-chip">待发布 {{ workbench?.pendingPublishes.length ?? 0 }}</span>
          </header>

          <label class="field-group field-span">
            <span>目标生命</span>
            <select v-model="selectedLifeId" class="text-input">
              <option v-for="life in workbench?.lives ?? []" :key="life.lifeId" :value="life.lifeId">
                {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
              </option>
            </select>
          </label>

          <div v-if="currentLife" class="publish-life-hero">
            <div>
              <p class="publish-life-title">{{ getStudioLifeLabel({ displayName: currentLife.displayName, lifeId: currentLife.lifeId }) }}</p>
              <p class="publish-life-summary">{{ currentLife.summary }}</p>
            </div>
            <div class="publish-life-meta">
              <span :class="['status-badge', currentLife.status]">{{ getStudioStatusLabel(currentLife.status) }}</span>
              <span :class="['status-badge', currentLife.isAvailable ? 'published' : 'archived']">{{ currentLife.isAvailable ? '在线中' : '离线中' }}</span>
            </div>
          </div>

          <div class="action-row">
            <button class="secondary-button" :disabled="isGenerating || !selectedLifeId" @click="generateBundle">
              {{ isGenerating ? '生成中...' : '生成待发布包' }}
            </button>
            <button class="ghost-button" :disabled="!selectedLifeId" @click="router.push(buildLifeDetailPath(selectedLifeId))">
              返回生命详情
            </button>
          </div>
        </article>

        <article :class="['panel-card publish-guard-card', { blocked: validationItems.some(item => !item.passed) }]">
          <header class="publish-card-header">
            <div>
              <p class="publish-overline">Step 2</p>
              <h2>前置校验</h2>
            </div>
            <span v-if="isLoadingWorkspace" class="glass-chip">同步中...</span>
          </header>

          <div class="guard-grid">
            <div v-for="item in validationItems" :key="item.label" :class="['guard-item', item.passed ? 'passed' : 'failed']">
              <div class="guard-dot" />
              <div>
                <p class="guard-title">{{ item.label }}</p>
                <p class="guard-copy">{{ item.description }}</p>
              </div>
            </div>
          </div>

          <div class="guard-summary">
            <p class="guard-summary-title">当前草稿检查</p>
            <p class="guard-summary-copy">
              {{ publishBlockedReason || '校验通过，已经可以直接执行正式发布。' }}
            </p>
            <p v-if="workspaceDetail" class="guard-summary-copy subtle">
              共享记忆摘要：{{ workspaceDetail.sharedMemorySummary || '未填写' }}；
              共享记忆正文：{{ workspaceDetail.sharedMemoryContent ? `${workspaceDetail.sharedMemoryContent.length} 字` : '未填写' }}
            </p>
          </div>
        </article>
      </section>

      <section class="panel-card publish-diff-card">
        <header class="publish-card-header">
          <div>
            <p class="publish-overline">Step 3</p>
            <h2>差异对比</h2>
            <p class="publish-copy">左侧是线上版本，右侧是待发布包。新增与删除内容会以不同的浅色背景标记。</p>
          </div>
        </header>

        <div v-if="!bundle" class="empty-state diff-empty">
          先生成待发布包，差异对比才会出现在这里。
        </div>

        <div v-else class="diff-stage">
          <div class="diff-summary-grid">
            <article v-for="card in diffSummaryCards" :key="card.label" class="diff-summary-card">
              <span>{{ card.label }}</span>
              <strong>{{ card.value }}</strong>
              <p>{{ card.description }}</p>
            </article>
          </div>

          <div class="diff-shell">
            <article class="diff-pane">
              <header class="diff-pane-header">
                <span>线上版本</span>
                <strong>{{ currentLife?.lastPublishedAt ? '已有发布记录' : '首次发布' }}</strong>
              </header>
              <pre class="diff-code"><code><span v-for="line in diffColumns.previous" :key="`prev-${line.index}`" :class="['diff-line', line.tone]">{{ line.text }}</span></code></pre>
            </article>

            <article class="diff-pane">
              <header class="diff-pane-header active">
                <span>待发布包</span>
                <strong>{{ bundle.bundle.summary }}</strong>
              </header>
              <pre class="diff-code"><code><span v-for="line in diffColumns.next" :key="`next-${line.index}`" :class="['diff-line', line.tone]">{{ line.text }}</span></code></pre>
            </article>
          </div>
        </div>
      </section>

      <section class="panel-card publish-action-bar">
        <div class="publish-action-copy">
          <p class="publish-overline">Step 4</p>
          <h2>正式发布</h2>
          <p>{{ publishBlockedReason || '已完成前置校验与差异确认，现在可以直接执行正式发布。' }}</p>
        </div>

        <div class="publish-action-controls">
          <button v-if="bundle" class="ghost-button" @click="router.push(buildLifeReleaseRecordsPath(bundle.bundle.lifeId))">
            发布记录
          </button>
          <button v-if="bundle" class="ghost-button" @click="router.push(buildLifeRollbackRecordsPath(bundle.bundle.lifeId))">
            回滚记录
          </button>
          <button class="primary-button" :disabled="Boolean(publishBlockedReason) || isPublishing" @click="publishBundle">
            {{ isPublishing ? '发布中...' : '正式发布' }}
          </button>
        </div>
      </section>

      <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
    </div>
  </StudioShell>
</template>

<style scoped>
.publish-page {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 24px;
  min-height: 0;
  overflow: visible;
}

.publish-top-grid {
  display: grid;
  flex: 0 0 auto;
  gap: 24px;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
}

.publish-selector-card,
.publish-guard-card,
.publish-diff-card,
.publish-action-bar {
  padding: 28px;
}

.publish-diff-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  flex: 1;
  min-height: 0;
  overflow: visible;
}

.publish-card-header {
  align-items: flex-start;
  display: flex;
  gap: 16px;
  justify-content: space-between;
  margin-bottom: 18px;
}

.publish-overline {
  color: rgba(79, 70, 229, 0.8);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  margin: 0 0 6px;
  text-transform: uppercase;
}

.publish-card-header h2,
.publish-action-copy h2 {
  color: var(--studio-text);
  font-size: 1.55rem;
  font-weight: 520;
  letter-spacing: -0.03em;
  margin: 0;
}

.publish-copy,
.publish-action-copy p {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 10px 0 0;
}

.glass-chip {
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 999px;
  color: var(--studio-text-soft);
  font-size: 0.84rem;
  padding: 8px 14px;
}

.publish-life-hero {
  align-items: center;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.5));
  border: 1px solid rgba(255, 255, 255, 0.82);
  border-radius: 28px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
  display: flex;
  gap: 18px;
  justify-content: space-between;
  margin: 18px 0 22px;
  padding: 22px;
}

.publish-life-title {
  color: var(--studio-text);
  font-size: 1.15rem;
  font-weight: 640;
  margin: 0;
}

.publish-life-summary {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 8px 0 0;
}

.publish-life-meta,
.publish-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.publish-guard-card.blocked {
  box-shadow: 0 18px 48px rgba(244, 114, 76, 0.12);
  outline: 1px solid rgba(244, 114, 76, 0.2);
}

.guard-grid {
  display: grid;
  gap: 12px;
  margin-bottom: 18px;
}

.guard-item {
  align-items: flex-start;
  background: rgba(255, 255, 255, 0.46);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 22px;
  display: flex;
  gap: 12px;
  padding: 16px;
}

.guard-item.passed {
  background: rgba(236, 253, 245, 0.7);
}

.guard-item.failed {
  background: rgba(255, 237, 213, 0.82);
}

.guard-dot {
  border-radius: 999px;
  height: 10px;
  margin-top: 7px;
  width: 10px;
  background: var(--studio-success);
}

.guard-item.failed .guard-dot {
  background: var(--studio-danger);
}

.guard-title {
  color: var(--studio-text);
  font-size: 0.96rem;
  font-weight: 620;
  margin: 0;
}

.guard-copy,
.guard-summary-copy {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 6px 0 0;
}

.guard-summary {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  padding: 18px;
}

.guard-summary-title {
  color: var(--studio-text);
  font-weight: 650;
  margin: 0;
}

.guard-summary-copy.subtle {
  color: var(--studio-text-faint);
}

.diff-empty {
  min-height: 280px;
}

.diff-stage {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 18px;
  min-height: 0;
}

.diff-summary-grid {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.diff-summary-card {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
}

.diff-summary-card span {
  color: var(--studio-text-faint);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.diff-summary-card strong {
  color: var(--studio-text);
  font-size: 1rem;
  font-weight: 650;
}

.diff-summary-card p {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 0;
}

.diff-shell {
  align-items: stretch;
  display: grid;
  flex: 1;
  gap: 18px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-height: 0;
}

.diff-pane {
  background: rgba(255, 255, 255, 0.46);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 26px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.diff-pane-header {
  align-items: flex-start;
  background: rgba(255, 255, 255, 0.52);
  border-bottom: 1px solid rgba(255, 255, 255, 0.7);
  color: var(--studio-text);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px;
}

.diff-pane-header.active {
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.1), rgba(59, 130, 246, 0.08));
}

.diff-pane-header span {
  color: var(--studio-text-faint);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.diff-pane-header strong {
  color: var(--studio-text);
  font-size: 0.98rem;
  line-height: 1.55;
}

.diff-code {
  background: rgba(248, 250, 252, 0.72);
  flex: 1;
  margin: 0;
  max-height: 520px;
  min-height: 0;
  overflow: auto;
  padding: 12px 0;
}

.diff-code code {
  display: block;
}

.diff-line {
  color: #1f2937;
  display: block;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 0.83rem;
  line-height: 1.65;
  padding: 0 18px;
  white-space: pre-wrap;
  word-break: break-word;
}

.diff-line.add {
  background: rgba(52, 211, 153, 0.12);
  color: #0f766e;
}

.diff-line.remove {
  background: rgba(251, 113, 133, 0.12);
  color: #be123c;
}

.publish-action-bar {
  align-items: center;
  display: flex;
  gap: 24px;
  justify-content: space-between;
}

.publish-action-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
}

.publish-action-controls {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  justify-content: flex-end;
}

@media (max-width: 1100px) {
  .publish-top-grid,
  .diff-summary-grid,
  .diff-shell {
    grid-template-columns: 1fr;
  }

  .publish-life-hero,
  .publish-card-header,
  .publish-action-bar,
  .publish-action-controls {
    flex-direction: column;
  }

  .publish-action-controls {
    align-items: stretch;
    width: 100%;
  }

  .publish-page,
  .publish-diff-card,
  .diff-shell,
  .diff-pane,
  .diff-code {
    min-height: auto;
    overflow: visible;
  }
}
</style>
