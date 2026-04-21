<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { getStudioAuditActionLabel, getStudioLifeLabel, getStudioTargetTypeLabel } from '@/display'
import { bootstrapStudioLives, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const router = useRouter()
const errorMessage = ref('')
const isLoading = ref(true)
const workbench = ref<Awaited<ReturnType<typeof studioClient.getAdminWorkbench>> | null>(null)

async function loadWorkbench() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    workbench.value = await studioClient.getAdminWorkbench()
    studioState.lives = workbench.value.lives
    await bootstrapStudioLives()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '控制台加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadWorkbench()
})
</script>

<template>
  <StudioShell
    description="从这里总览后台当前状态，继续进入生命管理、配置中台、真实预览和发布回滚。"
    title="控制台"
  >
    <section class="hero-panel">
      <div>
        <h2 class="hero-title">
          正式后台已经进入发布闭环阶段
        </h2>
        <p class="hero-copy">
          现在我们可以直接在后台完成生命对象维护、平台级配置发布、真实预览、整包发布和回滚。
        </p>
      </div>
      <div class="action-grid">
        <button class="secondary-button" @click="router.push('/config-center')">
          进入配置中台
        </button>
        <button class="primary-button" @click="router.push('/lives/new')">
          创建虚拟生命
        </button>
      </div>
    </section>

    <div class="dashboard-columns">
      <div class="dashboard-primary">
        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>核心指标</h2>
              <p>先看生命草稿、已发布和在线状态，再决定下一步操作。</p>
            </div>
          </header>

          <div v-if="isLoading" class="empty-state">
            正在加载控制台指标…
          </div>
          <div v-else class="metric-grid">
            <article class="metric-card">
              <p class="metric-label">生命总数</p>
              <p class="metric-value">{{ workbench?.lives.length ?? 0 }}</p>
            </article>
            <article class="metric-card">
              <p class="metric-label">草稿生命</p>
              <p class="metric-value">{{ workbench?.metrics.draftCount ?? 0 }}</p>
            </article>
            <article class="metric-card">
              <p class="metric-label">已发布生命</p>
              <p class="metric-value">{{ workbench?.metrics.publishedCount ?? 0 }}</p>
            </article>
            <article class="metric-card">
              <p class="metric-label">当前在线</p>
              <p class="metric-value">{{ workbench?.metrics.onlineCount ?? 0 }}</p>
            </article>
          </div>
        </section>

        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>待发布生命</h2>
              <p>这些生命仍处于草稿态，建议先进入预览或待发布包生成流程。</p>
            </div>
          </header>

          <div v-if="isLoading" class="empty-state">
            正在加载待发布生命…
          </div>
          <div v-else-if="(workbench?.pendingPublishes.length ?? 0) === 0" class="empty-state">
            当前没有待发布的生命草稿。
          </div>
          <ul v-else class="compact-list">
            <li v-for="life in workbench?.pendingPublishes ?? []" :key="life.lifeId" class="list-card">
              <div>
                <p class="item-title">
                  {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
                </p>
                <p class="item-meta">
                  {{ life.summary }}
                </p>
              </div>
              <div class="action-row">
                <button class="ghost-button" @click="router.push(`/lives/${life.lifeId}`)">
                  编辑生命
                </button>
                <button class="secondary-button" @click="router.push(`/preview/${life.lifeId}`)">
                  进入预览
                </button>
                <button class="primary-button" @click="router.push(`/publish-center?lifeId=${life.lifeId}`)">
                  待发布包
                </button>
              </div>
            </li>
          </ul>
        </section>
      </div>

      <div class="dashboard-secondary">
        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>最近编辑的生命</h2>
              <p>优先继续最近改动过的生命对象。</p>
            </div>
          </header>
          <div v-if="isLoading" class="empty-state">
            正在加载最近生命…
          </div>
          <ul v-else class="compact-list">
            <li v-for="life in (workbench?.lives ?? []).slice(0, 4)" :key="life.lifeId" class="list-card">
              <div>
                <p class="item-title">
                  {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
                </p>
                <p class="item-meta">
                  {{ life.status === 'published' ? '已发布' : '草稿' }} / {{ life.isAvailable ? '在线' : '下线' }}
                </p>
              </div>
              <button class="ghost-button" @click="router.push(`/lives/${life.lifeId}`)">
                继续处理
              </button>
            </li>
          </ul>
        </section>

        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>最新审计留痕</h2>
              <p>发布、预览、敏感读取和回滚都会在这里留下记录。</p>
            </div>
          </header>
          <div v-if="isLoading" class="empty-state">
            正在加载审计记录…
          </div>
          <ol v-else class="timeline-list">
            <li v-for="log in workbench?.recentAuditLogs ?? []" :key="log.logId" class="timeline-item">
              <div class="timeline-dot" />
              <div class="timeline-content timeline-content-wide">
                <div class="timeline-headline">
                  <p class="timeline-title">
                    {{ getStudioAuditActionLabel(log.action) }}
                  </p>
                  <span class="status-badge draft">
                    {{ getStudioTargetTypeLabel(log.targetType) }}
                  </span>
                </div>
                <p class="timeline-meta">
                  {{ log.actor }} / {{ new Date(log.createdAt).toLocaleString('zh-CN') }}
                </p>
                <p class="item-meta">
                  {{ log.reason }}
                </p>
              </div>
            </li>
          </ol>
        </section>
      </div>
    </div>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>
