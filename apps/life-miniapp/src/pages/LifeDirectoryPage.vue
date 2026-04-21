<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { findMiniappLifeLabel, formatMiniappSavedAt, getMiniappLifeLabel } from '@/display'
import { listStoredSessions, miniappClient, miniappState } from '@/runtime'

const router = useRouter()
const errorMessage = ref('')

const recentSessions = computed(() =>
  miniappState.userId ? listStoredSessions(miniappState.userId) : [],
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

async function openLife(lifeId: string, options?: { reentry?: boolean }) {
  miniappState.currentLifeId = lifeId
  await router.push({
    path: `/chat/${lifeId}`,
    query: options?.reentry ? { reentry: 'true' } : undefined,
  })
}

onMounted(() => {
  void loadLives()
})
</script>

<template>
  <main class="screen">
    <section class="page-card">
      <header class="page-header">
        <div>
          <p class="eyebrow">
            统一生命目录
          </p>
          <h1>选择一个数字生命开始对话</h1>
        </div>
        <button class="ghost-button" @click="router.push('/')">
          切换登录
        </button>
      </header>

      <p class="lead">
        当前用户：{{ miniappState.displayName || miniappState.userId }}
      </p>

      <div class="life-grid">
        <article v-for="life in miniappState.lives" :key="life.lifeId" class="life-card">
          <p class="life-name">
            {{ getMiniappLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
          </p>
          <p class="life-summary">
            {{ life.summary }}
          </p>
          <button class="primary-button" @click="openLife(life.lifeId)">
            进入会话
          </button>
        </article>
      </div>

      <section class="reentry-panel">
        <header class="sub-header">
          <h2>最近回流恢复</h2>
          <p>优先恢复完整会话，如果会话缺失，再退回生命主页。</p>
        </header>
        <div v-if="recentSessions.length === 0" class="empty-state">
          还没有最近会话，先进入任意生命聊一轮。
        </div>
        <ul v-else class="session-list">
          <li v-for="session in recentSessions" :key="session.sessionId" class="session-item">
            <div>
              <p class="session-title">
                {{ findMiniappLifeLabel(session.lifeId, miniappState.lives) }}
              </p>
              <p class="session-meta">
                最近保存：{{ formatMiniappSavedAt(session.savedAt) }}
              </p>
            </div>
            <button class="secondary-button" @click="openLife(session.lifeId, { reentry: true })">
              恢复最近会话
            </button>
          </li>
        </ul>
      </section>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </section>
  </main>
</template>
