<script setup lang="ts">
import type {
  LifeDirectoryEntry,
  MemoryReadResponse,
  RelationReadResponse,
  SessionTurnResponse,
} from '@digital-life-capsule/life-customer-contracts'

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  getMiniappBoundaryStateLabel,
  getMiniappLifeLabel,
  getMiniappRelationStateLabel,
} from '@/display'
import { resolveProactiveReentryTarget } from '@/multi-end-policies'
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
const isSending = ref(false)
const relation = ref<RelationReadResponse['relation']>(null)
const memories = ref<MemoryReadResponse>({
  privateMemories: [],
  sharedMemories: [],
})
const messages = ref<ChatMessage[]>([])

const lifeId = computed(() => route.params.lifeId as string)
const currentLife = computed(() =>
  miniappState.lives.find((item: LifeDirectoryEntry) => item.lifeId === lifeId.value) ?? null,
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

async function refreshContext() {
  if (!miniappState.userId) {
    await router.replace('/')
    return
  }

  const context = buildMiniappContext(lifeId.value, storedSession.value?.sessionId)
  const [relationResult, memoryResult] = await Promise.all([
    miniappClient.readRelation({ context }),
    miniappClient.readContextMemories({ context, limit: 5 }),
  ])

  relation.value = relationResult.relation
  memories.value = memoryResult
}

async function sendTurn() {
  if (!draft.value.trim()) {
    return
  }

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

function triggerReentry() {
  const target = resolveProactiveReentryTarget({
    hasLifeContext: true,
    hasSessionContext: Boolean(storedSession.value),
    lifeAvailable: Boolean(currentLife.value),
  })

  if (target === 'chat') {
    messages.value.push({
      content: `已恢复到你和 ${currentLifeLabel.value} 最近一次会话，我们会沿用上次语境继续。`,
      role: 'system',
    })
    return
  }

  if (target === 'life-home') {
    messages.value.push({
      content: '找不到最近会话，但生命仍可用，已退回生命主页语境。',
      role: 'system',
    })
    return
  }

  void router.push('/lives')
}

onMounted(async () => {
  if (!miniappState.userId) {
    await router.replace('/')
    return
  }

  await refreshContext()
  if (route.query.reentry === 'true') {
    triggerReentry()
  }
})

watch(lifeId, () => {
  messages.value = []
  void refreshContext()
})
</script>

<template>
  <main class="screen">
    <section class="page-card">
      <header class="page-header">
        <div>
          <p class="eyebrow">
            会话页
          </p>
          <h1>{{ currentLifeLabel }}</h1>
        </div>
        <div class="header-actions">
          <button class="ghost-button" @click="router.push('/lives')">
            返回生命目录
          </button>
          <button class="secondary-button" @click="triggerReentry">
            模拟主动回流
          </button>
        </div>
      </header>

      <div class="context-grid">
        <article class="context-card">
          <h2>关系概况</h2>
          <p>状态：{{ getMiniappRelationStateLabel(relation?.relationshipState) }}</p>
          <p>边界：{{ getMiniappBoundaryStateLabel(relation?.boundaryState) }}</p>
          <p>亲密度：{{ relation?.intimacyScore ?? 0 }}</p>
        </article>
        <article class="context-card">
          <h2>共享记忆</h2>
          <ul v-if="memories.sharedMemories.length > 0" class="compact-list">
            <li v-for="memory in memories.sharedMemories" :key="memory.memoryId">
              {{ memory.summary }}
            </li>
          </ul>
          <p v-else class="empty-state">
            这位生命当前还没有公开展示的共享记忆。
          </p>
        </article>
        <article class="context-card">
          <h2>私有记忆</h2>
          <ul v-if="memories.privateMemories.length > 0" class="compact-list">
            <li v-for="memory in memories.privateMemories" :key="memory.memoryId">
              {{ memory.summary }}
            </li>
          </ul>
          <p v-else class="empty-state">
            你和这位生命之间暂时还没有沉淀出的私有记忆。
          </p>
        </article>
      </div>

      <section class="chat-panel">
        <div class="chat-log">
          <article v-for="(message, index) in messages" :key="`${message.role}-${index}`" :class="['chat-bubble', message.role]">
            {{ message.content }}
          </article>
          <article v-if="messages.length === 0" class="chat-bubble system">
            先发一条消息，我们会用真实 `life-hub` 返回的数据继续这段关系。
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
            {{ isSending ? '发送中…' : '发送并继续会话' }}
          </button>
        </div>
      </section>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </section>
  </main>
</template>
