<script setup lang="ts">
import type { TemporarySessionRecord } from '@digital-life-capsule/life-core'
import type { MemoryRecallCandidate } from '@digital-life-capsule/life-memory'

import { computed, shallowRef } from 'vue'

interface Props {
  activeSession: TemporarySessionRecord | null
  disabled?: boolean
  recallCandidates?: MemoryRecallCandidate[]
  recallQuery?: string
  selectedLifeName?: null | string
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  recallCandidates: () => [],
  recallQuery: '',
  selectedLifeName: null,
})

const emit = defineEmits<{
  send: [content: string]
  start: []
}>()

const draft = shallowRef('')

const canInteract = computed(() => !props.disabled && !!props.selectedLifeName)
const sendDisabled = computed(() => !canInteract.value || !draft.value.trim())
const visibleRecallCandidates = computed(() => props.recallCandidates.slice(0, 3))

function roleLabel(role: TemporarySessionRecord['messages'][number]['role']) {
  if (role === 'user') {
    return '你'
  }

  if (role === 'assistant') {
    return props.selectedLifeName ?? '生命'
  }

  return '系统'
}

function avatarText(role: TemporarySessionRecord['messages'][number]['role']) {
  if (role === 'user') {
    return '你'
  }

  if (role === 'assistant') {
    return (props.selectedLifeName ?? '生命').trim().slice(0, 2).toUpperCase()
  }

  return '系'
}

function handleSend() {
  if (sendDisabled.value) {
    return
  }

  emit('send', draft.value)
  draft.value = ''
}

function handleTextareaKeydown(event: KeyboardEvent) {
  if (event.isComposing) {
    return
  }

  if (event.key !== 'Enter' || event.altKey) {
    return
  }

  event.preventDefault()
  handleSend()
}
</script>

<template>
  <section :class="['flex h-full min-h-[36rem] flex-col overflow-hidden rounded-8 border border-slate-200 bg-white shadow-sm xl:min-h-0 dark:border-slate-800 dark:bg-slate-950']">
    <header :class="['border-b border-slate-200 px-4 py-3 dark:border-slate-800']">
      <div :class="['flex flex-wrap items-start justify-between gap-3']">
        <div :class="['min-w-0 flex-1']">
          <div :class="['flex flex-wrap items-center gap-2']">
            <span :class="['rounded-full bg-slate-100 px-2 py-0.75 text-[11px] uppercase tracking-[0.16em] text-slate-500 dark:bg-slate-900 dark:text-slate-400']">
              Chat
            </span>
            <span
              v-if="selectedLifeName"
              :class="['rounded-full bg-cyan-50 px-2 py-0.75 text-[11px] font-medium text-cyan-700 dark:bg-cyan-950/35 dark:text-cyan-300']"
            >
              {{ selectedLifeName }}
            </span>
          </div>
          <h2 :class="['mt-2 truncate text-lg font-semibold text-slate-950 dark:text-slate-50']">
            {{ activeSession?.title || '开始一场新的会话' }}
          </h2>
          <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
            {{ selectedLifeName ? '当前会话只保留聊天、轻量记忆提示和输入。' : '先选择或创建一个生命，再进入会话。' }}
          </p>
        </div>

        <button
          :class="['inline-flex items-center justify-center rounded-4 border border-slate-300 px-3 py-1.75 text-xs font-medium text-slate-800 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
          :disabled="!canInteract"
          type="button"
          @click="emit('start')"
        >
          新建会话
        </button>
      </div>
    </header>

    <div
      v-if="activeSession"
      :class="['flex min-h-0 flex-1 flex-col']"
    >
      <div
        v-if="visibleRecallCandidates.length > 0"
        :class="['border-b border-amber-200 bg-amber-50/75 px-4 py-2 dark:border-amber-900/70 dark:bg-amber-950/25']"
      >
        <div :class="['flex flex-wrap items-center justify-between gap-2']">
          <p :class="['text-xs font-medium text-amber-900 dark:text-amber-100']">
            本轮召回 {{ recallCandidates.length }} 条记忆
          </p>
          <p
            v-if="recallQuery"
            :class="['truncate text-[11px] leading-5 text-amber-800 dark:text-amber-200']"
          >
            {{ recallQuery }}
          </p>
        </div>

        <div :class="['mt-1.5 flex flex-wrap gap-1.5']">
          <span
            v-for="candidate in visibleRecallCandidates"
            :key="candidate.entry.entryId"
            :class="['rounded-full bg-white px-2 py-0.75 text-[11px] text-amber-800 dark:bg-slate-950 dark:text-amber-200']"
          >
            {{ candidate.entry.summary }}
          </span>
        </div>
      </div>

      <div :class="['min-h-0 flex-1 overflow-y-auto bg-[linear-gradient(180deg,_rgba(240,249,255,0.96)_0%,_rgba(248,250,252,0.98)_38%,_rgba(239,246,255,0.92)_100%)] px-4 py-4 dark:bg-[linear-gradient(180deg,_rgba(15,23,42,0.92)_0%,_rgba(2,6,23,0.96)_52%,_rgba(15,23,42,0.92)_100%)]']">
        <div :class="['mx-auto flex w-full max-w-3xl flex-col gap-3']">
          <article
            v-for="message in activeSession.messages"
            :key="message.messageId"
            :class="[
              'flex gap-2.5',
              message.role === 'user' ? 'flex-row-reverse self-end' : message.role === 'assistant' ? 'self-start' : 'self-center',
            ]"
          >
            <template v-if="message.role === 'system'">
              <div :class="['rounded-full border border-dashed border-slate-300 px-3 py-1 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-300']">
                {{ message.content }}
              </div>
            </template>

            <template v-else>
              <span
                :class="[
                  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  message.role === 'user'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-100',
                ]"
              >
                {{ avatarText(message.role) }}
              </span>

              <div
                :class="[
                  '-mt-0.5 min-w-0 max-w-[min(36rem,72vw)]',
                  message.role === 'user' ? 'items-end text-right' : 'items-start text-left',
                ]"
              >
                <p :class="['mb-0.5 text-[11px] leading-3.5 text-slate-500 dark:text-slate-400']">
                  {{ roleLabel(message.role) }}
                </p>
                <div
                  :class="[
                    'rounded-5 px-3 py-2 text-sm leading-6 shadow-sm',
                    message.role === 'user'
                      ? 'bg-cyan-600 text-left text-white shadow-cyan-900/10'
                      : 'border border-slate-200/80 bg-white/96 text-slate-900 dark:border-slate-800 dark:bg-slate-950/96 dark:text-slate-100',
                  ]"
                >
                  {{ message.content }}
                </div>
              </div>
            </template>
          </article>
        </div>
      </div>

      <footer :class="['border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/90']">
        <div :class="['mx-auto w-full max-w-3xl']">
          <form
            :class="['rounded-[2.1rem] border border-slate-300/75 bg-white/96 px-4 py-2.5 shadow-sm transition focus-within:border-slate-400 focus-within:bg-white dark:border-slate-700/80 dark:bg-slate-950/92 dark:focus-within:border-slate-500 dark:focus-within:bg-slate-950']"
            @submit.prevent="handleSend"
          >
            <textarea
              v-model="draft"
              :class="['chat-input-textarea min-h-14 w-full resize-none bg-transparent px-0.5 text-[15px] leading-6 text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500']"
              :disabled="!canInteract"
              maxlength="800"
              placeholder="输入消息，按 Enter 发送，Alt+Enter 换行"
              @keydown="handleTextareaKeydown"
            />

            <div :class="['mt-1.5 flex items-center justify-end']">
              <button
                :class="['inline-flex h-9 min-w-9 items-center justify-center rounded-full bg-cyan-600 px-4 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
                :disabled="sendDisabled"
                type="submit"
              >
                发送
              </button>
            </div>
          </form>
        </div>
      </footer>
    </div>

    <div
      v-else
      :class="['flex flex-1 items-center justify-center bg-slate-50/75 px-4 py-8 text-center dark:bg-slate-900/45']"
    >
      <div :class="['mx-auto flex max-w-xl flex-col items-center gap-4']">
        <div :class="['space-y-2']">
          <h3 :class="['text-2xl font-semibold text-slate-950 dark:text-slate-50']">
            {{ selectedLifeName ? `开始和「${selectedLifeName}」对话` : '先准备一个数字生命' }}
          </h3>
          <p :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']">
            {{ selectedLifeName
              ? '直接发送第一条消息，系统会自动创建默认会话。'
              : '先从侧边栏创建生命或导入 AIRI 档案。'
            }}
          </p>
        </div>

        <form
          v-if="selectedLifeName"
          :class="['w-full rounded-[2.1rem] border border-slate-300/75 bg-white/96 px-4 py-2.5 shadow-sm transition focus-within:border-slate-400 dark:border-slate-700/80 dark:bg-slate-950/92 dark:focus-within:border-slate-500']"
          @submit.prevent="handleSend"
        >
          <textarea
            v-model="draft"
            :class="['chat-input-textarea min-h-14 w-full resize-none bg-transparent px-0.5 text-[15px] leading-6 text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500']"
            :disabled="!canInteract"
            maxlength="800"
            placeholder="直接输入第一条消息，按 Enter 发送，Alt+Enter 换行"
            @keydown="handleTextareaKeydown"
          />

          <div :class="['mt-2.5 flex flex-wrap justify-center gap-2']">
            <button
              :class="['inline-flex h-9 items-center justify-center rounded-full bg-cyan-600 px-4 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
              :disabled="sendDisabled"
              type="submit"
            >
              发送第一条消息
            </button>
            <button
              :class="['inline-flex items-center justify-center rounded-4 border border-slate-300 px-4 py-1.75 text-sm font-medium text-slate-800 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
              :disabled="!canInteract"
              type="button"
              @click="emit('start')"
            >
              只创建空会话
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.chat-input-textarea {
  font-family: 'Avenir Next', 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Microsoft YaHei', sans-serif;
}
</style>
