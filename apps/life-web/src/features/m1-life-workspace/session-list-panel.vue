<script setup lang="ts">
import type {
  TemporarySessionMessage,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'

import { computed, shallowRef } from 'vue'

import { resolveWorkspaceSessionBadges } from './workspace-presentation'

interface Props {
  activeSessionId: string | null
  disabled?: boolean
  selectedLifeName: null | string
  sessions: TemporarySessionRecord[]
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  delete: [sessionId: string]
  select: [sessionId: string]
  start: []
}>()

const openedMenuSessionId = shallowRef<string | null>(null)

const visibleLifeName = computed(() => props.selectedLifeName || '未命名生命')

function resolveMessagePreviewText(message: TemporarySessionMessage): string {
  if (message.content.trim()) {
    return message.content.trim()
  }

  if (message.streamStatus === 'streaming') {
    return '生成中...'
  }

  if (message.streamStatus === 'interrupted') {
    return '回复已中断'
  }

  if (message.streamStatus === 'failed') {
    return '回复生成失败'
  }

  return ''
}

function resolveAssistantGroupPreview(
  session: TemporarySessionRecord,
  targetMessage: TemporarySessionMessage,
): string {
  const groupId = targetMessage.groupId ?? targetMessage.messageId
  const groupMessages = session.messages.filter(message =>
    message.role === 'assistant' && (message.groupId ?? message.messageId) === groupId,
  )
  const previewText = groupMessages
    .map(resolveMessagePreviewText)
    .filter(Boolean)
    .join(' ')

  if (groupMessages.some(message => message.streamStatus === 'interrupted')) {
    return `未完成：${previewText}`.trim()
  }

  if (groupMessages.some(message => message.streamStatus === 'failed')) {
    return `失败：${previewText}`.trim()
  }

  return previewText
}

function resolveSessionPreview(session: TemporarySessionRecord) {
  const latestVisibleMessage = [...session.messages]
    .reverse()
    .find(message => message.role !== 'system')

  if (!latestVisibleMessage) {
    return '点击开始一场新的对话。'
  }

  if (latestVisibleMessage.role === 'assistant') {
    return resolveAssistantGroupPreview(session, latestVisibleMessage) || '点击开始一场新的对话。'
  }

  return resolveMessagePreviewText(latestVisibleMessage) || '点击开始一场新的对话。'
}

function toggleSessionMenu(sessionId: string) {
  openedMenuSessionId.value = openedMenuSessionId.value === sessionId ? null : sessionId
}

function handleDelete(sessionId: string) {
  openedMenuSessionId.value = null
  emit('delete', sessionId)
}

function resolveBadgeClass(tone: ReturnType<typeof resolveWorkspaceSessionBadges>[number]['tone']) {
  if (tone === 'success') {
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
  }

  if (tone === 'warning') {
    return 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
  }

  if (tone === 'danger') {
    return 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-200'
  }

  return 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300'
}
</script>

<template>
  <section :class="['flex min-h-0 flex-col overflow-hidden rounded-7 border border-slate-200 bg-white/92 p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950/85']">
    <div :class="['mb-3 flex items-center justify-between gap-3']">
      <div :class="['min-w-0']">
        <p :class="['text-[11px] uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
          会话
        </p>
        <p :class="['mt-1 truncate text-xs leading-5 text-slate-600 dark:text-slate-300']">
          {{ props.selectedLifeName ? `${props.selectedLifeName} 的会话` : '先选择一个生命' }}
        </p>
      </div>

      <button
        :class="['inline-flex h-7.5 w-7.5 items-center justify-center rounded-full border border-slate-300 text-base leading-none text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
        :disabled="props.disabled || !props.selectedLifeName"
        type="button"
        @click="emit('start')"
      >
        +
      </button>
    </div>

    <div
      v-if="props.sessions.length > 0"
      :class="['min-h-0 flex-1 overflow-x-hidden overflow-y-auto pr-1']"
    >
      <div :class="['grid gap-1.5']">
        <article
          v-for="session in props.sessions"
          :key="session.sessionId"
          :class="[
            'relative overflow-hidden rounded-5 border px-2.5 py-2 transition',
            props.activeSessionId === session.sessionId
              ? 'border-cyan-400 bg-cyan-50/70 text-cyan-950 dark:bg-cyan-950/30 dark:text-cyan-50'
              : 'border-slate-200 bg-white text-slate-800 hover:border-cyan-200 hover:bg-cyan-50/35 dark:border-slate-800 dark:bg-slate-950/88 dark:text-slate-200 dark:hover:border-cyan-900 dark:hover:bg-cyan-950/16',
          ]"
        >
          <div :class="['flex items-start gap-1.5']">
            <button
              :class="['min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-left outline-none']"
              :disabled="props.disabled"
              type="button"
              @click="emit('select', session.sessionId)"
            >
              <p :class="['truncate text-[13px] font-semibold leading-4.5']">
                {{ visibleLifeName }}
              </p>
              <p :class="['truncate text-[11px] leading-4 opacity-70']">
                {{ resolveSessionPreview(session) }}
              </p>
              <div
                v-if="resolveWorkspaceSessionBadges(session).length > 0"
                :class="['mt-1.5 flex flex-wrap gap-1']"
              >
                <span
                  v-for="badge in resolveWorkspaceSessionBadges(session)"
                  :key="badge.label"
                  :class="[
                    'rounded-full px-1.75 py-0.5 text-[10px] font-medium',
                    resolveBadgeClass(badge.tone),
                  ]"
                >
                  {{ badge.label }}
                </span>
              </div>
            </button>

            <div :class="['relative shrink-0']">
              <button
                :class="['inline-flex h-6.5 w-6.5 items-center justify-center rounded-full text-[15px] leading-none opacity-60 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/8']"
                :disabled="props.disabled"
                type="button"
                @click.stop="toggleSessionMenu(session.sessionId)"
              >
                ⋯
              </button>

              <div
                v-if="openedMenuSessionId === session.sessionId"
                :class="['absolute right-1 top-8 z-10 min-w-22 rounded-5 border border-slate-200/80 bg-white/98 p-1.5 shadow-[0_12px_30px_rgba(15,23,42,0.12)] backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-950/96']"
              >
                <button
                  :class="['flex h-8.5 w-full items-center justify-center rounded-full bg-rose-50 px-3 text-sm font-medium text-rose-600 transition hover:bg-rose-100 dark:bg-rose-950/30 dark:text-rose-200 dark:hover:bg-rose-950/45']"
                  type="button"
                  @click.stop="handleDelete(session.sessionId)"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>

    <p
      v-else
      :class="['rounded-5 border border-dashed border-slate-300 px-3 py-3 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
    >
      {{ props.selectedLifeName ? '还没有会话，点击右上角加号或直接发送第一条消息。' : '暂无会话。' }}
    </p>
  </section>
</template>
