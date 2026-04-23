<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { getStudioLifeLabel, getStudioRelationStateLabel } from '@/display'
import { createStudioContext, studioClient, studioState } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

type SessionItem = Awaited<ReturnType<typeof studioClient.getAdminSessions>>[number]
type RelationItem = Awaited<ReturnType<typeof studioClient.getAdminRelations>>[number]
type ProactiveRecordItem = Awaited<ReturnType<typeof studioClient.getAdminProactiveMessages>>[number]

const errorMessage = ref('')
const isLoading = ref(true)
const isSavingProactive = ref(false)
const selectedLifeId = ref('')
const sessions = ref<SessionItem[]>([])
const relations = ref<RelationItem[]>([])
const proactiveRecords = ref<ProactiveRecordItem[]>([])
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const workbench = ref<Awaited<ReturnType<typeof studioClient.getAdminWorkbench>> | null>(null)
const proactiveDraft = reactive({
  operatorNote: '',
  relationId: '',
  suggestedPacing: '',
})

const availableLives = computed(() => workbench.value?.lives ?? [])
const activeRelationCount = computed(() => relations.value.filter((item: RelationItem) => item.status === 'active').length)
const selectedProactiveRecord = computed(() =>
  proactiveRecords.value.find((item: ProactiveRecordItem) => item.relationId === proactiveDraft.relationId) ?? null,
)

function selectProactiveRecord(relationId: string) {
  const record = proactiveRecords.value.find((item: ProactiveRecordItem) => item.relationId === relationId)
  proactiveDraft.relationId = record?.relationId ?? ''
  proactiveDraft.suggestedPacing = record?.suggestedPacing ?? ''
  proactiveDraft.operatorNote = record?.operatorNote ?? ''
}

async function loadSessionsPage() {
  if (!selectedLifeId.value) {
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''

  try {
    const [sessionItems, relationItems, currentWorkspace, proactiveItems] = await Promise.all([
      studioClient.getAdminSessions(selectedLifeId.value),
      studioClient.getAdminRelations(selectedLifeId.value),
      studioClient.getAdminLifeWorkspace(selectedLifeId.value),
      studioClient.getAdminProactiveMessages(selectedLifeId.value),
    ])
    sessions.value = sessionItems
    relations.value = relationItems
    workspace.value = currentWorkspace
    proactiveRecords.value = proactiveItems
    studioState.currentLifeId = selectedLifeId.value
    selectProactiveRecord(proactiveItems[0]?.relationId ?? '')
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '会话与消息页面加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function saveProactiveDraft() {
  if (!selectedLifeId.value || !proactiveDraft.relationId)
    return

  isSavingProactive.value = true
  errorMessage.value = ''

  try {
    const response = await studioClient.updateAdminProactiveMessage({
      context: createStudioContext(selectedLifeId.value),
      operatorNote: proactiveDraft.operatorNote,
      reason: '从会话与消息页调整主动消息节奏',
      relationId: proactiveDraft.relationId,
      suggestedPacing: proactiveDraft.suggestedPacing,
    })
    proactiveRecords.value = proactiveRecords.value.map((item: ProactiveRecordItem) =>
      item.relationId === response.record.relationId ? response.record : item,
    )
    selectProactiveRecord(response.record.relationId)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '主动消息节奏保存失败。'
  }
  finally {
    isSavingProactive.value = false
  }
}

async function bootstrap() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const result = await studioClient.getAdminWorkbench()
    workbench.value = result
    selectedLifeId.value = studioState.currentLifeId || result.lives[0]?.lifeId || ''
    await loadSessionsPage()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '会话与消息页面初始化失败。'
    isLoading.value = false
  }
}

onMounted(() => {
  void bootstrap()
})
</script>

<template>
  <StudioShell
    description="先看近期会话，再对主动消息记录做节奏判断和人工干预。"
    title="会话与消息"
  >
    <div class="sessions-page">
      <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>生命选择</h2>
          <p>切换生命后，会话观察、主动消息记录和建议节奏会一起刷新。</p>
        </div>
      </header>
      <div class="field-inline">
        <select v-model="selectedLifeId" class="text-input compact" @change="void loadSessionsPage()">
          <option v-for="life in availableLives" :key="life.lifeId" :value="life.lifeId">
            {{ getStudioLifeLabel({ displayName: life.displayName, lifeId: life.lifeId }) }}
          </option>
        </select>
      </div>
    </section>

    <div class="two-column-grid sessions-top-grid">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>近期会话</h2>
            <p>先看最近有哪些会话在运行、关闭或等待恢复。</p>
          </div>
        </header>

        <div v-if="isLoading" class="empty-state">
          正在加载会话观察…
        </div>
        <div v-else-if="sessions.length === 0" class="empty-state">
          当前生命还没有会话记录。
        </div>
        <div v-else class="table-shell">
          <table class="ops-table">
            <thead>
              <tr>
                <th>会话 ID</th>
                <th>用户</th>
                <th>渠道</th>
                <th>状态</th>
                <th>最近活动</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="session in sessions" :key="session.sessionId">
                <td>{{ session.sessionId }}</td>
                <td>{{ session.userId }}</td>
                <td>{{ session.channel }}</td>
                <td>
                  <span :class="['status-badge', session.status === 'active' ? 'published' : 'draft']">
                    {{ session.status === 'active' ? '进行中' : '已关闭' }}
                  </span>
                </td>
                <td>{{ new Date(session.updatedAt).toLocaleString('zh-CN') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>主动消息观察</h2>
            <p>先看关系密度，再判断这类生命是否适合主动触达。</p>
          </div>
        </header>

        <div v-if="isLoading" class="empty-state">
          正在加载主动消息观察…
        </div>
        <div v-else class="preview-card session-observer-card">
          <p class="item-title">
            当前生命：{{ workspace ? getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId }) : '未选择生命' }}
          </p>
          <p class="item-meta">
            当前活跃关系数：{{ activeRelationCount }}，默认语气：{{ workspace?.configDraft.tone || '未设置' }}
          </p>
          <p class="item-meta">
            关系主状态：{{ relations[0] ? getStudioRelationStateLabel(relations[0].relationshipState) : '暂无关系数据' }}
          </p>
          <p class="item-meta">
            当前建议：{{ activeRelationCount > 0 ? '可先采用低压、轻提示式触达。' : '建议暂不主动推进，先等待更多关系信号。' }}
          </p>
        </div>
      </section>
    </div>

    <section class="panel-card sessions-proactive-panel">
      <header class="section-heading">
        <div>
          <h2>主动消息记录</h2>
          <p>从关系层查看当前建议节奏，并允许管理员手动干预。</p>
        </div>
      </header>

      <div v-if="isLoading" class="empty-state">
        正在加载主动消息记录…
      </div>
      <div v-else-if="proactiveRecords.length === 0" class="empty-state">
        当前生命还没有可管理的主动消息记录。
      </div>
      <div v-else class="two-column-grid sessions-proactive-grid">
        <div class="table-shell">
          <table class="ops-table">
            <thead>
              <tr>
                <th>用户</th>
                <th>关系状态</th>
                <th>建议节奏</th>
                <th>建议动作</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="record in proactiveRecords"
                :key="record.relationId"
                :class="{ 'table-row-active': proactiveDraft.relationId === record.relationId }"
                @click="selectProactiveRecord(record.relationId)"
              >
                <td>{{ record.userId }}</td>
                <td>{{ getStudioRelationStateLabel(record.relationshipState) }}</td>
                <td>{{ record.suggestedPacing }}</td>
                <td>{{ record.recommendedAction }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="preview-card session-proactive-editor">
          <p class="item-title">
            {{ selectedProactiveRecord ? `正在调整 ${selectedProactiveRecord.userId} 的主动消息节奏` : '请选择一条主动消息记录' }}
          </p>
          <div v-if="selectedProactiveRecord" class="field-grid">
            <label class="field-group field-span">
              <span>建议节奏</span>
              <select v-model="proactiveDraft.suggestedPacing" class="text-input">
                <option value="低压轻触达">
                  低压轻触达
                </option>
                <option value="继续观察">
                  继续观察
                </option>
                <option value="暂停主动触达">
                  暂停主动触达
                </option>
              </select>
            </label>
            <label class="field-group field-span">
              <span>管理员备注</span>
              <textarea v-model="proactiveDraft.operatorNote" class="text-input" rows="4" />
            </label>
            <p class="item-meta field-span">
              当前建议动作：{{ selectedProactiveRecord.recommendedAction }}
            </p>
            <div class="action-row field-span">
              <button class="primary-button" :disabled="isSavingProactive" @click="void saveProactiveDraft()">
                {{ isSavingProactive ? '保存中…' : '保存主动消息节奏' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

      <p v-if="errorMessage" class="status-message danger">
        {{ errorMessage }}
      </p>
    </div>
  </StudioShell>
</template>

<style scoped>
.sessions-page {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 24px;
  min-height: 0;
  overflow: hidden;
}

.sessions-top-grid {
  flex: 0 0 34%;
  min-height: 0;
}

.sessions-top-grid > .panel-card,
.sessions-proactive-panel,
.sessions-proactive-grid,
.session-observer-card,
.session-proactive-editor {
  min-height: 0;
}

.sessions-top-grid > .panel-card,
.sessions-proactive-panel {
  overflow: hidden;
}

.sessions-proactive-panel {
  flex: 1;
}

.sessions-proactive-grid,
.session-observer-card,
.session-proactive-editor {
  overflow: auto;
}

@media (max-width: 1100px) {
  .sessions-page,
  .sessions-top-grid,
  .sessions-top-grid > .panel-card,
  .sessions-proactive-panel,
  .sessions-proactive-grid,
  .session-observer-card,
  .session-proactive-editor {
    min-height: auto;
    overflow: visible;
  }
}
</style>
