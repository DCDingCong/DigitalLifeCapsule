<script setup lang="ts">
import type { LifeRecord } from '@digital-life-capsule/life-core'

import { formatPersonaStateLabel } from './persona-state-display'

interface Props {
  disabled?: boolean
  lifeRecords: LifeRecord[]
  selectedLifeId: string | null
}

withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  create: []
  import: []
  select: [lifeId: string]
}>()

function getAvatarText(name: string) {
  const trimmed = name.trim()

  if (!trimmed) {
    return '生'
  }

  return trimmed.slice(0, 2).toUpperCase()
}

function formatState(record: LifeRecord) {
  return formatPersonaStateLabel(record.personaState)
}
</script>

<template>
  <section :class="['flex min-h-0 flex-col overflow-hidden rounded-6 border border-slate-200 bg-white/90 p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950/80']">
    <div :class="['mb-3 flex items-center justify-between gap-3']">
      <div :class="['flex min-w-0 flex-col gap-1']">
        <h2 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
          生命列表
        </h2>
        <p :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']">
          切换当前会话所属的数字生命
        </p>
      </div>
      <span :class="['rounded-full bg-slate-100 px-2.5 py-1 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300']">
        {{ lifeRecords.length }}
      </span>
    </div>

    <div :class="['mb-3 flex items-center gap-2']">
      <button
        :class="['inline-flex h-8 min-w-0 flex-1 items-center justify-center rounded-4 bg-cyan-600 px-3 text-xs font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
        :disabled="disabled"
        type="button"
        @click="emit('create')"
      >
        创建生命
      </button>
      <button
        :class="['inline-flex h-8 min-w-0 flex-1 items-center justify-center rounded-4 border border-slate-300 px-3 text-xs font-medium text-slate-800 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
        :disabled="disabled"
        type="button"
        @click="emit('import')"
      >
        导入 AIRI
      </button>
    </div>

    <div
      v-if="lifeRecords.length > 0"
      :class="['max-h-72 overflow-y-auto pr-1 xl:max-h-[34vh]']"
    >
      <div :class="['grid gap-1.5']">
        <button
          v-for="record in lifeRecords"
          :key="record.lifeId"
          :class="[
            'flex items-center gap-3 rounded-5 border px-3 py-2.5 text-left transition',
            selectedLifeId === record.lifeId
              ? 'border-cyan-500 bg-cyan-50 text-cyan-950 dark:bg-cyan-950/40 dark:text-cyan-50'
              : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-950',
          ]"
          type="button"
          @click="emit('select', record.lifeId)"
        >
          <span
            :class="[
              'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
              selectedLifeId === record.lifeId
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
            ]"
          >
            {{ getAvatarText(record.displayName) }}
          </span>

          <span :class="['min-w-0 flex-1']">
            <span :class="['block truncate text-sm font-semibold']">
              {{ record.displayName }}
            </span>
            <span :class="['mt-0.5 block truncate text-xs leading-5 opacity-75']">
              {{ formatState(record) }}
            </span>
          </span>
        </button>
      </div>
    </div>

    <p
      v-else
      :class="['rounded-5 border border-dashed border-slate-300 px-3 py-3 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
    >
      还没有生命记录，先创建生命或导入 AIRI 档案。
    </p>
  </section>
</template>
