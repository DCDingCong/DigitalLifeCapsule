<script setup lang="ts">
import type {
  MemoryReadResponse,
  RelationReadResponse,
} from '@digital-life-capsule/life-customer-contracts'

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  getMiniappBoundaryStateLabel,
  getMiniappContinuationHint,
  getMiniappHomePrimaryLabel,
  getMiniappLifeInitial,
  getMiniappLifeLabel,
  getMiniappLifeTagline,
  getMiniappRecoveryHint,
  getMiniappRelationStateLabel,
  pickMiniappTopicSummary,
} from '@/display'
import {
  buildMiniappContext,
  loadStoredSession,
  miniappClient,
  miniappState,
} from '@/runtime'

const route = useRoute()
const router = useRouter()

const isLoading = ref(true)
const errorMessage = ref('')
const relation = ref<RelationReadResponse['relation']>(null)
const memories = ref<MemoryReadResponse>({
  privateMemories: [],
  sharedMemories: [],
})

const lifeId = computed(() => route.params.lifeId as string)
const fromPage = computed(() => route.query.from === 'recent' ? 'recent' : 'lives')
const cameFromReentry = computed(() => route.query.reentry === 'true')
const storedSession = computed(() =>
  miniappState.userId ? loadStoredSession(lifeId.value, miniappState.userId) : null,
)
const currentLife = computed(() =>
  miniappState.lives.find(item => item.lifeId === lifeId.value) ?? null,
)
const lifeLabel = computed(() =>
  getMiniappLifeLabel({
    displayName: currentLife.value?.displayName,
    lifeId: lifeId.value,
  }),
)
const continuationHint = computed(() =>
  getMiniappContinuationHint({
    lifeSummary: currentLife.value?.summary,
    memories: memories.value,
    relation: relation.value,
  }),
)
const recoveryHint = computed(() =>
  getMiniappRecoveryHint({
    hasSession: Boolean(storedSession.value),
    reentry: cameFromReentry.value,
  }),
)
const topicSummary = computed(() => pickMiniappTopicSummary(memories.value))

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

async function loadLifeHome() {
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
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命主页加载失败，请稍后再试。'
  }
  finally {
    isLoading.value = false
  }
}

function goBack() {
  void router.push(fromPage.value === 'recent' ? '/recent' : '/lives')
}

function openChat() {
  void router.push({
    path: `/chat/${lifeId.value}`,
    query: {
      from: fromPage.value,
      reentry: cameFromReentry.value ? 'true' : undefined,
    },
  })
}

onMounted(() => {
  void loadLifeHome()
})

watch(lifeId, () => {
  void loadLifeHome()
})
</script>

<template>
  <main class="screen secondary-screen">
    <section class="page-surface">
      <header class="secondary-topbar">
        <button class="ghost-button" @click="goBack">
          {{ fromPage === 'recent' ? '返回最近' : '返回生命' }}
        </button>
      </header>

      <section class="life-hero">
        <div class="life-avatar large">
          {{ getMiniappLifeInitial(lifeId) }}
        </div>
        <div class="hero-copy">
          <p class="eyebrow">
            生命主页
          </p>
          <h1>{{ lifeLabel }}</h1>
          <p class="lead">
            {{ getMiniappLifeTagline({ lifeId, summary: currentLife?.summary }) }}
          </p>
        </div>
      </section>

      <section class="inline-notice">
        <div>
          <p class="notice-title">
            关系承接
          </p>
          <p class="notice-copy">
            {{ recoveryHint }}
          </p>
        </div>
        <span class="status-pill">
          {{ getMiniappRelationStateLabel(relation?.relationshipState) }}
        </span>
      </section>

      <section v-if="!isLoading" class="detail-stack">
        <article class="detail-panel">
          <p class="detail-label">
            和你的关系
          </p>
          <h2>{{ continuationHint }}</h2>
          <p class="detail-copy">
            边界状态：{{ getMiniappBoundaryStateLabel(relation?.boundaryState) }}，亲密度 {{ relation?.intimacyScore ?? 0 }}。
          </p>
        </article>

        <article class="detail-panel subtle-panel">
          <p class="detail-label">
            最近可从哪里继续
          </p>
          <p class="detail-copy">
            {{
              topicSummary
                ? `你们最近停在“${topicSummary}”附近，可以从那句没说完的话继续。`
                : '当前还没有明确的未完话题，也可以从一句很轻的话开始重新靠近。'
            }}
          </p>
        </article>
      </section>

      <section v-else class="empty-panel">
        <p class="empty-copy">
          正在装配这位生命和你的当前关系语境…
        </p>
      </section>

      <section class="action-row">
        <button
          class="primary-button"
          :disabled="currentLife?.isAvailable === false"
          @click="openChat"
        >
          {{ getMiniappHomePrimaryLabel(Boolean(storedSession)) }}
        </button>
        <button class="ghost-button" @click="goBack">
          {{ fromPage === 'recent' ? '回到最近' : '回到生命列表' }}
        </button>
      </section>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </section>
  </main>
</template>
