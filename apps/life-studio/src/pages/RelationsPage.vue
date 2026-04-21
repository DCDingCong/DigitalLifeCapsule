<script setup lang="ts">
import type { LifeUserRelation } from '@digital-life-capsule/life-customer-domain'

import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { getStudioBoundaryStateLabel, getStudioLifeLabel, getStudioRelationStateLabel } from '@/display'
import { createStudioContext, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const router = useRouter()
const errorMessage = ref('')
const isLoading = ref(true)
const readingRelationId = ref('')
const selectedLifeId = ref('')
const workbench = ref<Awaited<ReturnType<typeof studioClient.getAdminWorkbench>> | null>(null)
const relations = ref<LifeUserRelation[]>([])

const availableLives = computed(() => workbench.value?.lives ?? [])

async function loadRelations() {
  if (!selectedLifeId.value) {
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''

  try {
    relations.value = await studioClient.getAdminRelations(selectedLifeId.value)
    studioState.currentLifeId = selectedLifeId.value
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '用户关系加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function requestSensitiveRead(relation: LifeUserRelation) {
  readingRelationId.value = relation.relationId
  errorMessage.value = ''

  try {
    await studioClient.sensitiveRead({
      action: 'read-sensitive',
      context: createStudioContext(relation.lifeId),
      reason: '从用户关系页复核私有关系与记忆状态',
      targetId: relation.relationId,
      targetType: 'LifeUserRelation',
    })
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '敏感读取发起失败。'
  }
  finally {
    readingRelationId.value = ''
  }
}

async function bootstrap() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const result = await studioClient.getAdminWorkbench()
    workbench.value = result
    selectedLifeId.value = studioState.currentLifeId || result.lives[0]?.lifeId || ''
    await loadRelations()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '用户关系页面初始化失败。'
    isLoading.value = false
  }
}

onMounted(() => {
  void bootstrap()
})
</script>

<template>
  <StudioShell
    description="从生命视角查看不同用户的关系状态，并在需要时发起敏感复核。"
    title="用户关系"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>生命选择</h2>
          <p>切换生命后，下面会展示它面向不同用户的关系状态。</p>
        </div>
      </header>
      <div class="field-inline">
        <select v-model="selectedLifeId" class="text-input compact" @change="void loadRelations()">
          <option v-for="life in availableLives" :key="life.lifeId" :value="life.lifeId">
            {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
          </option>
        </select>
      </div>
    </section>

    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>关系列表</h2>
          <p>这里集中看亲密度、边界状态和最近更新时间。</p>
        </div>
      </header>

      <div v-if="isLoading" class="empty-state">
        正在加载用户关系…
      </div>
      <div v-else-if="relations.length === 0" class="empty-state">
        当前生命还没有用户关系记录。
      </div>
      <div v-else class="table-shell">
        <table class="ops-table">
          <thead>
            <tr>
              <th>用户</th>
              <th>关系状态</th>
              <th>边界状态</th>
              <th>亲密度</th>
              <th class="align-right">
                操作
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="relation in relations" :key="relation.relationId">
              <td>
                <div>
                  <p class="item-title">
                    {{ relation.userId }}
                  </p>
                  <p class="item-meta">
                    最近更新：{{ new Date(relation.updatedAt).toLocaleString('zh-CN') }}
                  </p>
                </div>
              </td>
              <td>{{ getStudioRelationStateLabel(relation.relationshipState) }}</td>
              <td>{{ getStudioBoundaryStateLabel(relation.boundaryState) }}</td>
              <td>{{ relation.intimacyScore ?? 0 }}</td>
              <td class="align-right">
                <div class="table-actions">
                  <button class="ghost-button" @click="router.push(`/relations/${relation.relationId}`)">
                    查看详情
                  </button>
                  <button
                    class="secondary-button"
                    :disabled="readingRelationId === relation.relationId"
                    @click="void requestSensitiveRead(relation)"
                  >
                    {{ readingRelationId === relation.relationId ? '复核中…' : '发起敏感复核' }}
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
