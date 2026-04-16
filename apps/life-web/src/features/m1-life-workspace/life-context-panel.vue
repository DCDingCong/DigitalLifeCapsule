<script setup lang="ts">
import type { LifeRecord, WorkspaceRecord } from '@digital-life-capsule/life-core'
import type { LifeMemoryProfile, MemoryRecallCandidate } from '@digital-life-capsule/life-memory'

import { computed, shallowRef } from 'vue'

import { formatPersonaStateLabel } from './persona-state-display'

type ContextTab = 'memory' | 'overview' | 'persona'

interface Props {
  errorMessage?: null | string
  memoryProfile: LifeMemoryProfile | null
  recallCandidates?: MemoryRecallCandidate[]
  recallQuery?: string
  selectedLife: LifeRecord | null
  selectedWorkspace: WorkspaceRecord | null
  statusMessage?: string
}

const props = withDefaults(defineProps<Props>(), {
  errorMessage: null,
  recallCandidates: () => [],
  recallQuery: '',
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

const currentTraits = computed(() => props.selectedLife?.persona.coreTraits.slice(0, 3) ?? [])
const currentAnchors = computed(() => props.selectedLife?.persona.valueAnchors.slice(0, 3) ?? [])
const visibleRecallCandidates = computed(() => props.recallCandidates.slice(0, 3))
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
          {{ statusMessage || '这里用来确认当前生命、人格与记忆状态。' }}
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
            当前状态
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
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            角色定位
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
            {{ selectedLife?.selfModel.roleToUser || '尚未配置。' }}
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            表达风格
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
            {{ selectedLife?.persona.communicationStyle || '尚未配置。' }}
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            价值锚点
          </p>
          <div
            v-if="currentAnchors.length > 0"
            :class="['mt-2 grid gap-2']"
          >
            <p
              v-for="anchor in currentAnchors"
              :key="anchor"
              :class="['text-sm leading-6 text-slate-800 dark:text-slate-200']"
            >
              {{ anchor }}
            </p>
          </div>
          <p
            v-else
            :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']"
          >
            尚未配置。
          </p>
        </article>

        <button
          :class="['inline-flex items-center justify-center rounded-4 bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
          :disabled="!selectedLife"
          type="button"
          @click="emit('openPersona')"
        >
          编辑人格档案
        </button>
      </div>

      <div
        v-else
        :class="['grid gap-3']"
      >
        <div :class="['grid grid-cols-2 gap-3']">
          <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
            <p :class="['text-xs text-slate-500 dark:text-slate-400']">
              记忆总数
            </p>
            <p :class="['mt-2 text-2xl font-semibold text-slate-950 dark:text-slate-50']">
              {{ memoryProfile?.totalEntries ?? 0 }}
            </p>
          </article>

          <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
            <p :class="['text-xs text-slate-500 dark:text-slate-400']">
              累计召回
            </p>
            <p :class="['mt-2 text-2xl font-semibold text-slate-950 dark:text-slate-50']">
              {{ memoryProfile?.totalRecallCount ?? 0 }}
            </p>
          </article>
        </div>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            最新事实
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
            {{ memoryProfile?.latestFacts[0]?.summary || '暂无。' }}
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            最新偏好
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
            {{ memoryProfile?.latestPreferences[0]?.summary || '暂无。' }}
          </p>
        </article>

        <article
          v-if="visibleRecallCandidates.length > 0"
          :class="['rounded-5 border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/70 dark:bg-amber-950/25']"
        >
          <p :class="['text-xs uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300']">
            本轮命中记忆
          </p>
          <div :class="['mt-2 grid gap-2']">
            <p
              v-for="candidate in visibleRecallCandidates"
              :key="candidate.entry.entryId"
              :class="['text-sm leading-6 text-amber-900 dark:text-amber-100']"
            >
              {{ candidate.entry.summary }}
            </p>
          </div>
        </article>

        <button
          :class="['inline-flex items-center justify-center rounded-4 bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
          :disabled="!selectedLife"
          type="button"
          @click="emit('openMemory')"
        >
          管理记忆
        </button>
      </div>

      <p
        v-if="errorMessage"
        :class="['rounded-5 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700 dark:bg-rose-950/30 dark:text-rose-200']"
      >
        {{ errorMessage }}
      </p>
    </div>
  </section>
</template>
