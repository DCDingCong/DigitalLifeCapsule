<script setup lang="ts">
import type {
  TemporarySessionMessage,
  TemporarySessionMessageDeliverySource,
  TemporarySessionMessageSliceType,
  TemporarySessionMessageStreamStatus,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { MemoryRecallCandidate } from '@digital-life-capsule/life-memory'
import type { RelationshipStage } from '@digital-life-capsule/life-relationship'
import type { M1SpeechPlaybackStatus } from './m1-speech-runtime'

import { computed, shallowRef } from 'vue'

import {
  resolveWorkspaceDeliverySourceLabel,
  resolveWorkspaceRelationshipStageLabel,
  resolveWorkspaceStreamStatusLabel,
} from './workspace-presentation'

interface Props {
  activeSession: TemporarySessionRecord | null
  disabled?: boolean
  pendingProactiveCount?: number
  personaStateLabel?: null | string
  recallCandidates?: MemoryRecallCandidate[]
  recallQuery?: string
  relationshipStage?: null | RelationshipStage
  selectedLifeName?: null | string
  speechPlaybackAvailable?: boolean
  speechPlaybackStatus?: M1SpeechPlaybackStatus
  speechPlaybackTargetId?: null | string
}

interface SessionRenderMessageItem {
  kind: 'message'
  message: TemporarySessionMessage
}

interface SessionRenderAssistantGroupItem {
  deliverySource: null | TemporarySessionMessageDeliverySource
  groupId: string
  kind: 'assistant-group'
  messages: TemporarySessionMessage[]
  streamStatus: TemporarySessionMessageStreamStatus
}

type SessionRenderItem = SessionRenderMessageItem | SessionRenderAssistantGroupItem

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  pendingProactiveCount: 0,
  personaStateLabel: null,
  recallCandidates: () => [],
  recallQuery: '',
  relationshipStage: null,
  selectedLifeName: null,
  speechPlaybackAvailable: false,
  speechPlaybackStatus: 'idle',
  speechPlaybackTargetId: null,
})

const emit = defineEmits<{
  openContext: []
  playSpeech: [groupId: string]
  send: [content: string]
  start: []
  stopSpeech: []
}>()

const draft = shallowRef('')

const canInteract = computed(() => !props.disabled && !!props.selectedLifeName)
const sendDisabled = computed(() => !canInteract.value || !draft.value.trim())
const visibleRecallCandidates = computed(() => props.recallCandidates.slice(0, 3))
const sessionDigestHeadline = computed(() => {
  const digest = props.activeSession?.sessionDigest

  if (!digest) {
    return '等待更多主题'
  }

  return digest.unresolvedQuestions[0]
    ? `未完问题：${digest.unresolvedQuestions[0]}`
    : digest.activeTopics.slice(0, 2).join(' · ') || '等待更多主题'
})
const headerSignals = computed(() => {
  const signals: string[] = []

  if (props.personaStateLabel) {
    signals.push(props.personaStateLabel)
  }

  signals.push(`关系 ${resolveWorkspaceRelationshipStageLabel(props.relationshipStage)}`)

  if (props.pendingProactiveCount > 0) {
    signals.push(`待处理主动 ${props.pendingProactiveCount}`)
  }

  if (props.recallCandidates.length > 0) {
    signals.push(`本轮召回 ${props.recallCandidates.length}`)
  }

  return signals
})
const renderItems = computed<SessionRenderItem[]>(() =>
  buildSessionRenderItems(props.activeSession?.messages ?? []),
)

function resolveAssistantGroupStatus(
  messages: TemporarySessionMessage[],
): TemporarySessionMessageStreamStatus {
  if (messages.some(message => message.streamStatus === 'failed')) {
    return 'failed'
  }

  if (messages.some(message => message.streamStatus === 'interrupted')) {
    return 'interrupted'
  }

  if (messages.some(message => message.streamStatus === 'streaming')) {
    return 'streaming'
  }

  return 'completed'
}

function buildSessionRenderItems(messages: TemporarySessionMessage[]): SessionRenderItem[] {
  return messages.reduce<SessionRenderItem[]>((items, message) => {
    if (message.role !== 'assistant') {
      return [...items, { kind: 'message', message }]
    }

    const groupId = message.groupId ?? message.messageId
    const lastItem = items.at(-1)

    if (lastItem?.kind === 'assistant-group' && lastItem.groupId === groupId) {
      const nextMessages = [...lastItem.messages, message]
      return [
        ...items.slice(0, -1),
        {
          ...lastItem,
          deliverySource: lastItem.deliverySource ?? message.deliverySource ?? null,
          messages: nextMessages,
          streamStatus: resolveAssistantGroupStatus(nextMessages),
        },
      ]
    }

    return [
      ...items,
      {
        deliverySource: message.deliverySource ?? null,
        groupId,
        kind: 'assistant-group',
        messages: [message],
        streamStatus: resolveAssistantGroupStatus([message]),
      },
    ]
  }, [])
}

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

  return '系统'
}

function resolveAssistantSliceLabel(sliceType: TemporarySessionMessageSliceType | undefined): null | string {
  if (sliceType === 'reflection') {
    return '理解'
  }

  if (sliceType === 'suggestion') {
    return '建议'
  }

  return null
}

function resolveAssistantStatusLabel(status: TemporarySessionMessageStreamStatus): null | string {
  return resolveWorkspaceStreamStatusLabel(status)
}

function resolveDeliverySourceLabel(source: null | TemporarySessionMessageDeliverySource): null | string {
  return resolveWorkspaceDeliverySourceLabel(source)
}

function resolveAssistantSliceClass(sliceType: TemporarySessionMessageSliceType | undefined) {
  if (sliceType === 'reflection') {
    return 'border-cyan-200/80 bg-cyan-50/80 dark:border-cyan-900/60 dark:bg-cyan-950/18'
  }

  if (sliceType === 'suggestion') {
    return 'border-emerald-200/80 bg-emerald-50/80 dark:border-emerald-900/60 dark:bg-emerald-950/18'
  }

  return 'border-slate-200/80 bg-white/96 dark:border-slate-800 dark:bg-slate-950/96'
}

function resolveAssistantGroupText(messages: TemporarySessionMessage[]): string {
  return messages
    .map(message => message.content.trim())
    .filter(Boolean)
    .join('\n\n')
}

function isSpeechTarget(groupId: string): boolean {
  return props.speechPlaybackTargetId === groupId
}

function resolveSpeechActionLabel(groupId: string): string {
  if (isSpeechTarget(groupId) && props.speechPlaybackStatus === 'synthesizing') {
    return '合成中'
  }

  if (isSpeechTarget(groupId) && props.speechPlaybackStatus === 'playing') {
    return '停止朗读'
  }

  if (isSpeechTarget(groupId) && props.speechPlaybackStatus === 'failed') {
    return '重试朗读'
  }

  return '朗读'
}

function handleSpeechAction(groupId: string) {
  if (isSpeechTarget(groupId) && props.speechPlaybackStatus === 'playing') {
    emit('stopSpeech')
    return
  }

  emit('playSpeech', groupId)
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
            {{ selectedLifeName ? '主会话区保持为默认焦点，新增的主动调度、流式状态和记忆召回只做轻量提示。' : '先选择或创建一个生命，再进入会话。' }}
          </p>
          <div
            v-if="headerSignals.length > 0"
            :class="['mt-2 flex flex-wrap gap-1.5']"
          >
            <span
              v-for="signal in headerSignals"
              :key="signal"
              :class="['rounded-full bg-slate-100 px-2.5 py-1 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300']"
            >
              {{ signal }}
            </span>
          </div>
        </div>

        <div :class="['flex items-center gap-2']">
          <button
            :class="['inline-flex items-center justify-center rounded-4 border border-slate-300 px-3 py-1.75 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 xl:hidden dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
            type="button"
            @click="emit('openContext')"
          >
            查看上下文
          </button>
          <button
            :class="['inline-flex items-center justify-center rounded-4 border border-slate-300 px-3 py-1.75 text-xs font-medium text-slate-800 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:hover:text-cyan-300']"
            :disabled="!canInteract"
            type="button"
            @click="emit('start')"
          >
            新建会话
          </button>
        </div>
      </div>
    </header>

    <div
      v-if="activeSession"
      :class="['flex min-h-0 flex-1 flex-col']"
    >
      <div
        v-if="activeSession.sessionDigest"
        :class="['border-b border-sky-200 bg-sky-50/75 px-4 py-2 dark:border-sky-900/70 dark:bg-sky-950/25']"
      >
        <div :class="['flex flex-wrap items-center justify-between gap-2']">
          <p :class="['text-xs font-medium text-sky-900 dark:text-sky-100']">
            较早内容已压缩为阶段摘要
          </p>
          <p :class="['text-[11px] leading-5 text-sky-700 dark:text-sky-200']">
            {{ sessionDigestHeadline }}
          </p>
        </div>
        <p :class="['mt-1 text-xs leading-5 text-sky-800 dark:text-sky-200']">
          {{ activeSession.sessionDigest.summary }}
        </p>
      </div>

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
            v-for="item in renderItems"
            :key="item.kind === 'assistant-group' ? item.groupId : item.message.messageId"
            :class="[
              'flex gap-2.5',
              item.kind === 'assistant-group'
                ? 'self-start'
                : item.message.role === 'user'
                  ? 'flex-row-reverse self-end'
                  : item.message.role === 'assistant'
                    ? 'self-start'
                    : 'self-center',
            ]"
          >
            <template v-if="item.kind === 'message' && item.message.role === 'system'">
              <div :class="['rounded-full border border-dashed border-slate-300 px-3 py-1 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-300']">
                {{ item.message.content }}
              </div>
            </template>

            <template v-else-if="item.kind === 'message'">
              <span
                :class="[
                  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  item.message.role === 'user'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-100',
                ]"
              >
                {{ avatarText(item.message.role) }}
              </span>

              <div
                :class="[
                  '-mt-0.5 min-w-0 max-w-[min(36rem,72vw)]',
                  item.message.role === 'user' ? 'items-end text-right' : 'items-start text-left',
                ]"
              >
                <p :class="['mb-0.5 text-[11px] leading-3.5 text-slate-500 dark:text-slate-400']">
                  {{ roleLabel(item.message.role) }}
                </p>
                <div
                  :class="[
                    'rounded-5 px-3 py-2 text-sm leading-6 shadow-sm',
                    item.message.role === 'user'
                      ? 'bg-cyan-600 text-left text-white shadow-cyan-900/10'
                      : 'border border-slate-200/80 bg-white/96 text-slate-900 dark:border-slate-800 dark:bg-slate-950/96 dark:text-slate-100',
                  ]"
                >
                  {{ item.message.content }}
                </div>
              </div>
            </template>

            <template v-else>
              <span
                :class="['inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-100']"
              >
                {{ avatarText('assistant') }}
              </span>

              <div :class="['-mt-0.5 min-w-0 max-w-[min(36rem,72vw)] text-left']">
                <div :class="['mb-1 flex flex-wrap items-center gap-2']">
                  <p :class="['text-[11px] leading-3.5 text-slate-500 dark:text-slate-400']">
                    {{ roleLabel('assistant') }}
                  </p>
                  <span
                    v-if="resolveDeliverySourceLabel(item.deliverySource)"
                    :class="['rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/45 dark:text-emerald-200']"
                  >
                    {{ resolveDeliverySourceLabel(item.deliverySource) }}
                  </span>
                  <span
                    v-if="resolveAssistantStatusLabel(item.streamStatus)"
                    :class="[
                      'rounded-full px-2 py-0.5 text-[10px] font-medium',
                      item.streamStatus === 'streaming'
                        ? 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/45 dark:text-cyan-200'
                        : item.streamStatus === 'interrupted'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/45 dark:text-amber-200'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950/45 dark:text-rose-200',
                    ]"
                  >
                    {{ resolveAssistantStatusLabel(item.streamStatus) }}
                  </span>
                  <button
                    v-if="speechPlaybackAvailable && resolveAssistantGroupText(item.messages)"
                    :class="[
                      'inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition',
                      isSpeechTarget(item.groupId) && speechPlaybackStatus === 'playing'
                        ? 'border-cyan-500 bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-200'
                        : 'border-slate-300 text-slate-700 hover:border-cyan-500 hover:text-cyan-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-cyan-500 dark:hover:text-cyan-300',
                    ]"
                    :disabled="item.streamStatus === 'streaming' || (isSpeechTarget(item.groupId) && speechPlaybackStatus === 'synthesizing')"
                    type="button"
                    @click="handleSpeechAction(item.groupId)"
                  >
                    {{ resolveSpeechActionLabel(item.groupId) }}
                  </button>
                </div>

                <div :class="['flex flex-col gap-2']">
                  <div
                    v-for="message in item.messages"
                    :key="message.messageId"
                    :class="[
                      'rounded-5 border px-3 py-2 text-sm leading-6 shadow-sm text-slate-900 dark:text-slate-100',
                      resolveAssistantSliceClass(message.sliceType),
                    ]"
                  >
                    <div
                      v-if="resolveAssistantSliceLabel(message.sliceType)"
                      :class="['mb-1.5']"
                    >
                      <span :class="['rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-white/8 dark:text-slate-300']">
                        {{ resolveAssistantSliceLabel(message.sliceType) }}
                      </span>
                    </div>
                    <div>{{ message.content }}</div>
                  </div>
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
            {{ selectedLifeName ? `开始和“${selectedLifeName}”对话` : '先准备一个数字生命' }}
          </h3>
          <p :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']">
            {{ selectedLifeName
              ? '直接发送第一条消息，系统会自动创建默认会话。'
              : '先从导航里创建生命或导入 AIRI 档案。'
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
