<script setup lang="ts">
import type {
  MemoryReadResponse,
  RelationReadResponse,
} from '@digital-life-capsule/life-customer-contracts'

import { computed, onMounted, reactive, watch } from 'vue'
import { useRouter } from 'vue-router'

import MiniappTabBar from '@/MiniappTabBar.vue'
import {
  findMiniappLifeLabel,
  formatMiniappSavedAt,
  getMiniappContinuationHint,
  getMiniappLifeInitial,
  getMiniappLifeTagline,
  getMiniappNotificationPermissionLabel,
  getMiniappNotificationSummary,
} from '@/display'
import {
  buildMiniappContext,
  listStoredSessions,
  miniappClient,
  miniappPreferences,
  miniappState,
} from '@/runtime'

interface RecentSessionDetail {
  memories: MemoryReadResponse
  relation: RelationReadResponse['relation']
}

const router = useRouter()
const sessionDetails = reactive<Record<string, RecentSessionDetail>>({})

const recentSessions = computed(() =>
  miniappState.userId ? listStoredSessions(miniappState.userId) : [],
)

const notificationSummary = computed(() =>
  getMiniappNotificationSummary({
    permission: miniappPreferences.notificationPermission,
    proactiveNotificationsEnabled: miniappPreferences.proactiveNotificationsEnabled,
  }),
)

async function ensureBaseData() {
  if (!miniappState.userId) {
    await router.replace('/')
    return false
  }

  if (miniappState.lives.length === 0)
    miniappState.lives = await miniappClient.listLives(miniappState.userId)

  return true
}

async function hydrateRecentSessions() {
  const ready = await ensureBaseData()
  if (!ready)
    return

  await Promise.all(recentSessions.value.map(async (session) => {
    if (sessionDetails[session.lifeId])
      return

    try {
      const context = buildMiniappContext(session.lifeId, session.sessionId)
      const [relationResult, memoryResult] = await Promise.all([
        miniappClient.readRelation({ context }),
        miniappClient.readContextMemories({ context, limit: 3 }),
      ])

      sessionDetails[session.lifeId] = {
        memories: memoryResult,
        relation: relationResult.relation,
      }
    }
    catch {
      sessionDetails[session.lifeId] = {
        memories: {
          privateMemories: [],
          sharedMemories: [],
        },
        relation: null,
      }
    }
  }))
}

function openRecentChat(lifeId: string) {
  void router.push({
    path: `/chat/${lifeId}`,
    query: {
      from: 'recent',
      reentry: 'true',
    },
  })
}

function openLifeHome(lifeId: string) {
  void router.push({
    path: `/life/${lifeId}`,
    query: {
      from: 'recent',
      reentry: 'true',
    },
  })
}

function openLifeDirectory() {
  void router.push('/lives')
}

onMounted(() => {
  void hydrateRecentSessions()
})

watch(recentSessions, () => {
  void hydrateRecentSessions()
})
</script>

<template>
  <main class="screen">
    <section class="page-surface">
      <header class="page-hero">
        <p class="eyebrow">
          最近
        </p>
        <h1>优先回到最近一次关系现场</h1>
        <p class="lead">
          这里会先收口最近会话和主动续接入口。通知没有开启，也不影响你先继续关系。
        </p>
      </header>

      <section class="inline-notice">
        <div>
          <p class="notice-title">
            通知状态：{{ getMiniappNotificationPermissionLabel(miniappPreferences.notificationPermission) }}
          </p>
          <p class="notice-copy">
            {{ notificationSummary }}
          </p>
        </div>
        <button class="ghost-button" @click="router.push('/account')">
          去我的设置
        </button>
      </section>

      <section v-if="recentSessions.length > 0" class="section-block">
        <div class="section-heading">
          <div>
            <h2>继续关系</h2>
            <p>先帮你回到最近一次仍然可继续的生命与话题。</p>
          </div>
        </div>

        <div class="life-list">
          <article
            v-for="session in recentSessions"
            :key="session.sessionId"
            class="life-row"
          >
            <div class="life-row-main">
              <div class="life-avatar">
                {{ getMiniappLifeInitial(session.lifeId) }}
              </div>
              <div class="life-copy">
                <div class="life-row-head">
                  <p class="life-title">
                    {{ findMiniappLifeLabel(session.lifeId, miniappState.lives) }}
                  </p>
                  <span class="status-pill subtle">{{ formatMiniappSavedAt(session.savedAt) }}</span>
                </div>
                <p class="life-tagline">
                  {{ getMiniappLifeTagline({ lifeId: session.lifeId }) }}
                </p>
                <p class="life-summary">
                  {{
                    getMiniappContinuationHint({
                      lifeSummary: miniappState.lives.find(item => item.lifeId === session.lifeId)?.summary,
                      memories: sessionDetails[session.lifeId]?.memories,
                      relation: sessionDetails[session.lifeId]?.relation,
                    })
                  }}
                </p>
              </div>
            </div>

            <div class="action-row compact">
              <button class="primary-button" @click="openRecentChat(session.lifeId)">
                继续聊天
              </button>
              <button class="ghost-button" @click="openLifeHome(session.lifeId)">
                回到主页
              </button>
            </div>
          </article>
        </div>
      </section>

      <section v-else class="empty-panel">
        <p class="empty-title">
          这里还没有最近关系
        </p>
        <p class="empty-copy">
          先从任意一个生命开始聊一轮，之后“最近”会自动变成你的默认继续入口。
        </p>
        <button class="primary-button" @click="openLifeDirectory">
          去看看生命
        </button>
      </section>
    </section>

    <MiniappTabBar />
  </main>
</template>
