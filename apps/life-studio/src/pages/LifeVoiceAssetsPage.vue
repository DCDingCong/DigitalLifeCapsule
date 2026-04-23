<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  getStudioLifeLabel,
  getStudioVoiceAssetPackageSourceLabel,
  getStudioVoicePackSourceLabel,
} from '@/display'
import { buildLifeDetailPath, resolveLifeIdFromRouteParam } from '@/life-route'
import { studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const route = useRoute()
const router = useRouter()
const lifeRef = computed(() => route.params.lifeRef as string)
const lifeId = computed(() => resolveLifeIdFromRouteParam(lifeRef.value))

const errorMessage = ref('')
const isLoading = ref(true)
const workspace = ref<Awaited<ReturnType<typeof studioClient.getAdminLifeWorkspace>> | null>(null)
const activeVoicePack = computed(() => {
  const currentWorkspace = workspace.value
  if (!currentWorkspace)
    return null

  return currentWorkspace.voicePacks.find(item => item.voicePackId === currentWorkspace.activeVoicePackId) ?? null
})

function formatTime(value: string | undefined) {
  if (!value)
    return '暂无'

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN')
}

function formatBytes(value: number) {
  if (value < 1024)
    return `${value} B`

  if (value < 1024 * 1024)
    return `${(value / 1024).toFixed(1)} KB`

  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

function resolveLinkedVoicePacks(assetPackageId: string) {
  return workspace.value?.voicePacks.filter(voicePack => voicePack.assetPackageId === assetPackageId) ?? []
}

async function loadWorkspace() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    workspace.value = await studioClient.getAdminLifeWorkspace(lifeId.value)
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '语音资产页加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadWorkspace()
})
</script>

<template>
  <StudioShell
    :description="workspace
      ? '这里把生命级语音资产包收成独立观察页，先承接资产包、关联语音包和样本清单的正式后台入口。试听、导入和导出仍留在后续阶段。'
      : '正在加载语音资产页…'"
    :title="workspace ? `${getStudioLifeLabel({ displayName: workspace.displayName, lifeId: workspace.lifeId })} / 语音资产` : '语音资产'"
  >
    <section v-if="isLoading" class="panel-card empty-state">
      正在加载语音资产页…
    </section>

    <template v-else-if="workspace">
      <div class="detail-grid">
        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>资产概览</h2>
              <p>当前后台先把生命级语音资产收成“可复核、可跳转”的正式页面，用于确认主语音包、资产包和样本是否对得上。</p>
            </div>
          </header>

          <div class="field-grid">
            <label class="field-group">
              <span>当前激活语音包</span>
              <input :value="activeVoicePack?.name || '暂无'" class="text-input" disabled>
            </label>
            <label class="field-group">
              <span>语音包总数</span>
              <input :value="`${workspace.voicePacks.length} 个`" class="text-input" disabled>
            </label>
            <label class="field-group">
              <span>资产包总数</span>
              <input :value="workspace.voiceAssetPackages.length ? `${workspace.voiceAssetPackages.length} 个` : '暂无'" class="text-input" disabled>
            </label>
            <label class="field-group">
              <span>含样本资产包</span>
              <input :value="`${workspace.voiceAssetPackages.filter(item => item.sampleCount > 0).length} 个`" class="text-input" disabled>
            </label>
          </div>

          <div class="action-row">
            <button class="ghost-button" @click="router.push(buildLifeDetailPath(workspace.lifeId))">
              返回生命详情
            </button>
          </div>
        </section>

        <section class="panel-card">
          <header class="section-heading">
            <div>
              <h2>当前主语音包</h2>
              <p>用于核对当前运行中的语音参数到底挂在哪套生命级语音包上。</p>
            </div>
          </header>

          <div v-if="workspace.voicePacks.length > 0" class="preview-card">
            <p class="item-title">
              {{ activeVoicePack?.name || '暂无' }}
            </p>
            <p class="item-meta">
              {{ getStudioVoicePackSourceLabel(activeVoicePack?.sourceType) }}
            </p>
            <p class="muted-text">
              voice={{ workspace.speechSettings.voice }} / model={{ workspace.speechSettings.model || '跟随默认模型' }} / rate={{ workspace.speechSettings.rate.toFixed(2) }}
            </p>
            <p class="muted-text">
              资产包={{ activeVoicePack?.assetPackageId || '未绑定' }}
            </p>
          </div>
          <div v-else class="empty-state">
            当前生命还没有正式语音包记录。
          </div>
        </section>
      </div>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>语音资产包列表</h2>
            <p>这里先展示后台已经能看见的资产包摘要、关联语音包和样本清单，后续再继续补试听、导入、删除和主样本切换。</p>
          </div>
        </header>

        <div v-if="workspace.voiceAssetPackages.length > 0" class="asset-grid">
          <article
            v-for="assetPackage in workspace.voiceAssetPackages"
            :key="assetPackage.assetPackageId"
            class="asset-card"
          >
            <div class="asset-card-header">
              <div>
                <h3>{{ assetPackage.name }}</h3>
                <p>{{ assetPackage.description }}</p>
              </div>
              <span class="status-badge published">
                {{ getStudioVoiceAssetPackageSourceLabel(assetPackage.sourceType) }}
              </span>
            </div>

            <div class="asset-meta">
              <span>样本数={{ assetPackage.sampleCount }}</span>
              <span>资产数={{ assetPackage.assetIds.length }}</span>
              <span>主样本={{ assetPackage.primarySampleId || '未设置' }}</span>
            </div>
            <div class="asset-meta">
              <span>创建于 {{ formatTime(assetPackage.createdAt) }}</span>
              <span>更新于 {{ formatTime(assetPackage.updatedAt) }}</span>
            </div>

            <div class="asset-subsection">
              <p class="subsection-label">关联语音包</p>
              <div class="chip-list">
                <span
                  v-for="voicePack in resolveLinkedVoicePacks(assetPackage.assetPackageId)"
                  :key="voicePack.voicePackId"
                  class="chip"
                >
                  {{ voicePack.name }} · {{ getStudioVoicePackSourceLabel(voicePack.sourceType) }}
                  <strong v-if="workspace.activeVoicePackId === voicePack.voicePackId">当前</strong>
                </span>
              </div>
            </div>

            <div class="asset-subsection">
              <p class="subsection-label">样本清单</p>
              <ul v-if="assetPackage.samples.length > 0" class="sample-list">
                <li v-for="sample in assetPackage.samples" :key="sample.sampleId" class="sample-item">
                  <div>
                    <p class="sample-title">
                      {{ sample.fileName }}
                      <span v-if="sample.isPrimary" class="primary-chip">主样本</span>
                    </p>
                    <p class="sample-meta">
                      {{ sample.voicePackName }} / {{ sample.mimeType }} / {{ formatBytes(sample.sizeBytes) }}
                    </p>
                  </div>
                  <span class="muted-text">{{ formatTime(sample.importedAt) }}</span>
                </li>
              </ul>
              <p v-else class="muted-text">
                当前还没有样本级明细，说明这组资产暂时仍是引用态。
              </p>
            </div>

            <div class="asset-subsection">
              <p class="subsection-label">资产标识</p>
              <p class="item-meta">
                {{ assetPackage.assetIds.length > 0 ? assetPackage.assetIds.join('、') : '暂无' }}
              </p>
            </div>
          </article>
        </div>
        <div v-else class="empty-state">
          当前生命还没有可观察的语音资产包。语音包切换链已经进入后台，但试听、导入和导出仍待后续补齐。
        </div>
      </section>
    </template>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>

<style scoped>
.detail-grid {
  display: grid;
  gap: 1.25rem;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
}

.asset-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
}

.asset-card {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem 1.1rem;
}

.asset-card-header {
  align-items: flex-start;
  display: flex;
  gap: 1rem;
  justify-content: space-between;
}

.asset-card-header h3 {
  font-size: 1rem;
  font-weight: 600;
  margin: 0;
}

.asset-card-header p {
  color: var(--ios-text-secondary);
  font-size: 0.9rem;
  line-height: 1.5;
  margin: 0.35rem 0 0;
}

.asset-meta {
  color: var(--ios-text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 0.9rem;
  font-size: 0.86rem;
}

.asset-subsection {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.subsection-label {
  color: var(--ios-text-secondary);
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  margin: 0;
  text-transform: uppercase;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.chip {
  align-items: center;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 999px;
  color: var(--ios-text-main);
  display: inline-flex;
  font-size: 0.84rem;
  gap: 0.35rem;
  padding: 0.4rem 0.7rem;
}

.sample-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.sample-item {
  align-items: center;
  background: rgba(255, 255, 255, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 0.95rem;
  display: flex;
  gap: 1rem;
  justify-content: space-between;
  padding: 0.8rem 0.95rem;
}

.sample-title,
.sample-meta {
  margin: 0;
}

.sample-title {
  align-items: center;
  color: var(--ios-text-main);
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  line-height: 1.45;
}

.sample-meta {
  color: var(--ios-text-secondary);
  font-size: 0.85rem;
  line-height: 1.4;
}

.primary-chip {
  background: rgba(0, 122, 255, 0.12);
  border-radius: 999px;
  color: rgba(0, 86, 179, 1);
  font-size: 0.76rem;
  font-weight: 600;
  padding: 0.12rem 0.45rem;
}
</style>
