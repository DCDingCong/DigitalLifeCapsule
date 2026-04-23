<script setup lang="ts">
import type {
  AdminLifeWorkspace,
  LifeDirectoryEntry,
} from '@digital-life-capsule/life-customer-contracts'
import type { PlatformConfigProfile } from '@digital-life-capsule/life-customer-domain'

import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import StudioTreeView from '@/components/StudioTreeView.vue'
import {
  getStudioGovernanceBufferLabel,
  getStudioGovernanceIntimacyCapLabel,
  getStudioGovernanceRefusalModeLabel,
  getStudioGovernanceRiskLabel,
  getStudioInterpretationUncertaintyLabel,
  getStudioLifeLabel,
  getStudioPersonaStateLabel,
  getStudioStatusLabel,
} from '@/display'
import {
  buildLifeAvailabilityPath,
  buildLifeDetailPath,
  buildLifeObserverPath,
  buildLifePreviewPath,
  buildLifeVoiceAssetsPath,
  resolveLifeIdFromRouteParam,
} from '@/life-route'
import { proactiveTriggerOptions } from '@/life-form-options'
import { studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))

const errorMessage = ref('')
const isLoading = ref(true)
const workspace = ref<AdminLifeWorkspace | null>(null)
const gatewayProfiles = ref<PlatformConfigProfile[]>([])
const voiceProfiles = ref<PlatformConfigProfile[]>([])
const governanceProfiles = ref<PlatformConfigProfile[]>([])

function formatDateTime(value: null | string | undefined) {
  if (!value)
    return '暂无'

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN')
}

function formatListText(values: string[] | undefined, emptyText = '暂无') {
  if (!values || values.length === 0)
    return emptyText

  return values.join('、')
}

function formatTriggerText(values: string[] | undefined, emptyText = '暂无') {
  if (!values || values.length === 0)
    return emptyText

  return values
    .map(value => proactiveTriggerOptions.find(option => option.value === value)?.label ?? value)
    .join('、')
}

function getProfileLabel(profiles: PlatformConfigProfile[], profileId: null | string | undefined) {
  if (!profileId)
    return '未绑定'

  return profiles.find(profile => profile.profileId === profileId)?.label ?? profileId
}

const availableLives = computed<LifeDirectoryEntry[]>(() => {
  if (studioState.lives.length > 0)
    return studioState.lives

  if (!workspace.value)
    return []

  return [{
    displayName: workspace.value.displayName,
    isAvailable: workspace.value.isAvailable,
    lifeId: workspace.value.lifeId,
    summary: workspace.value.summary,
  }]
})

const activeLifeLabel = computed(() => {
  if (!workspace.value)
    return '运行与观察'

  return getStudioLifeLabel({
    displayName: workspace.value.displayName,
    lifeId: workspace.value.lifeId,
  })
})

const workspaceStatusText = computed(() => workspace.value?.isAvailable ? '在线中' : '离线中')
const publishedAtText = computed(() => formatDateTime(workspace.value?.lastPublishedAt))
const updatedAtText = computed(() => formatDateTime(workspace.value?.updatedAt))
const activeVoicePack = computed(() => {
  if (!workspace.value)
    return null

  return workspace.value.voicePacks.find(voicePack => voicePack.voicePackId === workspace.value?.activeVoicePackId) ?? null
})
const gatewayProfileLabel = computed(() => getProfileLabel(gatewayProfiles.value, workspace.value?.configDraft.gatewayRouteProfileId))
const voiceProfileLabel = computed(() => getProfileLabel(voiceProfiles.value, workspace.value?.configDraft.voiceExpressionProfileId))
const governanceProfileLabel = computed(() => getProfileLabel(governanceProfiles.value, workspace.value?.configDraft.governanceProfileId))

const observerTrees = computed(() => {
  if (!workspace.value)
    return []

  return [
    {
      description: '运行期人格状态，来自近期真实互动判断。',
      label: 'personaState',
      value: workspace.value.personaState,
    },
    {
      description: '当前交互治理摘要，只读观察。',
      label: 'interactionGovernance',
      value: workspace.value.interactionGovernance ?? { summary: '暂无治理摘要' },
    },
    {
      description: '解释器输出的运行期摘要，只读观察。',
      label: 'interpretationSummary',
      value: workspace.value.interpretationSummary ?? { summary: '暂无解释摘要' },
    },
  ]
})

async function loadWorkspace() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const livesPromise = studioState.lives.length > 0
      ? Promise.resolve(studioState.lives)
      : studioClient.getAdminLifeWorkspaces()

    const [currentWorkspace, gateway, voice, governance, lives] = await Promise.all([
      studioClient.getAdminLifeWorkspace(lifeId.value),
      studioClient.getPlatformConfigProfiles('gateway-route'),
      studioClient.getPlatformConfigProfiles('voice-expression'),
      studioClient.getPlatformConfigProfiles('governance-template'),
      livesPromise,
    ])

    workspace.value = currentWorkspace
    gatewayProfiles.value = gateway
    voiceProfiles.value = voice
    governanceProfiles.value = governance
    studioState.lives = lives
    studioState.currentLifeId = currentWorkspace.lifeId
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '运行与观察页面加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

function handleLifeChange(nextLifeId: string) {
  if (!nextLifeId || nextLifeId === lifeId.value)
    return

  void router.push(buildLifeObserverPath(nextLifeId))
}

function handleLifePickerChange(event: Event) {
  const target = event.target
  if (!(target instanceof HTMLSelectElement))
    return

  handleLifeChange(target.value)
}

function goToDetailPage() {
  void router.push(buildLifeDetailPath(lifeId.value))
}

watch(lifeId, () => {
  void loadWorkspace()
}, { immediate: true })
</script>

<template>
  <StudioShell
    :description="workspace ? '这里集中查看生命的运行期状态、治理摘要与当前语音资产。' : '正在加载运行与观察页面...'"
    :title="workspace ? `${activeLifeLabel} · 运行与观察` : '运行与观察'"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载运行与观察页面...
    </section>

    <section v-else-if="!workspace" class="panel-card empty-state">
      未能找到该生命工作区，请返回生命列表重试。
    </section>

    <div v-else class="observer-page">
      <header class="panel-card observer-toolbar">
        <div class="observer-toolbar-group observer-toolbar-life">
          <label class="toolbar-field life-picker">
            <span class="toolbar-label">当前生命</span>
            <select :value="lifeId" class="text-input toolbar-select" @change="handleLifePickerChange">
              <option v-for="life in availableLives" :key="life.lifeId" :value="life.lifeId">
                {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
              </option>
            </select>
          </label>

          <div class="observer-toolbar-copy">
            <strong>{{ activeLifeLabel }}</strong>
            <span>{{ workspace.summary }}</span>
          </div>
        </div>

        <div class="observer-toolbar-group observer-toolbar-status">
          <span :class="['status-badge', workspace.status]">{{ getStudioStatusLabel(workspace.status) }}</span>
          <span :class="['status-badge', workspace.isAvailable ? 'published' : 'archived']">{{ workspaceStatusText }}</span>
          <span class="glass-chip">最后更新 {{ updatedAtText }}</span>
          <span class="glass-chip">上次发布 {{ publishedAtText }}</span>
        </div>

        <div class="observer-toolbar-actions">
          <button class="ghost-button" @click="goToDetailPage">
            返回生命配置
          </button>
          <button class="ghost-button" @click="router.push(buildLifePreviewPath(lifeId))">
            预览
          </button>
          <button class="ghost-button" @click="router.push(buildLifeAvailabilityPath(lifeId))">
            上下线管理
          </button>
          <button class="secondary-button" @click="router.push(buildLifeVoiceAssetsPath(lifeId))">
            语音资产页
          </button>
        </div>
      </header>

      <section class="panel-card observer-overview">
        <header class="observer-section-header">
          <div>
            <p class="section-overline">Runtime Snapshot</p>
            <h3>运行概览</h3>
          </div>
        </header>

        <div class="observer-stat-grid">
          <article class="observer-stat">
            <span>人格状态</span>
            <strong>{{ getStudioPersonaStateLabel(workspace.personaState) }}</strong>
          </article>
          <article class="observer-stat">
            <span>治理风险</span>
            <strong>{{ getStudioGovernanceRiskLabel(workspace.interactionGovernance?.riskLevel) }}</strong>
          </article>
          <article class="observer-stat">
            <span>解释不确定性</span>
            <strong>{{ getStudioInterpretationUncertaintyLabel(workspace.interpretationSummary?.uncertaintyLevel) }}</strong>
          </article>
          <article class="observer-stat">
            <span>允许触发器</span>
            <strong>{{ formatTriggerText(workspace.interactionGovernance?.allowedProactiveTriggers) }}</strong>
          </article>
        </div>
      </section>

      <div class="observer-grid">
        <section class="panel-card observer-panel observer-panel-wide">
          <header class="observer-section-header">
            <div>
              <p class="section-overline">State Tree</p>
              <h3>状态树</h3>
              <p>把 personaState、interactionGovernance 与 interpretationSummary 放在一页连续观察。</p>
            </div>
          </header>

          <div class="tree-stack">
            <div v-for="tree in observerTrees" :key="tree.label" class="tree-card">
              <div class="tree-copy">
                <p class="tree-title">{{ tree.label }}</p>
                <p class="tree-desc">{{ tree.description }}</p>
              </div>
              <StudioTreeView :data="tree.value" />
            </div>
          </div>
        </section>

        <div class="observer-side">
          <section class="panel-card observer-panel">
            <header class="observer-section-header">
              <div>
                <p class="section-overline">Voice Assets</p>
                <h3>当前语音资产</h3>
                <p>这里仅展示当前激活语音包与关联平台档案，编辑动作放回生命配置页或语音资产页。</p>
              </div>
            </header>

            <div class="observer-highlight">
              <span>当前语音包</span>
              <strong>{{ activeVoicePack?.name || '未选择语音包' }}</strong>
            </div>

            <div class="observer-stat-grid compact">
              <article class="observer-stat">
                <span>Provider</span>
                <strong>{{ activeVoicePack?.provider || workspace.speechSettings.provider }}</strong>
              </article>
              <article class="observer-stat">
                <span>Voice</span>
                <strong>{{ activeVoicePack?.voiceId || workspace.speechSettings.voice }}</strong>
              </article>
              <article class="observer-stat">
                <span>资产包</span>
                <strong>{{ activeVoicePack?.assetPackageId || '未绑定' }}</strong>
              </article>
              <article class="observer-stat">
                <span>语音资产包总数</span>
                <strong>{{ workspace.voiceAssetPackages.length }}</strong>
              </article>
            </div>

            <div class="observer-inline-info">
              <span class="glass-chip">路由档案：{{ gatewayProfileLabel }}</span>
              <span class="glass-chip">表达档案：{{ voiceProfileLabel }}</span>
              <span class="glass-chip">治理模板：{{ governanceProfileLabel }}</span>
            </div>
          </section>

          <section class="panel-card observer-panel">
            <header class="observer-section-header">
              <div>
                <p class="section-overline">Governance</p>
                <h3>治理摘要</h3>
                <p>用来对照当前运行态的缓冲方式、亲密度控制与事件类型分布。</p>
              </div>
            </header>

            <div class="observer-summary-list">
              <div class="observer-summary-item">
                <span>缓冲模式</span>
                <strong>{{ getStudioGovernanceBufferLabel(workspace.interactionGovernance?.bufferMode) }}</strong>
              </div>
              <div class="observer-summary-item">
                <span>亲密度上限</span>
                <strong>{{ getStudioGovernanceIntimacyCapLabel(workspace.interactionGovernance?.intimacyCap) }}</strong>
              </div>
              <div class="observer-summary-item">
                <span>拒绝模式</span>
                <strong>{{ getStudioGovernanceRefusalModeLabel(workspace.interactionGovernance?.refusalMode) }}</strong>
              </div>
              <div class="observer-summary-item">
                <span>抑制触发器</span>
                <strong>{{ formatTriggerText(workspace.interactionGovernance?.suppressedProactiveTriggers) }}</strong>
              </div>
              <div class="observer-summary-item">
                <span>事件类型</span>
                <strong>{{ formatListText(workspace.interactionGovernance?.eventTypes) }}</strong>
              </div>
            </div>
          </section>
        </div>
      </div>

      <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
    </div>
  </StudioShell>
</template>

<style scoped>
.observer-page {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 24px;
  min-height: 0;
  overflow: hidden;
}

.section-overline,
.toolbar-label {
  color: rgba(79, 70, 229, 0.8);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  margin: 0;
  text-transform: uppercase;
}

.observer-toolbar {
  align-items: center;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: space-between;
  padding: 20px 24px;
}

.observer-toolbar-group {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}

.observer-toolbar-life {
  flex: 1 1 420px;
}

.toolbar-field {
  align-items: center;
  display: flex;
  gap: 12px;
  min-width: 0;
}

.life-picker {
  flex: 0 1 340px;
}

.toolbar-select {
  min-width: 220px;
}

.observer-toolbar-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.observer-toolbar-copy strong {
  color: var(--studio-text);
  font-size: 1.02rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.observer-toolbar-copy span {
  color: var(--studio-text-soft);
  font-size: 0.9rem;
  line-height: 1.6;
}

.observer-toolbar-status,
.observer-inline-info {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.observer-toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-left: auto;
}

.glass-chip {
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 999px;
  color: var(--studio-text-soft);
  font-size: 0.84rem;
  padding: 8px 14px;
}

.observer-overview,
.observer-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.observer-section-header {
  align-items: flex-start;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.observer-section-header h3 {
  color: var(--studio-text);
  font-size: 1.6rem;
  font-weight: 560;
  letter-spacing: -0.03em;
  margin: 0;
}

.observer-section-header p {
  color: var(--studio-text-soft);
  line-height: 1.7;
  margin: 8px 0 0;
}

.observer-grid {
  display: grid;
  flex: 1;
  gap: 24px;
  grid-template-columns: minmax(0, 1.35fr) minmax(320px, 0.9fr);
  min-height: 0;
}

.observer-panel-wide,
.observer-side {
  min-height: 0;
}

.observer-panel-wide {
  overflow: hidden;
}

.observer-side {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.tree-stack,
.observer-summary-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tree-stack {
  min-height: 0;
  overflow: auto;
  padding-right: 0.15rem;
}

.tree-card,
.observer-stat,
.observer-summary-item,
.observer-highlight {
  background: rgba(255, 255, 255, 0.44);
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}

.tree-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tree-title,
.observer-stat span,
.observer-summary-item span,
.observer-highlight span {
  color: var(--studio-text-faint);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.tree-desc {
  color: var(--studio-text-soft);
  line-height: 1.65;
  margin: 0;
}

.observer-stat strong,
.observer-summary-item strong,
.observer-highlight strong {
  color: var(--studio-text);
  font-size: 0.98rem;
  font-weight: 620;
}

.observer-stat-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.observer-stat-grid.compact {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 1180px) {
  .observer-toolbar {
    align-items: flex-start;
  }

  .observer-toolbar-actions {
    margin-left: 0;
  }

  .observer-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .observer-page,
  .observer-grid,
  .observer-panel-wide,
  .observer-side,
  .tree-stack {
    min-height: auto;
    overflow: visible;
  }

  .observer-stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .observer-toolbar,
  .observer-overview,
  .observer-panel {
    padding: 20px;
  }

  .toolbar-field,
  .observer-section-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .life-picker,
  .toolbar-select,
  .observer-stat-grid,
  .observer-stat-grid.compact {
    width: 100%;
  }

  .observer-stat-grid,
  .observer-stat-grid.compact {
    grid-template-columns: 1fr;
  }
}
</style>
