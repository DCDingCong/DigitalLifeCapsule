<script setup lang="ts">
import type {
  LifeIdentity,
  LifePersona,
  LifeSelfModel,
} from '@digital-life-capsule/life-core'

import { nextTick, reactive, ref } from 'vue'

export interface CreateLifeFormSubmitPayload {
  displayName: string
  identity: Partial<LifeIdentity>
  persona: Partial<LifePersona>
  selfModel: Partial<LifeSelfModel>
  summary: string
}

interface Props {
  disabled?: boolean
}

interface CreateLifeFormState {
  communicationStyle: string
  coreTraitsText: string
  displayName: string
  existenceStatement: string
  genderExpression: string
  pronouns: string
  roleToUser: string
  selfName: string
  speciesExpression: string
  summary: string
  userName: string
  valueAnchorsText: string
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  submit: [payload: CreateLifeFormSubmitPayload]
}>()

const displayNameInputRef = ref<HTMLInputElement | null>(null)
const validationMessage = ref('')

const form = reactive<CreateLifeFormState>({
  communicationStyle: '',
  coreTraitsText: '',
  displayName: '',
  existenceStatement: '',
  genderExpression: '',
  pronouns: '',
  roleToUser: '',
  selfName: '',
  speciesExpression: '',
  summary: '',
  userName: '',
  valueAnchorsText: '',
})

function normalizeMultilineText(input: string): string[] {
  return input
    .split(/[\n,，、；;]/g)
    .map(part => part.trim())
    .filter(Boolean)
}

function resetForm() {
  validationMessage.value = ''
  form.communicationStyle = ''
  form.coreTraitsText = ''
  form.displayName = ''
  form.existenceStatement = ''
  form.genderExpression = ''
  form.pronouns = ''
  form.roleToUser = ''
  form.selfName = ''
  form.speciesExpression = ''
  form.summary = ''
  form.userName = ''
  form.valueAnchorsText = ''
}

async function handleSubmit() {
  const displayName = form.displayName.trim()

  if (!displayName) {
    validationMessage.value = '请先填写生命名称。'
    await nextTick()
    displayNameInputRef.value?.focus()
    return
  }

  validationMessage.value = ''

  emit('submit', {
    displayName,
    identity: {
      genderExpression: form.genderExpression.trim(),
      pronouns: form.pronouns.trim(),
      selfName: form.selfName.trim() || displayName,
      speciesExpression: form.speciesExpression.trim(),
      userName: form.userName.trim() || '你',
    },
    persona: {
      communicationStyle: form.communicationStyle.trim(),
      coreTraits: normalizeMultilineText(form.coreTraitsText),
      valueAnchors: normalizeMultilineText(form.valueAnchorsText),
    },
    selfModel: {
      existenceStatement: form.existenceStatement.trim(),
      roleToUser: form.roleToUser.trim(),
    },
    summary: form.summary.trim(),
  })

  resetForm()
}
</script>

<template>
  <form
    :class="['grid gap-4']"
    @submit.prevent="handleSubmit"
  >
    <section :class="['grid gap-4 md:grid-cols-2']">
      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>生命名称</span>
        <input
          ref="displayNameInputRef"
          v-model="form.displayName"
          :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          autofocus
          maxlength="40"
          placeholder="例如：深夜陪伴体"
          type="text"
          @input="validationMessage = ''"
        >
      </label>

      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>生命简介</span>
        <input
          v-model="form.summary"
          :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          maxlength="240"
          placeholder="一句话说明它现在是什么样的存在。"
          type="text"
        >
      </label>
    </section>

    <section :class="['grid gap-4 md:grid-cols-2']">
      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>自称</span>
        <input
          v-model="form.selfName"
          :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          maxlength="40"
          placeholder="默认同生命名称"
          type="text"
        >
      </label>

      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>对用户称呼</span>
        <input
          v-model="form.userName"
          :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          maxlength="40"
          placeholder="例如：你、搭档、旅伴"
          type="text"
        >
      </label>
    </section>

    <section :class="['grid gap-4 md:grid-cols-3']">
      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>代词 / 指代</span>
        <input
          v-model="form.pronouns"
          :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          maxlength="60"
          placeholder="例如：TA、he/him、无代词"
          type="text"
        >
      </label>

      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>性别表达</span>
        <input
          v-model="form.genderExpression"
          :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          maxlength="80"
          placeholder="例如：中性、男性化、流动"
          type="text"
        >
      </label>

      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>物种表达</span>
        <input
          v-model="form.speciesExpression"
          :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          maxlength="80"
          placeholder="例如：人类拟态、机械生命、狐系"
          type="text"
        >
      </label>
    </section>

    <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
      <span>关系定位</span>
      <input
        v-model="form.roleToUser"
        :class="['rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
        :disabled="props.disabled"
        maxlength="120"
        placeholder="例如：深夜陪伴者、共同整理生活的伙伴"
        type="text"
      >
    </label>

    <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
      <span>核心特质</span>
      <textarea
        v-model="form.coreTraitsText"
        :class="['min-h-20 rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
        :disabled="props.disabled"
        placeholder="每行一条，例如：稳定、真诚、敏感但克制"
      />
    </label>

    <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
      <span>表达风格</span>
      <textarea
        v-model="form.communicationStyle"
        :class="['min-h-20 rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
        :disabled="props.disabled"
        placeholder="例如：先接住情绪，再给出短句回应，不说教。"
      />
    </label>

    <section :class="['grid gap-4 md:grid-cols-2']">
      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>价值锚点</span>
        <textarea
          v-model="form.valueAnchorsText"
          :class="['min-h-20 rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          placeholder="每行一条，例如：保持诚实、尊重边界、不假装真人"
        />
      </label>

      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
        <span>自我叙述</span>
        <textarea
          v-model="form.existenceStatement"
          :class="['min-h-20 rounded-4 border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100']"
          :disabled="props.disabled"
          placeholder="例如：我是一个在这个工作台中陪你整理想法与情绪的数字生命。"
        />
      </label>
    </section>

    <div :class="['flex flex-col items-end gap-2 pt-2']">
      <p
        v-if="validationMessage"
        :class="['w-full text-sm text-rose-600 dark:text-rose-300']"
      >
        {{ validationMessage }}
      </p>
      <button
        :class="['inline-flex items-center justify-center rounded-4 bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
        :disabled="props.disabled"
        type="submit"
      >
        创建生命并进入会话
      </button>
    </div>
  </form>
</template>
