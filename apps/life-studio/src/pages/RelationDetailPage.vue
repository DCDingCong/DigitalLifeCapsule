<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  getStudioAuditActionLabel,
  getStudioBoundaryStateLabel,
  getStudioRelationStateLabel,
  getStudioTargetTypeLabel,
} from '@/display'
import SensitiveActionDialog from '@/components/SensitiveActionDialog.vue'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()

const errorMessage = ref('')
const isLoading = ref(true)
const isReviewing = ref(false)
const isReasonDialogOpen = ref(false)
const detail = ref<Awaited<ReturnType<typeof studioClient.getAdminRelationDetail>> | null>(null)
const hasReviewedSensitiveData = ref(false)
const sensitiveViewExpiresAt = ref<number | null>(null)
let countdownTimer: ReturnType<typeof setInterval> | null = null

const relationId = computed(() => String(route.params.relationId ?? ''))
const relation = computed(() => detail.value?.relation ?? null)
const privateMemories = computed(() => hasReviewedSensitiveData.value ? (detail.value?.privateMemories ?? []) : [])
const auditLogs = computed(() => detail.value?.auditLogs ?? [])
const intimacyScore = computed(() => {
  const raw = relation.value?.intimacyScore ?? 0
  return Math.max(0, Math.min(100, raw))
})
const scoreRingStyle = computed(() => {
  return {
    background: `conic-gradient(var(--studio-accent) ${intimacyScore.value * 3.6}deg, rgba(255, 255, 255, 0.4) 0deg)`,
  }
})
const remainingSeconds = computed(() => {
  if (!sensitiveViewExpiresAt.value)
    return 0

  return Math.max(0, Math.ceil((sensitiveViewExpiresAt.value - Date.now()) / 1000))
})
const countdownLabel = computed(() => {
  const minutes = Math.floor(remainingSeconds.value / 60)
  const seconds = remainingSeconds.value % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

async function loadDetail() {
  if (!relationId.value) {
    errorMessage.value = '缺少关系 ID。'
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''

  try {
    detail.value = await studioClient.getAdminRelationDetail(relationId.value, hasReviewedSensitiveData.value)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '关系详情加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

function clearSensitiveCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

function lockSensitiveView() {
  hasReviewedSensitiveData.value = false
  sensitiveViewExpiresAt.value = null
  clearSensitiveCountdown()
}

function startSensitiveCountdown() {
  sensitiveViewExpiresAt.value = Date.now() + 5 * 60 * 1000
  clearSensitiveCountdown()
  countdownTimer = setInterval(() => {
    if (!sensitiveViewExpiresAt.value || sensitiveViewExpiresAt.value <= Date.now())
      lockSensitiveView()
  }, 1000)
}

function openSensitiveDialog() {
  if (!relation.value)
    return

  isReasonDialogOpen.value = true
}

async function reviewPrivateMemories(reason: string) {
  if (!relation.value)
    return

  isReviewing.value = true
  errorMessage.value = ''

  try {
    await studioClient.sensitiveRead({
      action: 'read-sensitive',
      context: createStudioContext(relation.value.lifeId),
      reason,
      targetId: relation.value.relationId,
      targetType: 'LifeUserRelation',
    })
    isReasonDialogOpen.value = false
    hasReviewedSensitiveData.value = true
    startSensitiveCountdown()
    await loadDetail()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '私有记忆复核失败。'
  }
  finally {
    isReviewing.value = false
  }
}

onMounted(() => {
  void loadDetail()
})

onBeforeUnmount(() => {
  clearSensitiveCountdown()
})
</script>

<template>
  <StudioShell
    description="从关系详情进入私有记忆复核，先留痕，再查看敏感内容。"
    title="关系详情与私有记忆复核"
  >
    <section class="panel-card relation-overview-panel">
      <header class="section-heading">
        <div>
          <h2>关系概览</h2>
          <p>这里先看关系温度、边界状态和最近治理轨迹，再决定是否需要复核私有记忆。</p>
        </div>
        <button class="ghost-button" @click="router.push('/relations')">
          返回用户关系
        </button>
      </header>

      <div v-if="isLoading" class="empty-state">
        正在加载关系详情…
      </div>
      <div v-else-if="!relation" class="empty-state">
        当前关系不存在或已被移除。
      </div>
      <div v-else class="relation-overview-grid">
        <div class="relation-identity-card">
          <div class="relation-identity-avatar">
            {{ relation.userId.slice(0, 1).toUpperCase() }}
          </div>
          <div>
            <p class="item-title">{{ relation.userId }}</p>
            <p class="item-meta">关系状态：{{ getStudioRelationStateLabel(relation.relationshipState) }}</p>
            <p class="item-meta">边界状态：{{ getStudioBoundaryStateLabel(relation.boundaryState) }}</p>
            <p class="item-meta">最近更新时间：{{ new Date(relation.updatedAt).toLocaleString('zh-CN') }}</p>
          </div>
        </div>

        <div class="relation-score-card">
          <div class="relation-score-ring" :style="scoreRingStyle">
            <div class="relation-score-inner">
              <strong>{{ intimacyScore }}</strong>
              <span>Intimacy</span>
            </div>
          </div>
          <div class="relation-score-copy">
            <p class="item-title">敏感复核入口</p>
            <p class="item-meta">
              默认锁定。只有登记原因并写入审计后，下面的私有记忆区才会解锁。
            </p>
            <button class="secondary-button" :disabled="isReviewing" @click="openSensitiveDialog">
              {{ isReviewing ? '复核中…' : (hasReviewedSensitiveData ? '重新登记并复核' : '登记原因并复核') }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <div class="two-column-grid">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>私有记忆</h2>
            <p>敏感信息默认模糊锁定，解锁后会在有限时间内开放查看权限。</p>
          </div>
          <div v-if="hasReviewedSensitiveData" class="vault-timer">
            查看权限剩余 {{ countdownLabel }}
          </div>
        </header>

        <div class="sensitive-vault">
          <div class="vault-content">
            <div v-if="privateMemories.length === 0" class="empty-state vault-empty">
              当前关系没有可见的私有记忆。
            </div>
            <div v-else class="stack-list">
              <article v-for="memory in privateMemories" :key="memory.memoryId" class="list-card sensitive-memory-card">
                <p class="item-title">
                  {{ memory.summary }}
                </p>
                <p class="item-meta">
                  保留策略：{{ memory.retention }} · 最近更新：{{ new Date(memory.updatedAt).toLocaleString('zh-CN') }}
                </p>
                <p class="body-copy">
                  {{ memory.content }}
                </p>
              </article>
            </div>
          </div>

          <transition name="vault-fade">
            <button
              v-if="!hasReviewedSensitiveData"
              class="vault-overlay"
              type="button"
              @click="openSensitiveDialog"
            >
              <div class="vault-lock">
                <div class="vault-lock-icon">◍</div>
                <p class="vault-lock-title">敏感信息，需登记审计日志后查看</p>
                <p class="vault-lock-copy">点击后将弹出原因登记框，提交并留痕后才会解锁。</p>
              </div>
            </button>
          </transition>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>关联审计</h2>
            <p>这里保留围绕这条关系产生的敏感读取与后续治理留痕。</p>
          </div>
        </header>
        <div v-if="auditLogs.length === 0" class="empty-state">
          当前还没有这条关系的关联审计记录。
        </div>
        <ol v-else class="timeline-list">
          <li v-for="log in auditLogs" :key="log.logId" class="timeline-item">
            <div class="timeline-dot" />
            <div class="timeline-content">
              <p class="timeline-meta">
                {{ log.actor }} · {{ new Date(log.createdAt).toLocaleString('zh-CN') }}
              </p>
              <p class="timeline-title">
                {{ getStudioAuditActionLabel(log.action) }}
              </p>
              <p class="item-meta">
                目标对象：{{ getStudioTargetTypeLabel(log.targetType) }}
              </p>
              <p class="item-meta">
                原因：{{ log.reason }}
              </p>
            </div>
          </li>
        </ol>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>

    <SensitiveActionDialog
      v-model="isReasonDialogOpen"
      :is-submitting="isReviewing"
      description="本次查看会写入审计日志，并在有限时间内开放私有记忆内容。"
      title="填写私有记忆复核原因"
      @submit="void reviewPrivateMemories($event)"
    />
  </StudioShell>
</template>

<style scoped>
.relation-overview-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.9fr);
}

.relation-identity-card,
.relation-score-card {
  align-items: center;
  background: rgba(255, 255, 255, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  display: flex;
  gap: 1rem;
  min-height: 180px;
  padding: 1.1rem;
}

.relation-identity-avatar {
  align-items: center;
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.16), rgba(34, 211, 238, 0.12));
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  color: var(--studio-accent);
  display: inline-flex;
  font-size: 1.4rem;
  font-weight: 700;
  height: 72px;
  justify-content: center;
  width: 72px;
}

.relation-score-ring {
  align-items: center;
  border-radius: 999px;
  display: flex;
  flex: 0 0 138px;
  height: 138px;
  justify-content: center;
  padding: 0.7rem;
  width: 138px;
}

.relation-score-inner {
  align-items: center;
  background: rgba(255, 255, 255, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.86);
  border-radius: 999px;
  display: flex;
  flex-direction: column;
  height: 100%;
  justify-content: center;
  width: 100%;
}

.relation-score-inner strong {
  color: var(--studio-text);
  font-size: 2rem;
  font-weight: 320;
  letter-spacing: -0.08em;
}

.relation-score-inner span {
  color: var(--studio-text-soft);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.relation-score-copy {
  display: grid;
  gap: 0.5rem;
}

.vault-timer {
  background: rgba(255, 255, 255, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.8);
  border-radius: 999px;
  color: var(--studio-danger);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 0.6rem 0.9rem;
}

.sensitive-vault {
  min-height: 360px;
  overflow: hidden;
  position: relative;
}

.vault-content {
  display: grid;
  gap: 0.9rem;
  min-height: 300px;
}

.vault-empty {
  min-height: 260px;
}

.vault-overlay {
  backdrop-filter: blur(24px);
  background:
    linear-gradient(180deg, rgba(241, 244, 250, 0.58), rgba(232, 236, 246, 0.64)),
    rgba(255, 255, 255, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  cursor: pointer;
  inset: 0;
  padding: 1rem;
  position: absolute;
  transition: opacity 240ms ease, transform 240ms ease;
}

.vault-lock {
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  height: 100%;
  justify-content: center;
  text-align: center;
}

.vault-lock-icon {
  align-items: center;
  background: rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.82);
  border-radius: 999px;
  color: var(--studio-danger);
  display: inline-flex;
  font-size: 1.2rem;
  height: 60px;
  justify-content: center;
  width: 60px;
}

.vault-lock-title {
  color: var(--studio-text);
  font-size: 1rem;
  font-weight: 620;
  margin: 0;
}

.vault-lock-copy {
  color: var(--studio-text-muted);
  line-height: 1.72;
  margin: 0;
  max-width: 320px;
}

.sensitive-memory-card {
  background: rgba(255, 255, 255, 0.48);
}

.vault-fade-enter-active,
.vault-fade-leave-active {
  transition: opacity 0.5s ease, transform 0.5s ease;
}

.vault-fade-enter-from,
.vault-fade-leave-to {
  opacity: 0;
  transform: scale(1.01);
}

@media (max-width: 960px) {
  .relation-overview-grid {
    grid-template-columns: 1fr;
  }

  .relation-score-card,
  .relation-identity-card {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
