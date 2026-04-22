<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import MiniappTabBar from '@/MiniappTabBar.vue'
import {
  getMiniappLifeActionLabel,
  getMiniappLifeInitial,
  getMiniappLifeLabel,
  getMiniappLifeTagline,
} from '@/display'
import { listStoredSessions, miniappClient, miniappState } from '@/runtime'

const router = useRouter()
const errorMessage = ref('')

const recentSessions = computed(() =>
  miniappState.userId ? listStoredSessions(miniappState.userId) : [],
)
const recentSessionMap = computed(() =>
  new Map(recentSessions.value.map(session => [session.lifeId, session])),
)

async function loadLives() {
  if (!miniappState.userId) {
    await router.replace('/')
    return
  }

  try {
    miniappState.lives = await miniappClient.listLives(miniappState.userId)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命目录加载失败。'
  }
}

async function openPrimaryAction(lifeId: string, isAvailable: boolean) {
  if (!isAvailable)
    return

  miniappState.currentLifeId = lifeId
  if (recentSessionMap.value.has(lifeId)) {
    await router.push({
      path: `/chat/${lifeId}`,
      query: { from: 'lives' },
    })
    return
  }

  await router.push({
    path: `/life/${lifeId}`,
    query: { from: 'lives' },
  })
}

async function openLifeHome(lifeId: string) {
  miniappState.currentLifeId = lifeId
  await router.push({
    path: `/life/${lifeId}`,
    query: { from: 'lives' },
  })
}

onMounted(() => {
  void loadLives()
})
</script>

<template>
  <main class="screen">
    <section class="page-surface">
      <header class="page-hero">
        <p class="eyebrow">
          生命
        </p>
        <h1>今天想和谁继续？</h1>
        <p class="lead">
          当前账号：{{ miniappState.displayName || miniappState.userId }}。这里优先承接“选一个生命开始”与“回到已建立的关系”两种动作。
        </p>
      </header>

      <div class="life-list">
        <article v-for="life in miniappState.lives" :key="life.lifeId" class="life-row">
          <div class="life-row-main">
            <div class="life-avatar">
              {{ getMiniappLifeInitial(life.lifeId) }}
            </div>
            <div class="life-copy">
              <div class="life-row-head">
                <p class="life-title">
                  {{ getMiniappLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
                </p>
                <span class="status-pill" :class="life.isAvailable ? 'success' : 'muted'">
                  {{ recentSessionMap.has(life.lifeId) ? '继续关系' : '初次认识' }}
                </span>
              </div>
              <p class="life-tagline">
                {{ getMiniappLifeTagline({ lifeId: life.lifeId, summary: life.summary }) }}
              </p>
              <p class="life-summary">
                {{ life.summary }}
              </p>
            </div>
          </div>

          <div class="action-row compact">
            <button
              class="primary-button"
              :disabled="!life.isAvailable"
              @click="openPrimaryAction(life.lifeId, life.isAvailable)"
            >
              {{
                getMiniappLifeActionLabel({
                  hasStoredSession: recentSessionMap.has(life.lifeId),
                  isAvailable: life.isAvailable,
                })
              }}
            </button>
            <button class="ghost-button" @click="openLifeHome(life.lifeId)">
              查看主页
            </button>
          </div>
        </article>
      </div>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </section>

    <MiniappTabBar />
  </main>
</template>
