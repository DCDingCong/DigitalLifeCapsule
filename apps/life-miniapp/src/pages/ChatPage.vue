<script setup lang="ts">
import type {
  MemoryReadResponse,
  RelationReadResponse,
  SessionTurnResponse,
} from '@digital-life-capsule/life-customer-contracts'

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  getMiniappChatOpeningLine,
  getMiniappContinuationHint,
  getMiniappLifeInitial,
  getMiniappLifeLabel,
  getMiniappLifeTagline,
  getMiniappRecoveryHint,
} from '@/display'
import {
  buildMiniappContext,
  loadStoredSession,
  miniappClient,
  miniappState,
  persistStoredSession,
} from '@/runtime'

interface ChatMessage {
  content: string
  role: 'assistant' | 'system' | 'user'
}

const route = useRoute()
const router = useRouter()

const draft = ref('')
const errorMessage = ref('')
const isLoading = ref(true)
const isSending = ref(false)
const relation = ref<RelationReadResponse['relation']>(null)
const memories = ref<MemoryReadResponse>({
  privateMemories: [],
  sharedMemories: [],
})
const messages = ref<ChatMessage[]>([])

const lifeId = computed(() => route.params.lifeId as string)
const fromPage = computed(() => route.query.from === 'recent' ? 'recent' : 'lives')
const currentLife = computed(() =>
  miniappState.lives.find(item => item.lifeId === lifeId.value) ?? null,
)
const currentLifeLabel = computed(() =>
  getMiniappLifeLabel({
    displayName: currentLife.value?.displayName,
    lifeId: lifeId.value,
  }),
)
const storedSession = computed(() =>
  miniappState.userId ? loadStoredSession(lifeId.value, miniappState.userId) : null,
)
const reentryHint = computed(() =>
  getMiniappRecoveryHint({
    hasSession: Boolean(storedSession.value),
    reentry: route.query.reentry === 'true',
  }),
)
const continuationHint = computed(() =>
  getMiniappContinuationHint({
    lifeSummary: currentLife.value?.summary,
    memories: memories.value,
    relation: relation.value,
  }),
)

async function ensureBaseData() {
  if (!miniappState.userId) {
    await router.replace('/')
    return false
  }

  if (miniappState.lives.length === 0)
    miniappState.lives = await miniappClient.listLives(miniappState.userId)

  miniappState.currentLifeId = lifeId.value
  return true
}

function seedOpeningMessage() {
  if (messages.value.length > 0)
    return

  messages.value = [
    {
      content: getMiniappChatOpeningLine({
        hasSession: Boolean(storedSession.value),
        lifeLabel: currentLifeLabel.value,
        memories: memories.value,
        relation: relation.value,
      }),
      role: 'assistant',
    },
  ]
}

async function refreshContext() {
  const ready = await ensureBaseData()
  if (!ready)
    return

  isLoading.value = true
  errorMessage.value = ''

  try {
    const context = buildMiniappContext(lifeId.value, storedSession.value?.sessionId)
    const [relationResult, memoryResult] = await Promise.all([
      miniappClient.readRelation({ context }),
      miniappClient.readContextMemories({ context, limit: 3 }),
    ])

    relation.value = relationResult.relation
    memories.value = memoryResult
    seedOpeningMessage()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '会话语境加载失败，请稍后再试。'
  }
  finally {
    isLoading.value = false
  }
}

async function sendTurn() {
  if (!draft.value.trim())
    return

  isSending.value = true
  errorMessage.value = ''

  try {
    const context = buildMiniappContext(lifeId.value, storedSession.value?.sessionId)
    messages.value.push({
      content: draft.value,
      role: 'user',
    })

    const response: SessionTurnResponse = await miniappClient.sendTurn({
      context,
      userMessage: draft.value,
    })

    persistStoredSession({
      lifeId: lifeId.value,
      sessionId: response.session.sessionId,
      userId: miniappState.userId,
    })

    messages.value.push({
      content: response.reply,
      role: 'assistant',
    })
    draft.value = ''
    await refreshContext()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '发送失败，请稍后重试。'
  }
  finally {
    isSending.value = false
  }
}

function goBack() {
  void router.push({
    path: `/life/${lifeId.value}`,
    query: { from: fromPage.value },
  })
}

function openLifeHome() {
  void router.push({
    path: `/life/${lifeId.value}`,
    query: { from: fromPage.value },
  })
}

onMounted(() => {
  void refreshContext()
})

watch(lifeId, () => {
  messages.value = []
  void refreshContext()
})
</script>

<template>
  <main class="screen secondary-screen">
    <section class="page-surface">
      <header class="secondary-topbar">
        <button class="ghost-button" @click="goBack">
          {{ fromPage === 'recent' ? '返回最近' : '返回主页' }}
        </button>
        <button class="ghost-button" @click="openLifeHome">
          查看主页
        </button>
      </header>

      <header class="chat-hero">
        <div class="life-avatar">
          {{ getMiniappLifeInitial(lifeId) }}
        </div>
        <div>
          <p class="eyebrow">
            会话页
          </p>
          <h1>{{ currentLifeLabel }}</h1>
          <p class="lead compact-lead">
            {{ getMiniappLifeTagline({ lifeId, summary: currentLife?.summary }) }}
          </p>
        </div>
      </header>

      <section class="context-banner">
        <p class="context-title">
          {{ reentryHint }}
        </p>
        <p class="context-copy">
          {{ continuationHint }}
        </p>
      </section>

      <section class="chat-panel">
        <div class="chat-log formal-chat">
          <article v-if="isLoading && messages.length === 0" class="chat-bubble system">
            正在装配这次会话的当前语境…
          </article>
          <article v-for="(message, index) in messages" :key="`${message.role}-${index}`" :class="['chat-bubble', message.role]">
            {{ message.content }}
          </article>
        </div>

        <div class="composer">
          <textarea
            v-model="draft"
            class="composer-input"
            placeholder="输入一句你想继续的话…"
            rows="4"
          />
          <button class="primary-button" :disabled="isSending" @click="sendTurn">
            {{ isSending ? '发送中…' : '发送' }}
          </button>
        </div>
      </section>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </section>
  </main>
</template>
