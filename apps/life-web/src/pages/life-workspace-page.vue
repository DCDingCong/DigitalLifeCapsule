<script setup lang="ts">
import type { UpdateLifeRecordInput } from '@digital-life-capsule/life-core'
import type { CreatePrivateMemoryEntryInput } from '@digital-life-capsule/life-memory'

import type { CreateLifeFormSubmitPayload } from '@/features/m1-life-workspace/life-create-form.vue'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, onMounted, shallowRef } from 'vue'

import LifeContextPanel from '@/features/m1-life-workspace/life-context-panel.vue'
import LifeListPanel from '@/features/m1-life-workspace/life-list-panel.vue'
import { formatPersonaStateLabel } from '@/features/m1-life-workspace/persona-state-display'
import SessionListPanel from '@/features/m1-life-workspace/session-list-panel.vue'
import TemporarySessionPanel from '@/features/m1-life-workspace/temporary-session-panel.vue'
import { useM1LifeWorkspaceStore } from '@/features/m1-life-workspace/use-m1-life-workspace-store'
import {
  countPendingWorkspaceProactiveTasks,
  resolveWorkspaceRelationshipStageLabel,
} from '@/features/m1-life-workspace/workspace-presentation'

const AiriImportForm = defineAsyncComponent(() => import('@/features/m1-life-workspace/airi-import-form.vue'))
const LifeCreateForm = defineAsyncComponent(() => import('@/features/m1-life-workspace/life-create-form.vue'))
const LifePersonaPanel = defineAsyncComponent(() => import('@/features/m1-life-workspace/life-persona-panel.vue'))
const MemoryPanel = defineAsyncComponent(() => import('@/features/m1-life-workspace/memory-panel.vue'))
const WorkspaceModal = defineAsyncComponent(() => import('@/features/m1-life-workspace/workspace-modal.vue'))

type MemorySubmitPayload = Omit<CreatePrivateMemoryEntryInput, 'lifeId'>
type MobilePanel = 'context' | 'nav' | null
type WorkspaceOverlay = 'create' | 'import' | 'memory' | 'persona' | null

const store = useM1LifeWorkspaceStore()

const {
  activeSession,
  activeSessionId,
  availableSpeechVoiceOptions,
  errorMessage,
  isHydrating,
  isRequestingReply,
  isRefreshingSpeechVoiceOptions,
  lastAssistantStreamResult,
  lifeRecords,
  latestRecallCandidates,
  latestRecallQuery,
  latestRecallReport,
  proactiveSchedulerLastTickAt,
  isSpeechPlaybackAvailable,
  recentRecallReports,
  selectedLife,
  selectedLifeActiveVoicePack,
  selectedLifeId,
  selectedLifeInteractionGovernanceLongTermReport,
  selectedLifeLatestPersonaRegression,
  selectedLifeMemoryEntries,
  selectedLifeMemoryProfile,
  selectedLifeMemoryTimeline,
  selectedLifePersonaLongTermReport,
  selectedLifePersonaRegressionTrend,
  selectedLifeProactiveTasks,
  selectedLifeRelationshipEvents,
  selectedLifeRelationshipState,
  selectedLifeSessions,
  selectedLifeUserInteractionBaseline,
  selectedLifeVoiceAssetPackageDetails,
  selectedLifeVoicePacks,
  selectedWorkspace,
  speechVoiceDiscoveryCapability,
  speechVoiceOptionError,
  speechPlaybackStatus,
  speechPlaybackTargetId,
  statusMessage,
} = storeToRefs(store)

const activeOverlay = shallowRef<WorkspaceOverlay>(null)
const mobilePanel = shallowRef<MobilePanel>(null)

const lifeEntryDisabled = computed(() => false)
const sessionListDisabled = computed(() => isRequestingReply.value)
const personaDisabled = computed(() => isHydrating.value || !selectedLife.value)
const memoryDisabled = computed(() => isHydrating.value || !selectedLife.value)
const sessionPanelDisabled = computed(() => isRequestingReply.value)
const selectedLifePersonaStateLabel = computed(() =>
  selectedLife.value ? formatPersonaStateLabel(selectedLife.value.personaState) : null,
)
const selectedRelationshipStageLabel = computed(() =>
  resolveWorkspaceRelationshipStageLabel(selectedLifeRelationshipState.value?.stage),
)
const pendingProactiveCount = computed(() =>
  countPendingWorkspaceProactiveTasks(selectedLifeProactiveTasks.value),
)

const overlays = {
  create: {
    subtitle: '先完成最小人格底稿，再直接进入默认会话。创建不是主舞台，所以它应该停留在弹层里。',
    title: '创建生命',
  },
  import: {
    subtitle: '这里先承接最小 AIRI 导入链路，只处理当前阶段真正需要的基础字段。',
    title: '导入 AIRI 基础档案',
  },
  memory: {
    subtitle: '记忆系统继续保留完整编辑能力，但不再常驻主画布。',
    title: '管理记忆',
  },
  persona: {
    subtitle: '人格档案继续可编辑，但它现在退到辅助层，通过弹层进入。',
    title: '编辑人格档案',
  },
} as const

function openOverlay(overlay: Exclude<WorkspaceOverlay, null>) {
  activeOverlay.value = overlay
  closeMobilePanel()
}

function closeOverlay() {
  activeOverlay.value = null
}

function openMobilePanel(panel: Exclude<MobilePanel, null>) {
  mobilePanel.value = panel
}

function closeMobilePanel() {
  mobilePanel.value = null
}

function setActionError(failureStatus: string, error: unknown) {
  store.setActionError(failureStatus, error)
}

function handleSelectLife(lifeId: string) {
  store.selectLife(lifeId)
  closeMobilePanel()
}

function handleSelectSession(sessionId: string) {
  store.selectSession(sessionId)
  closeMobilePanel()
}

async function handleCreateManualLife(payload: CreateLifeFormSubmitPayload) {
  try {
    await store.createManualLife(payload)
    closeOverlay()
    closeMobilePanel()
  }
  catch (error) {
    setActionError('创建生命失败，请检查填写内容。', error)
  }
}

async function handleImportAiriBaseProfile(raw: string) {
  try {
    await store.importAiriBaseProfile(raw)
    closeOverlay()
    closeMobilePanel()
  }
  catch (error) {
    setActionError('导入 AIRI 基础档案失败，请检查输入内容。', error)
  }
}

async function handleUpdateSelectedLifeProfile(payload: UpdateLifeRecordInput) {
  try {
    await store.updateSelectedLifeProfile(payload)
    closeOverlay()
  }
  catch (error) {
    setActionError('更新人格档案失败，请检查填写内容。', error)
  }
}

async function handleActivateVoicePack(voicePackId: string) {
  try {
    await store.activateSelectedLifeVoicePack(voicePackId)
  }
  catch (error) {
    setActionError('切换语音包失败，请检查当前生命和语音包状态。', error)
  }
}

async function handleCreateVoicePack(payload: {
  description?: string
  language?: string
  model: string
  name: string
  previewText?: string
  rate: number
  sourceType: 'provider-reference'
  voiceId: string
}) {
  try {
    await store.createSelectedLifeVoicePack(payload)
  }
  catch (error) {
    setActionError('引用语音失败，请检查当前 provider 配置。', error)
  }
}

async function handlePreviewVoicePack(voicePackId: string) {
  try {
    await store.previewSelectedLifeVoicePack(voicePackId)
  }
  catch (error) {
    setActionError('语音包试听失败，请检查语音模型配置。', error)
  }
}

async function handlePreviewVoiceReference(payload: {
  model: string
  previewText: string
  rate: number
  targetId: string
  voiceId: string
}) {
  try {
    await store.previewSelectedLifeVoiceReference(payload)
  }
  catch (error) {
    setActionError('Provider 声音试听失败，请检查语音模型配置。', error)
  }
}

async function handleCreateSampleVoicePack(payload: {
  audioData: ArrayBuffer
  description?: string
  fileName: string
  language?: string
  mimeType: string
  model: string
  name: string
  previewText?: string
  rate: number
  sizeBytes: number
  voiceId: string
}) {
  try {
    await store.createSelectedLifeSampleVoicePack(payload)
  }
  catch (error) {
    setActionError('导入样本语音包失败，请检查音频文件和当前 provider 配置。', error)
  }
}

async function handleCreateLocalAssetVoicePack(payload: {
  assets: Array<{
    audioData: ArrayBuffer
    fileName: string
    mimeType: string
    sizeBytes: number
  }>
  description?: string
  language?: string
  model: string
  name: string
  previewText?: string
  rate: number
  voiceId: string
}) {
  try {
    await store.createSelectedLifeLocalAssetVoicePack(payload)
  }
  catch (error) {
    setActionError('导入本地资产包失败，请检查音频文件和当前 provider 配置。', error)
  }
}

async function handleImportFinishedVoicePack(payload: {
  fileName: string
  rawText: string
}) {
  try {
    await store.importSelectedLifeFinishedVoicePack(payload)
  }
  catch (error) {
    setActionError('导入成品语音包失败，请检查 JSON 包格式。', error)
  }
}

async function handleExportVoicePack(voicePackId: string) {
  try {
    const exported = await store.exportSelectedLifeVoicePack(voicePackId)
    const blob = new Blob([exported.rawText], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = exported.fileName
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }
  catch (error) {
    setActionError('导出语音包失败，请检查当前生命和语音资产状态。', error)
  }
}

async function handleRefreshVoiceOptions() {
  try {
    await store.refreshSpeechVoiceOptions()
  }
  catch (error) {
    setActionError('刷新 provider voice 列表失败。', error)
  }
}

async function handlePreviewVoiceAssetPackage(assetPackageId: string) {
  try {
    await store.previewSelectedLifeVoiceAssetPackage(assetPackageId)
  }
  catch (error) {
    setActionError('整包试听失败，请检查本地音频资产和播放环境。', error)
  }
}

async function handlePreviewVoiceSample(sampleId: string) {
  try {
    await store.previewSelectedLifeVoiceSample(sampleId)
  }
  catch (error) {
    setActionError('音频资产试听失败，请检查本地音频资产和播放环境。', error)
  }
}

async function handleRemoveVoicePack(voicePackId: string) {
  try {
    await store.removeSelectedLifeVoicePack(voicePackId)
  }
  catch (error) {
    setActionError('删除语音包失败，请检查当前生命和语音包状态。', error)
  }
}

async function handleRemoveVoiceSample(sampleId: string) {
  try {
    await store.removeSelectedLifeVoiceSample(sampleId)
  }
  catch (error) {
    setActionError('删除音频资产失败，请检查当前语音包和资产状态。', error)
  }
}

async function handleSetVoicePackPrimarySample(payload: {
  sampleId: string
  voicePackId: string
}) {
  try {
    await store.setSelectedLifeVoicePackPrimarySample(payload)
  }
  catch (error) {
    setActionError('切换主预览资产失败，请检查当前语音包和资产状态。', error)
  }
}

async function handleUpdateVoiceAssetPackage(payload: {
  assetPackageId: string
  description?: string
  name?: string
}) {
  try {
    await store.updateSelectedLifeVoiceAssetPackage(payload)
  }
  catch (error) {
    setActionError('更新资产包失败，请检查当前语音包和资产状态。', error)
  }
}

async function handleUpdateVoiceSample(payload: {
  fileName?: string
  sampleId: string
}) {
  try {
    await store.updateSelectedLifeVoiceSample(payload)
  }
  catch (error) {
    setActionError('更新音频资产失败，请检查当前语音包和资产状态。', error)
  }
}

async function handleUpdateVoicePack(payload: {
  description?: string
  name?: string
  previewText?: string
  voicePackId: string
}) {
  try {
    await store.updateSelectedLifeVoicePack(payload)
  }
  catch (error) {
    setActionError('更新语音包失败，请检查当前生命和语音包状态。', error)
  }
}

async function handleMoveVoicePack(payload: {
  direction: 'down' | 'up'
  voicePackId: string
}) {
  try {
    await store.moveSelectedLifeVoicePack(payload)
  }
  catch (error) {
    setActionError('调整语音包顺序失败，请检查当前生命和语音包状态。', error)
  }
}

async function handleApplyPersonaCorrection() {
  try {
    await store.applySelectedLifePersonaCorrection()
    openOverlay('persona')
  }
  catch (error) {
    setActionError('应用人格纠偏失败，请先检查当前趋势和人格档案。', error)
  }
}

async function handleStartTemporarySession() {
  try {
    await store.startTemporarySession()
    closeMobilePanel()
  }
  catch (error) {
    setActionError('创建会话失败。', error)
  }
}

async function handleDeleteTemporarySession(sessionId: string) {
  try {
    await store.deleteTemporarySession(sessionId)
  }
  catch (error) {
    setActionError('删除会话失败。', error)
  }
}

async function handleSendTemporaryMessage(content: string) {
  try {
    await store.sendTemporaryMessage(content)
  }
  catch (error) {
    setActionError('发送消息失败。', error)
  }
}

async function handlePlayAssistantSpeech(groupId: string) {
  try {
    await store.playAssistantSpeech(groupId)
  }
  catch (error) {
    setActionError('语音播放失败，请检查语音模型配置。', error)
  }
}

function handleStopAssistantSpeech() {
  store.stopAssistantSpeechPlayback()
}

function handleStopVoicePreview() {
  store.stopAssistantSpeechPlayback()
}

async function handleAddPrivateMemory(payload: MemorySubmitPayload) {
  try {
    await store.addPrivateMemory(payload)
  }
  catch (error) {
    setActionError('写入私有记忆失败。', error)
  }
}

onMounted(() => {
  void store.hydrate()
})
</script>

<template>
  <main
    :class="[
      'min-h-screen bg-[radial-gradient(circle_at_top,_rgba(8,145,178,0.1),_transparent_32%),linear-gradient(180deg,_#f8fafc_0%,_#eef6ff_36%,_#f8fafc_100%)] px-4 py-4 text-slate-950 dark:bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.1),_transparent_28%),linear-gradient(180deg,_#020617_0%,_#0f172a_42%,_#020617_100%)] dark:text-slate-50 sm:px-5 xl:px-6',
    ]"
  >
    <section
      :class="['mx-auto mb-3 flex items-center justify-between gap-3 rounded-6 border border-slate-200 bg-white/88 px-4 py-3 shadow-sm backdrop-blur-sm xl:hidden dark:border-slate-800 dark:bg-slate-950/82']"
    >
      <button
        :class="['inline-flex items-center justify-center rounded-4 border border-slate-300 px-3 py-1.75 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
        type="button"
        @click="openMobilePanel('nav')"
      >
        导航
      </button>

      <div :class="['min-w-0 flex-1 text-center']">
        <p :class="['truncate text-sm font-semibold text-slate-900 dark:text-slate-100']">
          {{ selectedLife?.displayName || '单生命工作台' }}
        </p>
        <p :class="['truncate text-[11px] leading-5 text-slate-500 dark:text-slate-400']">
          {{ selectedLifePersonaStateLabel ? `${selectedRelationshipStageLabel} · ${selectedLifePersonaStateLabel}` : activeSession?.title || statusMessage || '会话是主视图，其它能力退到辅助层。' }}
        </p>
      </div>

      <button
        :class="['inline-flex items-center justify-center rounded-4 border border-slate-300 px-3 py-1.75 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
        :disabled="!selectedLife"
        type="button"
        @click="openMobilePanel('context')"
      >
        上下文
      </button>
    </section>

    <section :class="['mx-auto grid max-w-[1600px] items-stretch gap-4 xl:h-[calc(100vh-2rem)] xl:min-h-0 xl:grid-cols-[15rem_minmax(0,1fr)_19rem]']">
      <aside :class="['hidden min-h-0 flex-col gap-3 xl:flex xl:h-full xl:max-h-full xl:overflow-hidden']">
        <LifeListPanel
          :disabled="lifeEntryDisabled"
          :life-records="lifeRecords"
          :selected-life-id="selectedLifeId"
          @create="openOverlay('create')"
          @import="openOverlay('import')"
          @select="handleSelectLife"
        />

        <SessionListPanel
          :active-session-id="activeSessionId"
          :disabled="sessionListDisabled"
          :selected-life-name="selectedLife?.displayName ?? null"
          :sessions="selectedLifeSessions"
          @delete="handleDeleteTemporarySession"
          @select="handleSelectSession"
          @start="handleStartTemporarySession"
        />
      </aside>

      <section :class="['min-h-0 xl:h-full']">
        <TemporarySessionPanel
          :active-session="activeSession"
          :disabled="sessionPanelDisabled"
          :pending-proactive-count="pendingProactiveCount"
          :persona-state-label="selectedLifePersonaStateLabel"
          :recall-candidates="latestRecallCandidates"
          :recall-query="latestRecallQuery"
          :relationship-stage="selectedLifeRelationshipState?.stage ?? null"
          :selected-life-name="selectedLife?.displayName ?? null"
          :speech-playback-available="isSpeechPlaybackAvailable"
          :speech-playback-status="speechPlaybackStatus"
          :speech-playback-target-id="speechPlaybackTargetId"
          @open-context="openMobilePanel('context')"
          @play-speech="handlePlayAssistantSpeech"
          @send="handleSendTemporaryMessage"
          @start="handleStartTemporarySession"
          @stop-speech="handleStopAssistantSpeech"
        />
      </section>

      <aside :class="['hidden min-h-0 xl:block xl:h-full xl:max-h-full xl:overflow-hidden']">
        <LifeContextPanel
          :error-message="errorMessage"
          :interaction-governance-long-term-report="selectedLifeInteractionGovernanceLongTermReport"
          :memory-profile="selectedLifeMemoryProfile"
          :last-assistant-stream-result="lastAssistantStreamResult"
          :proactive-scheduler-last-tick-at="proactiveSchedulerLastTickAt"
          :proactive-tasks="selectedLifeProactiveTasks"
          :recall-candidates="latestRecallCandidates"
          :recall-query="latestRecallQuery"
          :recall-report="latestRecallReport"
          :recall-reports="recentRecallReports"
          :relationship-events="selectedLifeRelationshipEvents"
          :relationship-state="selectedLifeRelationshipState"
          :latest-persona-regression="selectedLifeLatestPersonaRegression"
          :persona-long-term-report="selectedLifePersonaLongTermReport"
          :persona-regression-trend="selectedLifePersonaRegressionTrend"
          :selected-life="selectedLife"
          :selected-life-user-interaction-baseline="selectedLifeUserInteractionBaseline"
          :selected-workspace="selectedWorkspace"
          :status-message="statusMessage"
          @apply-persona-correction="handleApplyPersonaCorrection"
          @open-memory="openOverlay('memory')"
          @open-persona="openOverlay('persona')"
        />
      </aside>
    </section>

    <div
      v-if="mobilePanel"
      :class="['fixed inset-0 z-40 bg-slate-950/45 xl:hidden']"
      @click.self="closeMobilePanel"
    >
      <section
        v-if="mobilePanel === 'nav'"
        :class="['absolute inset-y-0 left-0 flex w-full max-w-[23rem] flex-col gap-3 overflow-y-auto bg-white px-4 py-4 shadow-[0_24px_60px_rgba(15,23,42,0.22)] dark:bg-slate-950']"
      >
        <div :class="['flex items-center justify-between gap-3']">
          <div>
            <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
              Navigation
            </p>
            <p :class="['mt-1 text-sm text-slate-700 dark:text-slate-300']">
              当前生命和会话切换都放在这里。
            </p>
          </div>
          <button
            :class="['inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
            type="button"
            @click="closeMobilePanel"
          >
            ×
          </button>
        </div>

        <LifeListPanel
          :disabled="lifeEntryDisabled"
          :life-records="lifeRecords"
          :selected-life-id="selectedLifeId"
          @create="openOverlay('create')"
          @import="openOverlay('import')"
          @select="handleSelectLife"
        />

        <SessionListPanel
          :active-session-id="activeSessionId"
          :disabled="sessionListDisabled"
          :selected-life-name="selectedLife?.displayName ?? null"
          :sessions="selectedLifeSessions"
          @delete="handleDeleteTemporarySession"
          @select="handleSelectSession"
          @start="handleStartTemporarySession"
        />
      </section>

      <section
        v-else
        :class="['absolute inset-y-0 right-0 flex w-full max-w-[26rem] flex-col bg-white px-4 py-4 shadow-[-24px_0_60px_rgba(15,23,42,0.22)] dark:bg-slate-950']"
      >
        <div :class="['mb-3 flex items-center justify-between gap-3']">
          <div>
            <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
              Context
            </p>
            <p :class="['mt-1 text-sm text-slate-700 dark:text-slate-300']">
              这里保留人格、记忆、关系和主动调度的辅助视图。
            </p>
          </div>
          <button
            :class="['inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
            type="button"
            @click="closeMobilePanel"
          >
            ×
          </button>
        </div>

        <div :class="['min-h-0 flex-1']">
          <LifeContextPanel
            :error-message="errorMessage"
            :interaction-governance-long-term-report="selectedLifeInteractionGovernanceLongTermReport"
            :memory-profile="selectedLifeMemoryProfile"
            :last-assistant-stream-result="lastAssistantStreamResult"
            :latest-persona-regression="selectedLifeLatestPersonaRegression"
            :persona-long-term-report="selectedLifePersonaLongTermReport"
            :persona-regression-trend="selectedLifePersonaRegressionTrend"
            :proactive-scheduler-last-tick-at="proactiveSchedulerLastTickAt"
            :proactive-tasks="selectedLifeProactiveTasks"
            :recall-candidates="latestRecallCandidates"
            :recall-query="latestRecallQuery"
            :recall-report="latestRecallReport"
            :recall-reports="recentRecallReports"
            :relationship-events="selectedLifeRelationshipEvents"
            :relationship-state="selectedLifeRelationshipState"
            :selected-life="selectedLife"
            :selected-life-user-interaction-baseline="selectedLifeUserInteractionBaseline"
            :selected-workspace="selectedWorkspace"
            :status-message="statusMessage"
            @apply-persona-correction="handleApplyPersonaCorrection"
            @open-memory="openOverlay('memory')"
            @open-persona="openOverlay('persona')"
          />
        </div>
      </section>
    </div>

    <WorkspaceModal
      v-if="activeOverlay"
      :subtitle="overlays[activeOverlay].subtitle"
      :title="overlays[activeOverlay].title"
      @close="closeOverlay"
    >
      <LifeCreateForm
        v-if="activeOverlay === 'create'"
        :disabled="lifeEntryDisabled"
        @submit="handleCreateManualLife"
      />

      <AiriImportForm
        v-else-if="activeOverlay === 'import'"
        :disabled="lifeEntryDisabled"
        @submit="handleImportAiriBaseProfile"
      />

      <LifePersonaPanel
        v-else-if="activeOverlay === 'persona'"
        :active-voice-pack-id="selectedLifeActiveVoicePack?.voicePackId ?? selectedLife?.activeVoicePackId ?? null"
        :available-voice-options="availableSpeechVoiceOptions"
        :disabled="personaDisabled"
        :is-refreshing-voice-options="isRefreshingSpeechVoiceOptions"
        :selected-life="selectedLife"
        :speech-playback-available="isSpeechPlaybackAvailable"
        :speech-playback-status="speechPlaybackStatus"
        :speech-playback-target-id="speechPlaybackTargetId"
        :speech-voice-discovery-capability="speechVoiceDiscoveryCapability"
        :speech-voice-option-error="speechVoiceOptionError"
        :voice-asset-packages="selectedLifeVoiceAssetPackageDetails"
        :voice-packs="selectedLifeVoicePacks"
        @activate-voice-pack="handleActivateVoicePack"
        @create-local-asset-voice-pack="handleCreateLocalAssetVoicePack"
        @create-sample-voice-pack="handleCreateSampleVoicePack"
        @create-voice-pack="handleCreateVoicePack"
        @export-voice-pack="handleExportVoicePack"
        @import-finished-voice-pack="handleImportFinishedVoicePack"
        @preview-voice-asset-package="handlePreviewVoiceAssetPackage"
        @preview-voice-pack="handlePreviewVoicePack"
        @preview-voice-reference="handlePreviewVoiceReference"
        @preview-voice-sample="handlePreviewVoiceSample"
        @refresh-voice-options="handleRefreshVoiceOptions"
        @move-voice-pack="handleMoveVoicePack"
        @remove-voice-pack="handleRemoveVoicePack"
        @remove-voice-sample="handleRemoveVoiceSample"
        @set-voice-pack-primary-sample="handleSetVoicePackPrimarySample"
        @stop-voice-preview="handleStopVoicePreview"
        @submit="handleUpdateSelectedLifeProfile"
        @update-voice-asset-package="handleUpdateVoiceAssetPackage"
        @update-voice-sample="handleUpdateVoiceSample"
        @update-voice-pack="handleUpdateVoicePack"
      />

      <MemoryPanel
        v-else-if="activeOverlay === 'memory'"
        :disabled="memoryDisabled"
        :entries="selectedLifeMemoryEntries"
        :profile="selectedLifeMemoryProfile"
        :timeline="selectedLifeMemoryTimeline"
        @submit="handleAddPrivateMemory"
      />
    </WorkspaceModal>
  </main>
</template>
