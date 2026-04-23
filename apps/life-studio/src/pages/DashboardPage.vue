<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { getStudioAuditActionLabel, getStudioLifeLabel, getStudioTargetTypeLabel } from '@/display'
import { buildLifeDetailPath, buildLifePreviewPath } from '@/life-route'
import { bootstrapStudioLives, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const router = useRouter()
const errorMessage = ref('')
const isLoading = ref(true)
const workbench = ref<Awaited<ReturnType<typeof studioClient.getAdminWorkbench>> | null>(null)
const dashboardStats = computed(() => {
  return [
    {
      accent: 'indigo',
      icon: 'LF',
      label: '生命总数',
      value: workbench.value?.lives.length ?? 0,
    },
    {
      accent: 'amber',
      icon: 'DR',
      label: '草稿生命',
      value: workbench.value?.metrics.draftCount ?? 0,
    },
    {
      accent: 'mint',
      icon: 'PB',
      label: '已发布数',
      value: workbench.value?.metrics.publishedCount ?? 0,
    },
    {
      accent: 'slate',
      icon: 'ON',
      label: '当前在线',
      value: workbench.value?.metrics.onlineCount ?? 0,
    },
  ]
})
const recentLives = computed(() => (workbench.value?.lives ?? []).slice(0, 5))
const pendingLives = computed(() => workbench.value?.pendingPublishes ?? [])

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

function getAuditTone(action: string) {
  if (action === 'rollback' || action === 'read-sensitive')
    return 'risk'
  if (action === 'publish')
    return 'success'
  return 'neutral'
}
</script>

<template>
  <StudioShell
    description="从这里总览后台当前状态，继续进入生命管理、配置中台、真实预览和发布回滚。"
    title="控制台"
  >
    <section class="hero-stats-grid">
      <article v-for="stat in dashboardStats" :key="stat.label" :class="['metric-card', 'dashboard-metric-card', `dashboard-metric-card-${stat.accent}`]">
        <div class="dashboard-metric-top">
          <p class="metric-label">{{ stat.label }}</p>
          <span class="dashboard-metric-icon">{{ stat.icon }}</span>
        </div>
        <p class="metric-value">{{ stat.value }}</p>
      </article>
    </section>

    <section class="panel-card quick-actions-panel">
      <div class="quick-actions-copy">
        <p class="quick-actions-kicker">Quick Actions</p>
        <h2>高频入口</h2>
      </div>
      <div class="quick-actions-row">
        <button class="ghost-button quick-action-button" @click="router.push('/lives/new')">
          创建生命
        </button>
        <button class="ghost-button quick-action-button" @click="router.push('/config-center')">
          配置中台
        </button>
        <button class="ghost-button quick-action-button" @click="router.push(buildLifePreviewPath(pendingLives[0]?.lifeId ?? recentLives[0]?.lifeId ?? ''))" :disabled="!(pendingLives[0]?.lifeId ?? recentLives[0]?.lifeId)">
          一键预览
        </button>
        <button class="ghost-button quick-action-button" @click="router.push(`/publish-center?lifeId=${pendingLives[0]?.lifeId ?? ''}`)" :disabled="!pendingLives[0]?.lifeId">
          待发布包
        </button>
      </div>
    </section>

    <div class="dashboard-columns">
      <div class="dashboard-primary">
        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>最近编辑的生命</h2>
              <p>最近发生编辑的生命会优先出现在这里，点击整行就能继续进入工作台。</p>
            </div>
          </header>

          <div v-if="isLoading" class="empty-state">
            正在加载最近生命…
          </div>
          <div v-else-if="recentLives.length === 0" class="empty-state">
            当前还没有可继续处理的生命。
          </div>
          <div v-else class="panel-scroll-body">
            <div class="dashboard-feed-list">
            <button
              v-for="life in recentLives"
              :key="life.lifeId"
              class="dashboard-feed-item"
              type="button"
              @click="router.push(buildLifeDetailPath(life.lifeId))"
            >
              <div class="dashboard-feed-avatar">
                {{ life.displayName.slice(0, 1) }}
              </div>
              <div class="dashboard-feed-copy">
                <p class="item-title">{{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}</p>
                <p class="item-meta">{{ life.summary }}</p>
              </div>
              <div class="dashboard-feed-meta">
                <span :class="['status-badge', life.status === 'published' ? 'published' : 'draft']">
                  {{ life.status === 'published' ? '已发布' : '草稿' }}
                </span>
                <span class="dashboard-feed-time">{{ new Date(life.updatedAt).toLocaleString('zh-CN') }}</span>
              </div>
            </button>
            </div>
          </div>
        </section>

        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>待发布生命</h2>
              <p>这些生命仍停留在草稿或预发布阶段，建议先做预览，再进入发布中心。</p>
            </div>
          </header>

          <div v-if="isLoading" class="empty-state">
            正在加载待发布生命…
          </div>
          <div v-else-if="pendingLives.length === 0" class="empty-state">
            当前没有待发布的生命草稿。
          </div>
          <div v-else class="panel-scroll-body">
            <div class="dashboard-pending-grid">
              <article v-for="life in pendingLives" :key="life.lifeId" class="preview-card dashboard-pending-card">
              <div>
                <p class="item-title">{{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}</p>
                <p class="item-meta">{{ life.summary }}</p>
              </div>
              <div class="action-row">
                <button class="ghost-button" @click="router.push(buildLifeDetailPath(life.lifeId))">
                  编辑生命
                </button>
                <button class="secondary-button" @click="router.push(buildLifePreviewPath(life.lifeId))">
                  进入预览
                </button>
                <button class="primary-button" @click="router.push(`/publish-center?lifeId=${life.lifeId}`)">
                  待发布包
                </button>
              </div>
              </article>
            </div>
          </div>
        </section>
      </div>

      <section class="panel-card dashboard-audit-panel">
        <header class="section-heading">
          <div>
            <h2>最新审计动态</h2>
            <p>用颜色区分回滚、敏感复核、发布和普通更新，方便快速判断高风险动作。</p>
          </div>
        </header>

        <div v-if="isLoading" class="empty-state">
          正在加载审计记录…
        </div>
        <div v-else class="panel-scroll-body">
          <ol class="timeline-list dashboard-audit-timeline">
            <li v-for="log in workbench?.recentAuditLogs ?? []" :key="log.logId" class="timeline-item">
              <div :class="['timeline-dot', `timeline-dot-${getAuditTone(log.action)}`]" />
              <div class="timeline-content timeline-content-wide dashboard-audit-entry">
                <div class="timeline-headline">
                  <p class="timeline-title">
                    {{ getStudioAuditActionLabel(log.action) }}
                  </p>
                  <span :class="['status-badge', getAuditTone(log.action) === 'success' ? 'published' : getAuditTone(log.action) === 'risk' ? 'failed' : 'archived']">
                    {{ getStudioTargetTypeLabel(log.targetType) }}
                  </span>
                </div>
                <p class="timeline-meta">{{ log.actor }} / {{ new Date(log.createdAt).toLocaleString('zh-CN') }}</p>
                <p class="item-meta">{{ log.reason }}</p>
              </div>
            </li>
          </ol>
        </div>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>

<style scoped>
.hero-stats-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.dashboard-metric-card {
  min-height: 122px;
  padding: 0.85rem 1rem 0.8rem;
}

.dashboard-metric-top {
  align-items: center;
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.4rem;
}

.dashboard-metric-card .metric-label,
.dashboard-metric-card .metric-value {
  margin: 0;
}

.dashboard-metric-card .metric-value {
  font-size: clamp(1.95rem, 3vw, 2.55rem);
}

.dashboard-metric-icon {
  align-items: center;
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 999px;
  color: rgba(23, 32, 51, 0.42);
  display: inline-flex;
  font-size: 0.7rem;
  font-weight: 700;
  height: 2rem;
  justify-content: center;
  letter-spacing: 0.14em;
  width: 2rem;
}

.dashboard-metric-card-indigo {
  background:
    radial-gradient(circle at top right, rgba(99, 102, 241, 0.14), transparent 44%),
    rgba(255, 255, 255, 0.66);
}

.dashboard-metric-card-amber {
  background:
    radial-gradient(circle at top right, rgba(245, 158, 11, 0.12), transparent 44%),
    rgba(255, 255, 255, 0.66);
}

.dashboard-metric-card-mint {
  background:
    radial-gradient(circle at top right, rgba(44, 182, 125, 0.12), transparent 44%),
    rgba(255, 255, 255, 0.66);
}

.dashboard-metric-card-slate {
  background:
    radial-gradient(circle at top right, rgba(115, 129, 150, 0.12), transparent 44%),
    rgba(255, 255, 255, 0.66);
}

.quick-actions-panel {
  align-items: center;
  display: flex;
  flex-direction: row;
  gap: 0.9rem;
  justify-content: space-between;
  min-height: 68px;
  overflow: hidden;
  padding: 0.85rem 1rem;
}

.quick-actions-copy {
  align-items: baseline;
  display: flex;
  flex: 0 0 auto;
  gap: 0.7rem;
  white-space: nowrap;
}

.quick-actions-kicker {
  color: var(--studio-text-faint);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  margin: 0;
  text-transform: uppercase;
}

.quick-actions-panel h2 {
  color: var(--studio-text);
  font-size: 1rem;
  font-weight: 620;
  margin: 0;
  white-space: nowrap;
}

.quick-actions-row {
  display: flex;
  flex: 1;
  flex-wrap: nowrap;
  gap: 0.55rem;
  justify-content: flex-end;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 0.05rem;
}

.quick-action-button {
  flex: 0 0 auto;
  min-height: 38px;
  min-width: auto;
  padding: 0.56rem 0.9rem;
}

.dashboard-columns {
  align-items: stretch;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.dashboard-primary {
  align-content: stretch;
  grid-template-rows: repeat(2, minmax(0, 1fr));
  min-height: 0;
  overflow: hidden;
}

.dashboard-primary > .panel-card,
.dashboard-audit-panel {
  min-height: 0;
  overflow: hidden;
}

.dashboard-feed-list,
.dashboard-pending-grid {
  display: grid;
  gap: 0.85rem;
  min-height: 0;
}

.dashboard-feed-item {
  align-items: center;
  background: rgba(255, 255, 255, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 22px;
  box-shadow: var(--studio-shadow);
  cursor: pointer;
  display: grid;
  gap: 0.95rem;
  grid-template-columns: 48px minmax(0, 1fr) auto;
  overflow: hidden;
  padding: 0.95rem 1rem;
  text-align: left;
  transition: box-shadow 180ms ease, transform 180ms ease, background 180ms ease;
}

.dashboard-feed-item:hover {
  background: rgba(255, 255, 255, 0.68);
  box-shadow: var(--studio-shadow-hover);
  transform: translateY(-2px);
}

.dashboard-feed-avatar {
  align-items: center;
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.18), rgba(34, 211, 238, 0.16));
  border: 1px solid rgba(255, 255, 255, 0.8);
  border-radius: 18px;
  color: var(--studio-accent);
  display: inline-flex;
  font-size: 1rem;
  font-weight: 700;
  height: 48px;
  justify-content: center;
  width: 48px;
}

.dashboard-feed-copy {
  min-width: 0;
}

.dashboard-feed-meta {
  align-items: flex-end;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.dashboard-feed-time {
  color: var(--studio-text-faint);
  font-size: 0.76rem;
}

.dashboard-pending-card {
  gap: 1rem;
}

.dashboard-audit-panel {
  display: flex;
  min-height: 100%;
}

.dashboard-audit-timeline {
  flex: 1;
  gap: 1.15rem;
  min-height: 0;
}

.dashboard-audit-entry {
  background: rgba(255, 255, 255, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.62);
  border-radius: 20px;
  padding: 0.9rem 1rem;
}

.timeline-dot-risk {
  background: var(--studio-danger);
  box-shadow: 0 0 0 4px rgba(210, 87, 67, 0.12);
}

.timeline-dot-success {
  background: var(--studio-success);
  box-shadow: 0 0 0 4px rgba(44, 182, 125, 0.12);
}

.timeline-dot-neutral {
  background: rgba(115, 129, 150, 0.76);
  box-shadow: 0 0 0 4px rgba(115, 129, 150, 0.1);
}

@media (max-width: 1180px) {
  .hero-stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dashboard-columns,
  .dashboard-primary,
  .dashboard-primary > .panel-card,
  .dashboard-audit-panel,
  .dashboard-feed-list,
  .dashboard-pending-grid,
  .dashboard-audit-timeline {
    min-height: auto;
  }
}

@media (max-width: 960px) {
  .quick-actions-panel {
    gap: 0.75rem;
  }

  .dashboard-feed-item {
    grid-template-columns: 48px minmax(0, 1fr);
  }

  .dashboard-feed-meta {
    align-items: flex-start;
    grid-column: 1 / -1;
    margin-left: calc(48px + 0.95rem);
  }
}

@media (max-width: 640px) {
  .hero-stats-grid {
    grid-template-columns: 1fr;
  }

  .quick-actions-copy {
    gap: 0.5rem;
  }

  .quick-actions-kicker {
    font-size: 0.66rem;
  }

  .quick-actions-panel h2 {
    font-size: 0.92rem;
  }
}
</style>
