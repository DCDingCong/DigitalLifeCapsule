<script setup lang="ts">
import { shallowRef } from 'vue'

interface Props {
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  submit: [raw: string]
}>()

const rawProfile = shallowRef(`{
  "name": "AIRI 基础导入样例",
  "summary": "来自 AIRI 基础档案的最小生命说明。"
}`)

function handleSubmit() {
  if (!rawProfile.value.trim()) {
    return
  }

  emit('submit', rawProfile.value)
}
</script>

<template>
  <form
    :class="['grid gap-4']"
    @submit.prevent="handleSubmit"
  >
    <div :class="['grid gap-2']">
      <h3 :class="['text-base font-semibold text-slate-950 dark:text-slate-50']">
        导入 AIRI 基础档案
      </h3>
      <p :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']">
        这里先承接最小导入链路，只要求名称和摘要，用来快速验证迁移入口。
      </p>
    </div>

    <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
      <span>基础档案 JSON</span>
      <textarea
        v-model="rawProfile"
        :class="['min-h-72 rounded-4 border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
        :disabled="props.disabled"
        spellcheck="false"
      />
    </label>

    <div :class="['flex items-center justify-end gap-3']">
      <button
        :class="['inline-flex items-center justify-center rounded-4 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-300']"
        :disabled="props.disabled || !rawProfile.trim()"
        type="submit"
      >
        导入并进入会话
      </button>
    </div>
  </form>
</template>
