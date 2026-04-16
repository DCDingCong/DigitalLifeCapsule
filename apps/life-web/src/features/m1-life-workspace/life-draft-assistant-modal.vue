<script setup lang="ts">
import type { LifeDraftAssistantResult } from './life-draft-assistant'

import { computed, nextTick, ref, watch } from 'vue'

import { generateLifeDraftFromConcept } from './life-draft-assistant'

interface Props {
  disabled?: boolean
  modelValue: boolean
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  'apply': [draft: LifeDraftAssistantResult]
  'update:modelValue': [value: boolean]
}>()

const isOpen = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value),
})

const conceptInputRef = ref<HTMLTextAreaElement | null>(null)
const concept = ref('')
const errorMessage = ref('')
const isParsing = ref(false)

watch(isOpen, async (value) => {
  if (!value) {
    return
  }

  await nextTick()
  conceptInputRef.value?.focus()
})

async function handleStartParsing() {
  if (props.disabled || isParsing.value) {
    return
  }

  if (!concept.value.trim()) {
    errorMessage.value = '请先输入想让 AI 拆解的角色概念。'
    await nextTick()
    conceptInputRef.value?.focus()
    return
  }

  errorMessage.value = ''
  isParsing.value = true

  try {
    const draft = await generateLifeDraftFromConcept(concept.value)
    emit('apply', draft)
    concept.value = ''
    isOpen.value = false
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error)
  }
  finally {
    isParsing.value = false
  }
}
</script>

<template>
  <div
    v-if="isOpen"
    :class="['fixed inset-0 z-60 flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm']"
    @click.self="isOpen = false"
  >
    <section :class="['flex max-h-[min(88vh,44rem)] w-full max-w-2xl flex-col overflow-hidden rounded-7 border border-white/10 bg-white shadow-2xl dark:bg-slate-950']">
      <header :class="['flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800']">
        <div :class="['flex min-w-0 flex-col gap-1']">
          <h2 :class="['text-lg font-semibold text-slate-950 dark:text-slate-50']">
            AI 解析角色概念
          </h2>
          <p :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']">
            输入一个模糊设定，系统会调用模型拆解成生命名称、身份、人格和自我叙事，并自动填回当前表单。
          </p>
        </div>

        <button
          :class="['inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-100']"
          type="button"
          @click="isOpen = false"
        >
          ×
        </button>
      </header>

      <div :class="['min-h-0 flex-1 overflow-y-auto px-5 py-5']">
        <div :class="['grid gap-4']">
          <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
            <span>角色概念</span>
            <textarea
              ref="conceptInputRef"
              v-model="concept"
              :class="['min-h-40 rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
              :disabled="props.disabled || isParsing"
              placeholder="例如：我想要一个夜晚会陪我整理情绪的数字生命，偏冷静、诚实、有边界，不会过度讨好，但会在我失眠的时候稳稳接住我。"
            />
          </label>

          <div :class="['rounded-5 border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm leading-6 text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300']">
            <p :class="['font-medium text-slate-800 dark:text-slate-100']">
              会自动填入这些字段
            </p>
            <p :class="['mt-1']">
              生命名称、简介、自称、对用户称呼、代词、性别表达、物种表达、关系定位、核心特质、表达风格、价值锚点、自我叙事。
            </p>
          </div>

          <p
            v-if="errorMessage"
            :class="['text-sm leading-6 text-rose-600 dark:text-rose-300']"
          >
            {{ errorMessage }}
          </p>
        </div>
      </div>

      <footer :class="['flex items-center justify-end gap-3 border-t border-slate-200 px-5 py-4 dark:border-slate-800']">
        <button
          :class="['inline-flex items-center justify-center rounded-4 border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
          :disabled="isParsing"
          type="button"
          @click="isOpen = false"
        >
          取消
        </button>
        <button
          :class="['inline-flex items-center justify-center rounded-4 bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
          :disabled="props.disabled || isParsing"
          type="button"
          @click="handleStartParsing"
        >
          {{ isParsing ? '解析中…' : '开始解析' }}
        </button>
      </footer>
    </section>
  </div>
</template>
