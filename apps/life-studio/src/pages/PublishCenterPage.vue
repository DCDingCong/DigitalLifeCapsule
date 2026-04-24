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
const hasBundle = computed(() => Boolean(bundle.value))

const validationItems = computed(() => {
  const detail = workspaceDetail.value

  return [
    {
      description: '没有摘要时，发布中心不会放行正式发布。',
      label: '共享记忆摘要',
      passed: Boolean(detail?.sharedMemorySummary?.trim()),
    },
    {
      description: '共享记忆正文会进入发布整包与预览链路。',
      label: '共享记忆正文',
      passed: Boolean(detail?.sharedMemoryContent?.trim()),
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
    return '请先生成待发布包，再进入正式发布。'

  return ''
})

const validationSummaryText = computed(() => {
  const failed = validationItems.value.find(item => !item.passed)
  if (failed)
    return `${failed.label} 未完成，建议先补齐草稿后再生成待发布包。`

  return hasBundle.value
    ? '草稿校验已通过，当前待发布包已经和草稿保持同步。'
    : '草稿校验已通过，可以生成待发布包并激活右侧工作区。'
})

const decisionSummaryText = computed(() => {
  const failed = validationItems.value.find(item => !item.passed)
  if (failed)
    return `${failed.label} 未完成，暂不能正式发布。`

  if (!bundle.value)
    return '请先在左侧生成待发布包，右侧差异工作区会随即激活。'

  return '前置校验和差异核对已经完成，可以在这里直接执行正式发布。'
})

const bundleActivationText = computed(() => {
  return hasBundle.value
    ? '待发布包已生成，右侧差异工作区和发布决策已激活。'
    : '生成待发布包后，右侧差异工作区和发布决策会从待命态切换为激活态。'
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
    description="先生成待发布包，再对照线上版本确认差异，最后执行正式发布。"
    title="发布中心"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载发布中心...
    </section>

    <div v-else class="publish-page">
      <div class="publish-layout-grid">
        <section class="publish-setup-column">
          <article class="panel-card publish-selector-card">
            <header class="publish-card-header">
              <div>
                <p class="publish-overline">Step 1</p>
                <h2>选定发布对象</h2>
                <p class="publish-copy">先选生命，再把当前草稿冻结成待发布包。这个动作完成后，右侧的差异工作区会被激活。</p>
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

            <div class="publish-selector-footer">
              <span :class="['glass-chip', 'activation-chip', { active: hasBundle }]">{{ bundleActivationText }}</span>

              <div class="publish-selector-actions">
                <button
                  :class="[hasBundle ? 'secondary-button' : 'primary-button', 'generate-bundle-button']"
                  :disabled="isGenerating || !selectedLifeId"
                  @click="generateBundle"
                >
                  {{ isGenerating ? '生成中...' : '生成待发布包' }}
                </button>

                <button
                  class="ghost-button publish-nav-button"
                  :disabled="!selectedLifeId"
                  @click="router.push(buildLifeDetailPath(selectedLifeId))"
                >
                  返回生命详情
                </button>
              </div>
            </div>
          </article>

          <article class="panel-card publish-guard-card">
            <header class="publish-card-header">
              <div>
                <p class="publish-overline">Step 2</p>
                <h2>前置校验</h2>
                <p class="publish-copy">这里先完成草稿层面的可发布检查，不再重复提示“先生成待发布包”。</p>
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
              <p class="guard-summary-copy">{{ validationSummaryText }}</p>
              <p v-if="workspaceDetail" class="guard-summary-copy subtle">
                共享记忆摘要：{{ workspaceDetail.sharedMemorySummary || '未填写' }}；
                共享记忆正文：{{ workspaceDetail.sharedMemoryContent ? `${workspaceDetail.sharedMemoryContent.length} 字` : '未填写' }}
              </p>
            </div>
          </article>
        </section>

        <section class="publish-release-column">
          <section :class="['panel-card publish-diff-card', hasBundle ? 'stage-active' : 'stage-idle']">
            <header class="publish-card-header">
              <div>
                <p class="publish-overline">Step 3</p>
                <h2>差异工作区</h2>
                <p class="publish-copy">先看版本摘要，再在双栏里核对线上版本与待发布包的真实差异。整个工作区会在生成待发布包后激活。</p>
              </div>
            </header>

            <div v-if="!bundle" class="diff-empty-state">
              <div class="diff-empty-copy">
                <p class="diff-empty-title">右侧工作区待激活</p>
                <p>点击左侧“生成待发布包”后，这里会切换成可核对的版本摘要与双栏差异视图。</p>
              </div>

              <div class="diff-empty-steps">
                <div class="diff-empty-item">
                  <span>1</span>
                  <div>
                    <strong>生成待发布包</strong>
                    <p>把当前草稿冻结成一个可核对、可追踪的发布版本。</p>
                  </div>
                </div>

                <div class="diff-empty-item">
                  <span>2</span>
                  <div>
                    <strong>核对版本差异</strong>
                    <p>确认线上版本与待发布包之间的新增、删除和替换内容。</p>
                  </div>
                </div>

                <div class="diff-empty-item">
                  <span>3</span>
                  <div>
                    <strong>执行正式发布</strong>
                    <p>确认无误后，再进入下方的发布决策卡片完成正式发布。</p>
                  </div>
                </div>
              </div>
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

          <aside :class="['panel-card publish-action-bar', hasBundle ? 'stage-active' : 'stage-idle']">
            <div class="publish-action-copy">
              <p class="publish-overline">Step 4</p>
              <h2>发布决策</h2>
              <p>{{ decisionSummaryText }}</p>
            </div>

            <div class="publish-action-summary">
              <div class="publish-action-item">
                <span>目标生命</span>
                <strong>{{ currentLife ? getStudioLifeLabel({ displayName: currentLife.displayName, lifeId: currentLife.lifeId }) : '未选择' }}</strong>
              </div>
              <div class="publish-action-item">
                <span>待发布包</span>
                <strong>{{ bundle ? bundle.bundle.summary : '尚未生成' }}</strong>
              </div>
              <div class="publish-action-item">
                <span>当前在线状态</span>
                <strong>{{ currentLife ? (currentLife.isAvailable ? '在线中' : '离线中') : '未知' }}</strong>
              </div>
            </div>

            <div class="publish-action-controls">
              <button v-if="bundle" class="ghost-button" @click="router.push(buildLifeReleaseRecordsPath(bundle.bundle.lifeId))">
                发布记录
              </button>
              <button v-if="bundle" class="ghost-button" @click="router.push(buildLifeRollbackRecordsPath(bundle.bundle.lifeId))">
                回滚记录
              </button>
            </div>

            <button class="primary-button publish-final-button" :disabled="Boolean(publishBlockedReason) || isPublishing" @click="publishBundle">
              {{ isPublishing ? '发布中...' : '正式发布' }}
            </button>
          </aside>
        </section>
      </div>

      <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
    </div>
  </StudioShell>
</template>

<style scoped>
.publish-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.publish-layout-grid {
  align-items: start;
  display: grid;
  gap: 24px;
  grid-template-columns: minmax(340px, 0.88fr) minmax(0, 1.42fr);
}

.publish-setup-column,
.publish-release-column {
  display: grid;
  gap: 24px;
}

.publish-release-column {
  align-self: start;
  position: sticky;
  top: 1rem;
}

.publish-selector-card,
.publish-guard-card,
.publish-diff-card,
.publish-action-bar {
  padding: 28px;
  transition:
    border-color 220ms ease,
    box-shadow 220ms ease,
    opacity 220ms ease,
    transform 220ms ease;
}

.publish-selector-card,
.publish-guard-card {
  min-height: 332px;
}

.publish-diff-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: clamp(520px, 60svh, 760px);
  min-height: 0;
  overflow: hidden;
}

.publish-action-bar {
  min-height: 332px;
}

.publish-card-header {
  align-items: flex-start;
  display: flex;
  gap: 16px;
  justify-content: space-between;
  margin-bottom: 18px;
}

.publish-overline {
  color: rgba(79, 70, 229, 0.86);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  margin: 0 0 8px;
  text-transform: uppercase;
}

.publish-card-header h2,
.publish-action-copy h2 {
  color: var(--studio-text);
  font-size: 1.62rem;
  font-weight: 560;
  letter-spacing: -0.04em;
  margin: 0;
}

.publish-copy,
.publish-action-copy p {
  color: var(--studio-text-soft);
  line-height: 1.7;
  margin: 12px 0 0;
}

.glass-chip {
  background: rgba(255, 255, 255, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 999px;
  color: var(--studio-text-soft);
  font-size: 0.84rem;
  padding: 8px 14px;
}

.activation-chip {
  align-self: flex-start;
  background: rgba(238, 242, 255, 0.74);
  color: var(--studio-text-muted);
}

.activation-chip.active {
  background: rgba(224, 252, 236, 0.9);
  color: #0f766e;
}

.publish-life-hero {
  align-items: center;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.76), rgba(255, 255, 255, 0.5));
  border: 1px solid rgba(255, 255, 255, 0.84);
  border-radius: 28px;
  display: flex;
  gap: 18px;
  justify-content: space-between;
  margin: 18px 0 0;
  padding: 22px;
}

.publish-life-title {
  color: var(--studio-text);
  font-size: 1.18rem;
  font-weight: 640;
  margin: 0;
}

.publish-life-summary {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 8px 0 0;
}

.publish-life-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.publish-selector-footer {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: auto;
  padding-top: 20px;
}

.publish-selector-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.generate-bundle-button {
  min-height: 48px;
  min-width: 196px;
}

.generate-bundle-button.primary-button {
  box-shadow: 0 26px 60px rgba(79, 70, 229, 0.26);
}

.generate-bundle-button.secondary-button {
  background: rgba(255, 255, 255, 0.82);
}

.publish-nav-button {
  min-width: 152px;
}

.guard-grid {
  display: grid;
  gap: 12px;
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
  background: rgba(236, 253, 245, 0.74);
}

.guard-item.failed {
  background: rgba(255, 237, 213, 0.88);
}

.guard-dot {
  background: var(--studio-success);
  border-radius: 999px;
  height: 10px;
  margin-top: 7px;
  width: 10px;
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
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  margin-top: 18px;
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

.stage-idle {
  border-color: rgba(218, 225, 244, 0.72);
  opacity: 0.78;
}

.stage-active {
  box-shadow: 0 22px 64px rgba(79, 70, 229, 0.08);
}

.diff-empty-state {
  display: grid;
  flex: 1;
  gap: 18px;
  grid-template-columns: minmax(220px, 0.9fr) minmax(0, 1.1fr);
  min-height: 0;
}

.diff-empty-copy {
  background: rgba(255, 255, 255, 0.46);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 28px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 24px;
}

.diff-empty-title {
  color: var(--studio-text);
  font-size: 1.24rem;
  font-weight: 630;
  margin: 0 0 10px;
}

.diff-empty-copy p:last-child {
  color: var(--studio-text-soft);
  line-height: 1.72;
  margin: 0;
}

.diff-empty-steps {
  display: grid;
  gap: 14px;
}

.diff-empty-item {
  align-items: flex-start;
  background: rgba(255, 255, 255, 0.46);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  display: flex;
  gap: 14px;
  padding: 18px;
}

.diff-empty-item span {
  align-items: center;
  background: rgba(79, 70, 229, 0.12);
  border-radius: 999px;
  color: var(--studio-accent);
  display: inline-flex;
  font-size: 0.82rem;
  font-weight: 700;
  height: 28px;
  justify-content: center;
  min-width: 28px;
}

.diff-empty-item strong {
  color: var(--studio-text);
  display: block;
  font-size: 0.98rem;
  font-weight: 620;
  margin-bottom: 6px;
}

.diff-empty-item p {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 0;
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
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
}

.diff-summary-card span,
.publish-action-item span {
  color: var(--studio-text-faint);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.diff-summary-card strong,
.publish-action-item strong {
  color: var(--studio-text);
  font-size: 1rem;
  font-weight: 650;
  line-height: 1.55;
}

.diff-summary-card p {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 0;
}

.diff-shell {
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
  background: rgba(255, 255, 255, 0.54);
  border-bottom: 1px solid rgba(255, 255, 255, 0.72);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px;
}

.diff-pane-header.active {
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.11), rgba(59, 130, 246, 0.09));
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
  font-size: 1rem;
  line-height: 1.55;
}

.diff-code {
  background: rgba(248, 250, 252, 0.76);
  flex: 1;
  margin: 0;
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
  line-height: 1.68;
  padding: 0 18px;
  white-space: pre-wrap;
  word-break: break-word;
}

.diff-line.add {
  background: rgba(52, 211, 153, 0.14);
  color: #0f766e;
}

.diff-line.remove {
  background: rgba(251, 113, 133, 0.14);
  color: #be123c;
}

.publish-action-bar {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.publish-action-summary {
  display: grid;
  gap: 12px;
}

.publish-action-item {
  background: rgba(255, 255, 255, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px;
}

.publish-action-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.publish-final-button {
  align-self: stretch;
  box-shadow: 0 28px 68px rgba(79, 70, 229, 0.28);
  font-size: 1rem;
  min-height: 52px;
}

@media (max-width: 1200px) {
  .publish-layout-grid {
    grid-template-columns: 1fr;
  }

  .publish-release-column {
    position: static;
    top: auto;
  }

  .publish-diff-card,
  .publish-action-bar,
  .publish-selector-card,
  .publish-guard-card {
    height: auto;
    min-height: auto;
  }
}

@media (max-width: 900px) {
  .diff-empty-state,
  .diff-summary-grid,
  .diff-shell {
    grid-template-columns: 1fr;
  }

  .diff-shell,
  .diff-pane {
    min-height: auto;
  }

  .publish-life-hero,
  .publish-card-header,
  .publish-selector-actions {
    flex-direction: column;
  }

  .publish-selector-actions > * {
    width: 100%;
  }
}
</style>
