<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  getStudioAuditActionLabel,
  getStudioBoundaryStateLabel,
  getStudioRelationStateLabel,
  getStudioTargetTypeLabel,
} from '@/display'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()

const errorMessage = ref('')
const isLoading = ref(true)
const isReviewing = ref(false)
const detail = ref<Awaited<ReturnType<typeof studioClient.getAdminRelationDetail>> | null>(null)
const hasReviewedSensitiveData = ref(false)

const relationId = computed(() => String(route.params.relationId ?? ''))
const relation = computed(() => detail.value?.relation ?? null)
const privateMemories = computed(() => hasReviewedSensitiveData.value ? (detail.value?.privateMemories ?? []) : [])
const auditLogs = computed(() => detail.value?.auditLogs ?? [])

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

async function reviewPrivateMemories() {
  if (!relation.value)
    return

  isReviewing.value = true
  errorMessage.value = ''

  try {
    await studioClient.sensitiveRead({
      action: 'read-sensitive',
      context: createStudioContext(relation.value.lifeId),
      reason: '从关系详情页复核私有记忆与关系演化状态',
      targetId: relation.value.relationId,
      targetType: 'LifeUserRelation',
    })
    hasReviewedSensitiveData.value = true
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
</script>

<template>
  <StudioShell
    description="从关系详情进入私有记忆复核，先留痕，再查看敏感内容。"
    title="关系详情与私有记忆复核"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>关系概览</h2>
          <p>这里集中看关系状态、边界状态和最近审计。</p>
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
      <div v-else class="detail-grid">
        <div class="preview-card">
          <p class="item-title">
            {{ relation.userId }}
          </p>
          <p class="item-meta">
            关系状态：{{ getStudioRelationStateLabel(relation.relationshipState) }}
          </p>
          <p class="item-meta">
            边界状态：{{ getStudioBoundaryStateLabel(relation.boundaryState) }}
          </p>
          <p class="item-meta">
            当前亲密度：{{ relation.intimacyScore ?? 0 }}
          </p>
          <p class="item-meta">
            最近更新时间：{{ new Date(relation.updatedAt).toLocaleString('zh-CN') }}
          </p>
        </div>

        <div class="preview-card">
          <p class="item-title">
            私有记忆复核
          </p>
          <p class="item-meta">
            只有在发起敏感复核并留痕后，才显示私有记忆内容。
          </p>
          <button class="secondary-button" :disabled="isReviewing" @click="void reviewPrivateMemories()">
            {{ isReviewing ? '复核中…' : (hasReviewedSensitiveData ? '重新复核私有记忆' : '发起私有记忆复核') }}
          </button>
        </div>
      </div>
    </section>

    <div class="two-column-grid">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>私有记忆</h2>
            <p>用于复核这条关系是否因为长期私有记忆而出现异常演化。</p>
          </div>
        </header>
        <div v-if="!hasReviewedSensitiveData" class="empty-state">
          还未发起敏感复核。点击上方按钮后，这里才会显示私有记忆内容。
        </div>
        <div v-else-if="privateMemories.length === 0" class="empty-state">
          当前关系没有可见的私有记忆。
        </div>
        <div v-else class="stack-list">
          <article v-for="memory in privateMemories" :key="memory.memoryId" class="list-card">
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
  </StudioShell>
</template>
