<script setup lang="ts">
import type { LifeRecord, ProactiveInteractionTaskRecord, WorkspaceRecord } from '@digital-life-capsule/life-core'
import type { LifeMemoryProfile, MemoryRecallCandidate } from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRecord,
  RelationshipReplyGuidance,
  RelationshipStage,
  RelationshipStageExplanation,
  RelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'
import type { M1ArkAssistantStreamResult } from './m1-ark-client'

import {
  describeRelationshipEventImpact,
  explainRelationshipStage,
  resolveRelationshipReplyGuidance,
} from '@digital-life-capsule/life-relationship'
import { computed, shallowRef } from 'vue'

import {
  resolveProactiveTaskStatusLabel,
  resolveProactiveTriggerLabel,
} from './m1-proactive-scheduler'
import { formatPersonaStateLabel } from './persona-state-display'

type ContextTab = 'memory' | 'overview' | 'persona'

interface Props {
  errorMessage?: null | string
  lastAssistantStreamResult?: M1ArkAssistantStreamResult | null
  memoryProfile: LifeMemoryProfile | null
  proactiveSchedulerLastTickAt?: null | string
  proactiveTasks?: ProactiveInteractionTaskRecord[]
  recallCandidates?: MemoryRecallCandidate[]
  recallQuery?: string
  relationshipEvents?: RelationshipEventRecord[]
  relationshipState?: RelationshipStateRecord | null
  selectedLife: LifeRecord | null
  selectedWorkspace: WorkspaceRecord | null
  statusMessage?: string
}

const props = withDefaults(defineProps<Props>(), {
  errorMessage: null,
  lastAssistantStreamResult: null,
  proactiveSchedulerLastTickAt: null,
  proactiveTasks: () => [],
  recallCandidates: () => [],
  recallQuery: '',
  relationshipEvents: () => [],
  relationshipState: null,
  statusMessage: '',
})

const emit = defineEmits<{
  openMemory: []
  openPersona: []
}>()

const activeTab = shallowRef<ContextTab>('overview')

const tabs: Array<{ label: string, value: ContextTab }> = [
  { label: '概览', value: 'overview' },
  { label: '人格', value: 'persona' },
  { label: '记忆', value: 'memory' },
]

const relationshipStageLabels: Record<RelationshipStage, string> = {
  stranger: '陌生',
  familiar: '熟悉中',
  bonding: '升温中',
  close: '亲近',
  strained: '紧张',
  repairing: '修复中',
}

const currentTraits = computed(() => props.selectedLife?.persona.coreTraits.slice(0, 3) ?? [])
const currentAnchors = computed(() => props.selectedLife?.persona.valueAnchors.slice(0, 3) ?? [])
const visibleRecallCandidates = computed(() => props.recallCandidates.slice(0, 3))
const visibleProactiveTasks = computed(() => props.proactiveTasks.slice(0, 3))
const recentRelationshipEvents = computed(() => props.relationshipEvents.slice(0, 3))
const relationshipStageExplanation = computed<RelationshipStageExplanation>(() =>
  explainRelationshipStage(props.relationshipState, props.relationshipEvents),
)
const relationshipReplyGuidance = computed<RelationshipReplyGuidance>(() =>
  resolveRelationshipReplyGuidance(props.relationshipState, props.relationshipEvents),
)
const relationshipStageLabel = computed(() => {
  if (!props.relationshipState) {
    return '建立中'
  }

  return relationshipStageLabels[props.relationshipState.stage]
})

function formatTimestamp(value: null | string | undefined): string {
  if (!value) {
    return '暂无'
  }

  return new Date(value).toLocaleString('zh-CN', {
    hour12: false,
  })
}

function resolveStreamStatusLabel(result: M1ArkAssistantStreamResult | null): string {
  if (!result) {
    return '暂无'
  }

  return result.status === 'completed' ? '已完成' : '已中断'
}
</script>

<template>
  <section :class="['flex h-full max-h-full min-h-[30rem] flex-col overflow-hidden rounded-7 border border-slate-200 bg-white/92 shadow-sm xl:min-h-0 dark:border-slate-800 dark:bg-slate-950/85']">
    <header :class="['border-b border-slate-200 px-4 py-3 dark:border-slate-800']">
      <div :class="['flex flex-col gap-1']">
        <p :class="['text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400']">
          Context
        </p>
        <h2 :class="['text-base font-semibold text-slate-950 dark:text-slate-50']">
          {{ selectedLife?.displayName || '当前上下文' }}
        </h2>
        <p :class="['text-xs leading-5 text-slate-600 dark:text-slate-300']">
          {{ statusMessage || '这里用来确认当前生命、人格、记忆和关系状态。' }}
        </p>
      </div>
    </header>

    <div :class="['grid grid-cols-3 gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800']">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        :class="[
          'rounded-4 border px-2.5 py-1.5 text-sm font-medium transition focus-visible:outline-none',
          activeTab === tab.value
            ? 'border-cyan-300 bg-cyan-600 text-white shadow-sm shadow-cyan-900/10'
            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800',
        ]"
        type="button"
        @click="activeTab = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <div :class="['min-h-0 flex-1 overflow-y-auto px-4 py-3']">
      <div
        v-if="activeTab === 'overview'"
        :class="['grid gap-3']"
      >
        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            当前生命
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
            {{ selectedLife?.summary || '当前还没有生命简介。' }}
          </p>
          <p
            v-if="selectedWorkspace"
            :class="['mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400']"
          >
            工作空间：{{ selectedWorkspace.displayName }}
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            当前人格状态
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
            {{ selectedLife ? formatPersonaStateLabel(selectedLife.personaState) : '尚未选择生命。' }}
          </p>
          <div
            v-if="currentTraits.length > 0"
            :class="['mt-3 flex flex-wrap gap-2']"
          >
            <span
              v-for="trait in currentTraits"
              :key="trait"
              :class="['rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-300']"
            >
              {{ trait }}
            </span>
          </div>
        </article>

        <article :class="['rounded-5 border border-cyan-200 bg-cyan-50/80 px-4 py-3 dark:border-cyan-900/70 dark:bg-cyan-950/20']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300']">
            当前关系状态
          </p>
          <div
            v-if="relationshipState"
            :class="['mt-2 grid gap-2']"
          >
            <div :class="['flex items-center justify-between gap-3']">
              <p :class="['text-sm font-medium text-cyan-950 dark:text-cyan-100']">
                {{ relationshipStageLabel }}
              </p>
              <p :class="['text-xs text-cyan-700 dark:text-cyan-300']">
                事件 {{ relationshipState.eventCount }} 次
              </p>
            </div>
            <div :class="['grid grid-cols-2 gap-2 text-xs text-cyan-900 dark:text-cyan-100']">
              <p>信任度 {{ relationshipState.trustScore }}</p>
              <p>亲近度 {{ relationshipState.intimacyScore }}</p>
              <p>紧张度 {{ relationshipState.tensionScore }}</p>
              <p>修复压力 {{ relationshipState.repairPressure }}</p>
            </div>
            <div
              v-if="recentRelationshipEvents.length > 0"
              :class="['grid gap-1 pt-1 text-xs leading-5 text-cyan-900/90 dark:text-cyan-100/90']"
            >
              <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
                最近关系事件
              </p>
              <p
                v-for="event in recentRelationshipEvents"
                :key="event.eventId"
              >
                {{ describeRelationshipEventImpact(event) }} · {{ event.summary }}
              </p>
            </div>
            <div :class="['grid gap-1 rounded-4 bg-cyan-100/70 px-3 py-2 text-xs leading-5 text-cyan-950 dark:bg-cyan-950/35 dark:text-cyan-50']">
              <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
                当前阶段原因
              </p>
              <p>{{ relationshipStageExplanation.summary }}</p>
              <p
                v-for="driver in relationshipStageExplanation.drivers"
                :key="driver"
              >
                {{ driver }}
              </p>
            </div>
            <div :class="['grid gap-1 rounded-4 bg-white/70 px-3 py-2 text-xs leading-5 text-cyan-950 dark:bg-slate-950/40 dark:text-cyan-50']">
              <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
                当前回复策略
              </p>
              <p>重点：{{ relationshipReplyGuidance.focus }}</p>
              <p>语气：{{ relationshipReplyGuidance.tone }}</p>
              <p>节奏：{{ relationshipReplyGuidance.pacing }}</p>
              <p>避免：{{ relationshipReplyGuidance.avoid.join('；') }}</p>
            </div>
          </div>
          <p
            v-else
            :class="['mt-2 text-sm leading-6 text-cyan-900 dark:text-cyan-100']"
          >
            当前关系状态仍在建立中，后续对话会逐步沉淀事件和阶段。
          </p>
          <div
            v-if="!relationshipState"
            :class="['mt-3 grid gap-1 rounded-4 bg-white/70 px-3 py-2 text-xs leading-5 text-cyan-950 dark:bg-slate-950/40 dark:text-cyan-50']"
          >
            <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
              当前回复策略
            </p>
            <p>重点：{{ relationshipReplyGuidance.focus }}</p>
            <p>阶段原因：{{ relationshipStageExplanation.summary }}</p>
            <p>语气：{{ relationshipReplyGuidance.tone }}</p>
            <p>节奏：{{ relationshipReplyGuidance.pacing }}</p>
            <p>避免：{{ relationshipReplyGuidance.avoid.join('；') }}</p>
          </div>
        </article>

        <article :class="['rounded-5 border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900/70 dark:bg-emerald-950/25']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300']">
            主动调度
          </p>
          <p :class="['mt-2 text-sm leading-6 text-emerald-900 dark:text-emerald-100']">
            {{ visibleProactiveTasks.length > 0 ? `当前生命有 ${visibleProactiveTasks.length} 条主动调度任务。` : '当前还没有待处理的主动调度任务。' }}
          </p>
          <p :class="['mt-1 text-xs leading-5 text-emerald-800 dark:text-emerald-200']">
            最近调度检查：{{ formatTimestamp(proactiveSchedulerLastTickAt) }}
          </p>
          <div
            v-if="visibleProactiveTasks.length > 0"
            :class="['mt-3 grid gap-2']"
          >
            <article
              v-for="task in visibleProactiveTasks"
              :key="task.taskId"
              :class="['rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-emerald-950 dark:bg-slate-950/40 dark:text-emerald-50']"
            >
              <p :class="['font-medium text-emerald-800 dark:text-emerald-200']">
                {{ resolveProactiveTaskStatusLabel(task.status) }} / {{ resolveProactiveTriggerLabel(task.trigger) }}
              </p>
              <p>优先级：{{ task.urgency }}</p>
              <p>下次检查：{{ formatTimestamp(task.nextRunAt) }}</p>
              <p>原因：{{ task.reason }}</p>
              <p v-if="task.lastPolicyDecision">
                策略判断：{{ task.lastPolicyDecision }}
              </p>
            </article>
          </div>
        </article>

        <article :class="['rounded-5 border border-sky-200 bg-sky-50 px-4 py-3 dark:border-sky-900/70 dark:bg-sky-950/25']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300']">
            流式尾部
          </p>
          <p :class="['mt-2 text-sm leading-6 text-sky-900 dark:text-sky-100']">
            最近一次流式结果：{{ resolveStreamStatusLabel(lastAssistantStreamResult) }}
          </p>
          <div
            v-if="lastAssistantStreamResult"
            :class="['mt-3 grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-sky-950 dark:bg-slate-950/40 dark:text-sky-50']"
          >
            <p>完成信号：{{ lastAssistantStreamResult.receivedDoneSignal ? '已收到' : '未收到' }}</p>
            <p>结束原因：{{ lastAssistantStreamResult.finishReason || lastAssistantStreamResult.interruptionReason || '暂无' }}</p>
            <p>最后事件：{{ formatTimestamp(lastAssistantStreamResult.lastEventAt) }}</p>
            <p>尾部快照：{{ lastAssistantStreamResult.tailSnapshot || '暂无' }}</p>
          </div>
        </article>

        <article :class="['rounded-5 border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/70 dark:bg-amber-950/25']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300']">
            本轮提示
          </p>
          <p :class="['mt-2 text-sm leading-6 text-amber-900 dark:text-amber-100']">
            {{ recallCandidates.length > 0 ? `当前消息命中了 ${recallCandidates.length} 条记忆。` : '当前这一轮还没有命中记忆提示。' }}
          </p>
          <p
            v-if="recallQuery"
            :class="['mt-2 text-xs leading-5 text-amber-800 dark:text-amber-200']"
          >
            查询：{{ recallQuery }}
          </p>
        </article>
      </div>

      <div
        v-else-if="activeTab === 'persona'"
        :class="['grid gap-3']"
      >
        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <div :class="['flex items-center justify-between gap-3']">
            <div>
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                核心特征
              </p>
              <p :class="['mt-1 text-sm text-slate-800 dark:text-slate-200']">
                {{ selectedLife?.displayName || '当前生命' }} 的基础人格锚点
              </p>
            </div>
            <button
              :class="['rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-300 hover:text-cyan-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
              type="button"
              @click="emit('openPersona')"
            >
              编辑人格
            </button>
          </div>

          <div
            v-if="currentTraits.length > 0"
            :class="['mt-3 flex flex-wrap gap-2']"
          >
            <span
              v-for="trait in currentTraits"
              :key="trait"
              :class="['rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-300']"
            >
              {{ trait }}
            </span>
          </div>
          <p
            v-else
            :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']"
          >
            当前还没有填写核心人格特征。
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            价值锚点
          </p>
          <div
            v-if="currentAnchors.length > 0"
            :class="['mt-3 grid gap-2']"
          >
            <p
              v-for="anchor in currentAnchors"
              :key="anchor"
              :class="['rounded-4 bg-white px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-950 dark:text-slate-200']"
            >
              {{ anchor }}
            </p>
          </div>
          <p
            v-else
            :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']"
          >
            当前还没有写入价值锚点。
          </p>
        </article>
      </div>

      <div
        v-else
        :class="['grid gap-3']"
      >
        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <div :class="['flex items-center justify-between gap-3']">
            <div>
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                记忆概览
              </p>
              <p :class="['mt-1 text-sm text-slate-800 dark:text-slate-200']">
                长期记忆 {{ memoryProfile?.longTermCount ?? 0 }} 条，短期记忆 {{ memoryProfile?.shortTermCount ?? 0 }} 条
              </p>
            </div>
            <button
              :class="['rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-300 hover:text-cyan-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
              type="button"
              @click="emit('openMemory')"
            >
              管理记忆
            </button>
          </div>

          <p :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']">
            {{ memoryProfile ? `当前累计 ${memoryProfile.totalEntries} 条记忆，最近召回 ${memoryProfile.totalRecallCount} 次。` : '当前还没有形成稳定记忆画像。' }}
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            本轮召回
          </p>
          <div
            v-if="visibleRecallCandidates.length > 0"
            :class="['mt-3 grid gap-2']"
          >
            <article
              v-for="candidate in visibleRecallCandidates"
              :key="candidate.entry.entryId"
              :class="['rounded-4 bg-white px-3 py-2 dark:bg-slate-950']"
            >
              <p :class="['text-sm font-medium text-slate-800 dark:text-slate-100']">
                {{ candidate.entry.summary }}
              </p>
              <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                命中分 {{ candidate.score.toFixed(1) }}，关键词 {{ candidate.keywordBoost.toFixed(1) }}，时间相关 {{ candidate.temporalRelevance.toFixed(1) }}
              </p>
            </article>
          </div>
          <p
            v-else
            :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']"
          >
            当前还没有召回记忆候选。
          </p>
        </article>

        <article
          v-if="errorMessage"
          :class="['rounded-5 border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/25 dark:text-rose-200']"
        >
          {{ errorMessage }}
        </article>
      </div>
    </div>
  </section>
</template>
