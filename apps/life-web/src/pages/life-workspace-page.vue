<script setup lang="ts">
import type { UpdateLifeRecordInput } from '@digital-life-capsule/life-core'
import type { CreatePrivateMemoryEntryInput } from '@digital-life-capsule/life-memory'

import type { CreateLifeFormSubmitPayload } from '@/features/m1-life-workspace/life-create-form.vue'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, onMounted, shallowRef } from 'vue'

import LifeContextPanel from '@/features/m1-life-workspace/life-context-panel.vue'
import LifeListPanel from '@/features/m1-life-workspace/life-list-panel.vue'
import SessionListPanel from '@/features/m1-life-workspace/session-list-panel.vue'
import TemporarySessionPanel from '@/features/m1-life-workspace/temporary-session-panel.vue'
import { useM1LifeWorkspaceStore } from '@/features/m1-life-workspace/use-m1-life-workspace-store'

const AiriImportForm = defineAsyncComponent(() => import('@/features/m1-life-workspace/airi-import-form.vue'))
const LifeCreateForm = defineAsyncComponent(() => import('@/features/m1-life-workspace/life-create-form.vue'))
const LifePersonaPanel = defineAsyncComponent(() => import('@/features/m1-life-workspace/life-persona-panel.vue'))
const MemoryPanel = defineAsyncComponent(() => import('@/features/m1-life-workspace/memory-panel.vue'))
const WorkspaceModal = defineAsyncComponent(() => import('@/features/m1-life-workspace/workspace-modal.vue'))

type MemorySubmitPayload = Omit<CreatePrivateMemoryEntryInput, 'lifeId'>
type WorkspaceOverlay = 'create' | 'import' | 'memory' | 'persona' | null

const store = useM1LifeWorkspaceStore()

const {
  activeSession,
  activeSessionId,
  errorMessage,
  isHydrating,
  isRequestingReply,
  lastAssistantStreamResult,
  lifeRecords,
  latestRecallCandidates,
  latestRecallQuery,
  latestRecallReport,
  proactiveSchedulerLastTickAt,
  recentRecallReports,
  selectedLife,
  selectedLifeId,
  selectedLifeLatestPersonaRegression,
  selectedLifePersonaRegressionTrend,
  selectedLifeMemoryEntries,
  selectedLifeMemoryProfile,
  selectedLifeProactiveTasks,
  selectedLifeMemoryTimeline,
  selectedLifeRelationshipEvents,
  selectedLifeRelationshipState,
  selectedLifeSessions,
  selectedWorkspace,
  statusMessage,
} = storeToRefs(store)

const activeOverlay = shallowRef<WorkspaceOverlay>(null)

const lifeEntryDisabled = computed(() => false)
const sessionListDisabled = computed(() => isRequestingReply.value)
const personaDisabled = computed(() => isHydrating.value || !selectedLife.value)
const memoryDisabled = computed(() => isHydrating.value || !selectedLife.value)
const sessionPanelDisabled = computed(() => isRequestingReply.value)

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
}

function closeOverlay() {
  activeOverlay.value = null
}

function setActionError(failureStatus: string, error: unknown) {
  store.setActionError(failureStatus, error)
}

function handleSelectLife(lifeId: string) {
  store.selectLife(lifeId)
}

function handleSelectSession(sessionId: string) {
  store.selectSession(sessionId)
}

async function handleCreateManualLife(payload: CreateLifeFormSubmitPayload) {
  try {
    await store.createManualLife(payload)
    closeOverlay()
  }
  catch (error) {
    setActionError('创建生命失败，请检查填写内容。', error)
  }
}

async function handleImportAiriBaseProfile(raw: string) {
  try {
    await store.importAiriBaseProfile(raw)
    closeOverlay()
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

async function handleStartTemporarySession() {
  try {
    await store.startTemporarySession()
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
    <section :class="['mx-auto grid max-w-[1600px] items-stretch gap-4 xl:h-[calc(100vh-2rem)] xl:min-h-0 xl:grid-cols-[15rem_minmax(0,1fr)_19rem]']">
      <aside :class="['flex min-h-0 flex-col gap-3 xl:h-full xl:max-h-full xl:overflow-hidden']">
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
          :recall-candidates="latestRecallCandidates"
          :recall-query="latestRecallQuery"
          :selected-life-name="selectedLife?.displayName ?? null"
          @send="handleSendTemporaryMessage"
          @start="handleStartTemporarySession"
        />
      </section>

      <aside :class="['min-h-0 xl:block xl:h-full xl:max-h-full xl:overflow-hidden']">
        <LifeContextPanel
          :error-message="errorMessage"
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
          :persona-regression-trend="selectedLifePersonaRegressionTrend"
          :selected-life="selectedLife"
          :selected-workspace="selectedWorkspace"
          :status-message="statusMessage"
          @open-memory="openOverlay('memory')"
          @open-persona="openOverlay('persona')"
        />
      </aside>
    </section>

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
        :disabled="personaDisabled"
        :selected-life="selectedLife"
        @submit="handleUpdateSelectedLifeProfile"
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
