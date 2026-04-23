<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { getStudioLifeLabel, getStudioStatusLabel } from '@/display'
import {
  buildLifeAvailabilityPath,
  buildLifeDetailPath,
  buildLifePreviewPath,
  buildLifeReleaseRecordsPath,
} from '@/life-route'
import { studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const router = useRouter()
const errorMessage = ref('')
const isLoading = ref(true)
const lives = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspaces>>>([])

async function loadLives() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    lives.value = await studioClient.getAdminLifeWorkspaces()
    studioState.lives = lives.value
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '生命列表加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadLives()
})
</script>

<template>
  <StudioShell
    description="这里是生命管理的正式入口，先选生命，再进入详情、预览、发布记录或上下线工作台。"
    title="生命管理"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>生命列表</h2>
          <p>统一查看生命对象、当前状态、上线状态和最近更新时间。</p>
        </div>
        <button class="primary-button" @click="router.push('/lives/new')">
          创建生命
        </button>
      </header>

      <div v-if="isLoading" class="empty-state">
        正在加载生命列表…
      </div>
      <div v-else-if="lives.length === 0" class="empty-state">
        当前还没有任何生命对象，请先创建第一条生命草稿。
      </div>
      <div v-else class="table-shell">
        <table class="ops-table">
          <thead>
            <tr>
              <th>生命</th>
              <th>发布状态</th>
              <th>在线状态</th>
              <th>最近更新时间</th>
              <th class="align-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="life in lives" :key="life.lifeId">
              <td>
                <div>
                  <p class="item-title">
                    {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
                  </p>
                  <p class="item-meta">
                    {{ life.summary }}
                  </p>
                </div>
              </td>
              <td>{{ getStudioStatusLabel(life.status) }}</td>
              <td>{{ life.isAvailable ? '在线' : '下线' }}</td>
              <td>{{ new Date(life.updatedAt).toLocaleString('zh-CN') }}</td>
              <td class="align-right">
                <div class="table-actions">
                  <button class="ghost-button" @click="router.push(buildLifeDetailPath(life.lifeId))">
                    详情
                  </button>
                  <button class="ghost-button" @click="router.push(buildLifePreviewPath(life.lifeId))">
                    预览
                  </button>
                  <button class="ghost-button" @click="router.push(buildLifeReleaseRecordsPath(life.lifeId))">
                    发布记录
                  </button>
                  <button class="secondary-button" @click="router.push(buildLifeAvailabilityPath(life.lifeId))">
                    上下线
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>
