<script setup lang="ts">
import type {
  CreatePrivateMemoryEntryInput,
  LifeMemoryProfile,
  LifeMemoryTimelineItem,
  MemoryRetention,
  PrivateMemoryEntry,
  PrivateMemoryKind,
  RelationshipStage,
} from '@digital-life-capsule/life-memory'

import { computed, shallowRef } from 'vue'

type MemorySubmitPayload = Omit<CreatePrivateMemoryEntryInput, 'lifeId'>

interface Props {
  disabled?: boolean
  entries: PrivateMemoryEntry[]
  profile: LifeMemoryProfile | null
  timeline: LifeMemoryTimelineItem[]
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  submit: [payload: MemorySubmitPayload]
}>()

const kind = shallowRef<PrivateMemoryKind>('fact')
const retention = shallowRef<MemoryRetention>('long-term')
const summary = shallowRef('')
const content = shallowRef('')
const importanceScore = shallowRef('3')

const kindOptions: Array<{ description: string, label: string, value: PrivateMemoryKind }> = [
  { description: '记录用户或生命的稳定事实。', label: '事实记忆', value: 'fact' },
  { description: '记录喜欢、厌恶和习惯。', label: '偏好记忆', value: 'preference' },
  { description: '记录你们之间发生过的事。', label: '关系记忆', value: 'relationship' },
  { description: '记录带有情绪权重的事件。', label: '情绪记忆', value: 'emotion' },
  { description: '记录生命如何理解自己。', label: '自我记忆', value: 'self' },
]

const retentionOptions: Array<{ description: string, label: string, value: MemoryRetention }> = [
  { description: '跨会话保留的重要记忆。', label: '长期', value: 'long-term' },
  { description: '近期上下文和阶段性记忆。', label: '短期', value: 'short-term' },
]

const importanceOptions = ['1', '2', '3', '4', '5'] as const

const relationshipStageLabels: Record<RelationshipStage, string> = {
  stranger: '陌生',
  familiar: '熟悉',
  bonding: '建立连结',
  close: '亲密稳定',
  strained: '紧张受损',
  repairing: '修复中',
}

const submitDisabled = computed(() =>
  props.disabled || !summary.value.trim() || !content.value.trim(),
)

function resetDraft() {
  kind.value = 'fact'
  retention.value = 'long-term'
  summary.value = ''
  content.value = ''
  importanceScore.value = '3'
}

function handleSubmit() {
  if (submitDisabled.value) {
    return
  }

  emit('submit', {
    content: content.value,
    importanceScore: Number(importanceScore.value),
    kind: kind.value,
    retention: retention.value,
    summary: summary.value,
  })

  resetDraft()
}
</script>

<template>
  <section :class="['rounded-6 border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/80']">
    <div :class="['mb-4 flex items-center justify-between gap-4']">
      <div :class="['flex flex-col gap-1']">
        <h2 :class="['text-lg font-semibold text-slate-900 dark:text-slate-100']">
          记忆架构
        </h2>
        <p :class="['text-sm text-slate-600 dark:text-slate-300']">
          当前页面开始把最小私有记忆升级为结构化记忆底座：支持画像、关系状态、时间线和召回追踪。
        </p>
      </div>
      <span :class="['rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300']">
        {{ entries.length }} 条
      </span>
    </div>

    <div
      v-if="profile"
      :class="['mb-5 grid gap-3 sm:grid-cols-3 xl:grid-cols-6']"
    >
      <article :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <p :class="['text-xs text-slate-500 dark:text-slate-400']">
          总记忆
        </p>
        <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
          {{ profile.totalEntries }}
        </p>
      </article>
      <article :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <p :class="['text-xs text-slate-500 dark:text-slate-400']">
          长期记忆
        </p>
        <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
          {{ profile.longTermCount }}
        </p>
      </article>
      <article :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <p :class="['text-xs text-slate-500 dark:text-slate-400']">
          短期记忆
        </p>
        <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
          {{ profile.shortTermCount }}
        </p>
      </article>
      <article :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <p :class="['text-xs text-slate-500 dark:text-slate-400']">
          时间线事件
        </p>
        <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
          {{ timeline.length }}
        </p>
      </article>
      <article :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <p :class="['text-xs text-slate-500 dark:text-slate-400']">
          累计召回
        </p>
        <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
          {{ profile.totalRecallCount }}
        </p>
      </article>
      <article :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <p :class="['text-xs text-slate-500 dark:text-slate-400']">
          最近召回
        </p>
        <p :class="['mt-2 text-sm leading-6 text-slate-900 dark:text-slate-100']">
          {{ profile.latestRecalledAt ?? '尚未发生' }}
        </p>
      </article>
    </div>

    <div
      v-if="profile"
      :class="['mb-5 grid gap-3 lg:grid-cols-4']"
    >
      <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
        <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
          最新事实
        </p>
        <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
          {{ profile.latestFacts[0]?.summary ?? '还没有事实记忆。' }}
        </p>
      </article>
      <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
        <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
          最新偏好
        </p>
        <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
          {{ profile.latestPreferences[0]?.summary ?? '还没有偏好记忆。' }}
        </p>
      </article>
      <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
        <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
          自我叙事
        </p>
        <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
          {{ profile.latestSelfNarratives[0]?.summary ?? '还没有自我记忆。' }}
        </p>
      </article>
      <article :class="['rounded-5 border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/70 dark:bg-amber-950/30']">
        <p :class="['text-xs uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300']">
          关系状态
        </p>
        <p :class="['mt-2 text-sm leading-6 text-amber-900 dark:text-amber-100']">
          {{ profile.relationshipState?.latestSummary ?? '还没有关系记忆。' }}
        </p>
        <p
          v-if="profile.relationshipState"
          :class="['mt-2 text-xs leading-5 text-amber-800 dark:text-amber-200']"
        >
          阶段 {{ relationshipStageLabels[profile.relationshipState.stage] }} ｜ 信任 {{ profile.relationshipState.trustScore }} ｜ 亲密 {{ profile.relationshipState.intimacyScore }} ｜ 紧张 {{ profile.relationshipState.tensionScore }} ｜ 修复压力 {{ profile.relationshipState.repairPressure }}
        </p>
      </article>
    </div>

    <form
      :class="['flex flex-col gap-3']"
      @submit.prevent="handleSubmit"
    >
      <div :class="['grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_11rem_11rem_8rem]']">
        <label :class="['flex flex-col gap-2']">
          <span :class="['text-sm font-medium text-slate-800 dark:text-slate-200']">可检索摘要</span>
          <input
            v-model="summary"
            :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
            :disabled="props.disabled"
            maxlength="60"
            placeholder="例如：用户希望被称呼为阿澈"
            type="text"
          >
        </label>

        <label :class="['flex flex-col gap-2']">
          <span :class="['text-sm font-medium text-slate-800 dark:text-slate-200']">记忆类型</span>
          <select
            v-model="kind"
            :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
            :disabled="props.disabled"
          >
            <option
              v-for="option in kindOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
          <span :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']">
            {{ kindOptions.find(option => option.value === kind)?.description }}
          </span>
        </label>

        <label :class="['flex flex-col gap-2']">
          <span :class="['text-sm font-medium text-slate-800 dark:text-slate-200']">保留层级</span>
          <select
            v-model="retention"
            :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
            :disabled="props.disabled"
          >
            <option
              v-for="option in retentionOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
          <span :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']">
            {{ retentionOptions.find(option => option.value === retention)?.description }}
          </span>
        </label>

        <label :class="['flex flex-col gap-2']">
          <span :class="['text-sm font-medium text-slate-800 dark:text-slate-200']">重要度</span>
          <select
            v-model="importanceScore"
            :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
            :disabled="props.disabled"
          >
            <option
              v-for="value in importanceOptions"
              :key="value"
              :value="value"
            >
              {{ value }}
            </option>
          </select>
        </label>
      </div>

      <textarea
        v-model="content"
        :class="['min-h-28 rounded-4 border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
        :disabled="props.disabled"
        maxlength="320"
        placeholder="补充更完整的记忆内容，例如事件背景、用户原话、为什么重要。"
      />

      <button
        :class="['inline-flex items-center justify-center rounded-4 bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
        :disabled="submitDisabled"
        type="submit"
      >
        写入结构化记忆
      </button>
    </form>

    <div
      v-if="timeline.length > 0"
      :class="['mt-5 flex flex-col gap-3']"
    >
      <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
        事件时间线
      </h3>
      <article
        v-for="item in timeline.slice(0, 5)"
        :key="item.entryId"
        :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']"
      >
        <div :class="['flex flex-wrap items-center gap-2']">
          <span :class="['rounded-full bg-slate-200 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200']">
            {{ item.kind }}
          </span>
          <span :class="['rounded-full bg-cyan-100 px-2 py-1 text-xs text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-200']">
            {{ item.retention }}
          </span>
          <span :class="['text-xs text-slate-500 dark:text-slate-400']">
            召回 {{ item.retrievalCount }} 次
          </span>
          <span :class="['text-xs text-slate-500 dark:text-slate-400']">
            {{ item.occurredAt }}
          </span>
        </div>
        <p :class="['mt-2 text-sm font-medium text-slate-900 dark:text-slate-100']">
          {{ item.title }}
        </p>
        <p :class="['mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300']">
          {{ item.description }}
        </p>
      </article>
    </div>

    <div
      v-if="entries.length > 0"
      :class="['mt-5 flex flex-col gap-3']"
    >
      <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
        全部记忆
      </h3>
      <article
        v-for="entry in [...entries].reverse()"
        :key="entry.entryId"
        :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']"
      >
        <div :class="['flex flex-wrap items-center gap-2']">
          <span :class="['rounded-full bg-slate-200 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200']">
            {{ entry.kind }}
          </span>
          <span :class="['rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200']">
            {{ entry.retention }}
          </span>
          <span :class="['text-xs text-slate-500 dark:text-slate-400']">
            重要度 {{ entry.importanceScore }}
          </span>
          <span :class="['text-xs text-slate-500 dark:text-slate-400']">
            召回 {{ entry.retrievalCount }} 次
          </span>
        </div>
        <p :class="['mt-2 text-sm font-medium text-slate-900 dark:text-slate-100']">
          {{ entry.summary }}
        </p>
        <p :class="['mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300']">
          {{ entry.content }}
        </p>
        <p :class="['mt-2 text-xs text-slate-500 dark:text-slate-400']">
          创建时间：{{ entry.createdAt }}
        </p>
        <p :class="['mt-1 text-xs text-slate-500 dark:text-slate-400']">
          最近召回：{{ entry.lastRecalledAt ?? '尚未召回' }}
        </p>
      </article>
    </div>

    <p
      v-else
      :class="['mt-4 rounded-5 border border-dashed border-slate-300 px-4 py-6 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
    >
      还没有任何结构化记忆。先写入一条事实、偏好或关系记忆，开始验证画像、关系状态和时间线是否能建立起来。
    </p>
  </section>
</template>
