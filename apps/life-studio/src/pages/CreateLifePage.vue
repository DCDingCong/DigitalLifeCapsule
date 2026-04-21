<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import { createStudioContext, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const router = useRouter()
const errorMessage = ref('')
const isSubmitting = ref(false)
const form = reactive({
  displayName: '',
  identitySummary: '',
  lifeId: '',
  styleSummary: '',
  summary: '',
})

async function createLife() {
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    const response = await studioClient.createLifeWorkspace({
      context: createStudioContext(form.lifeId),
      life: {
        displayName: form.displayName,
        identitySummary: form.identitySummary,
        lifeId: form.lifeId,
        styleSummary: form.styleSummary,
        summary: form.summary,
      },
      reason: '创建新的虚拟生命草稿',
    })
    studioState.currentLifeId = response.workspace.lifeId
    await router.push(`/lives/${response.workspace.lifeId}`)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建生命失败。'
  }
  finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <StudioShell
    description="先创建生命草稿，再进入生命详情页完善共享记忆、生命级配置、预览和发布。"
    title="创建虚拟生命"
  >
    <section class="panel-card">
      <div class="field-grid">
        <label class="field-group">
          <span>生命内部 ID</span>
          <input v-model="form.lifeId" class="text-input" placeholder="例如 life-solace">
        </label>
        <label class="field-group">
          <span>展示名称</span>
          <input v-model="form.displayName" class="text-input" placeholder="例如 澄怀 Solace">
        </label>
        <label class="field-group field-span">
          <span>一句话简介</span>
          <input v-model="form.summary" class="text-input" placeholder="用于生命列表和生命主页摘要">
        </label>
        <label class="field-group field-span">
          <span>核心身份设定</span>
          <textarea v-model="form.identitySummary" class="text-input" rows="4" />
        </label>
        <label class="field-group field-span">
          <span>风格摘要</span>
          <textarea v-model="form.styleSummary" class="text-input" rows="4" />
        </label>
      </div>

      <div class="action-row">
        <button class="primary-button" :disabled="isSubmitting" @click="createLife">
          {{ isSubmitting ? '创建中…' : '创建生命草稿' }}
        </button>
        <button class="ghost-button" @click="router.push('/lives')">
          返回生命列表
        </button>
      </div>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </section>
  </StudioShell>
</template>
