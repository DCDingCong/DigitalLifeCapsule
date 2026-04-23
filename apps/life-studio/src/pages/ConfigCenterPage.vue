<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { getStudioPlatformKindLabel, getStudioProviderTypeLabel } from '@/display'
import { studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

const router = useRouter()
const errorMessage = ref('')
const isLoading = ref(true)
const providerProfiles = ref<Awaited<ReturnType<typeof studioClient.getProviderSecretProfiles>>>([])
const platformProfiles = ref<Awaited<ReturnType<typeof studioClient.getPlatformConfigProfiles>>>([])

async function loadOverview() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    const [providers, platforms] = await Promise.all([
      studioClient.getProviderSecretProfiles(),
      studioClient.getPlatformConfigProfiles(),
    ])
    providerProfiles.value = providers
    platformProfiles.value = platforms
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '配置中台概览加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadOverview()
})
</script>

<template>
  <StudioShell
    description="配置中台统一托管 Provider 密钥、网关路由、语音与治理模板，生命只能引用已发布档案。"
    title="配置中台"
  >
    <section class="panel-card">
      <header class="section-heading">
        <div>
          <h2>正式版配置结构</h2>
          <p>这里不再把配置视作单个生命表单，而是统一维护平台级档案，再由生命引用。</p>
        </div>
      </header>

      <div v-if="isLoading" class="empty-state">
        正在加载配置中台概览…
      </div>
      <div v-else class="metric-grid">
        <article class="metric-card config-metric-card">
          <p class="metric-label">Provider 密钥档案</p>
          <p class="metric-value">{{ providerProfiles.length }}</p>
        </article>
        <article class="metric-card config-metric-card">
          <p class="metric-label">平台配置档案</p>
          <p class="metric-value">{{ platformProfiles.length }}</p>
        </article>
        <article class="metric-card config-metric-card">
          <p class="metric-label">已发布 Provider</p>
          <p class="metric-value">{{ providerProfiles.filter(item => item.status === 'published').length }}</p>
        </article>
        <article class="metric-card config-metric-card">
          <p class="metric-label">已发布平台配置</p>
          <p class="metric-value">{{ platformProfiles.filter(item => item.status === 'published').length }}</p>
        </article>
      </div>
    </section>

    <div class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>Provider 与密钥档案</h2>
            <p>统一托管模型、语音、网关等敏感凭据。</p>
          </div>
          <button class="primary-button" @click="router.push('/config-center/provider-secrets')">
            进入管理
          </button>
        </header>

        <ul class="compact-list">
          <li v-for="profile in providerProfiles.slice(0, 4)" :key="profile.profileId" class="list-card">
            <div>
              <p class="item-title">{{ profile.label }}</p>
              <p class="item-meta">{{ getStudioProviderTypeLabel(profile.profileType) }} / {{ profile.summary }}</p>
            </div>
            <span :class="['status-badge', profile.status]">{{ profile.status === 'published' ? '已发布' : '草稿' }}</span>
          </li>
        </ul>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>平台配置档案</h2>
            <p>维护网关与模型路由、语音表达、治理与主动策略模板。</p>
          </div>
        </header>

        <ul class="compact-list">
          <li v-for="profile in platformProfiles.slice(0, 6)" :key="profile.profileId" class="list-card">
            <div>
              <p class="item-title">{{ profile.label }}</p>
              <p class="item-meta">{{ getStudioPlatformKindLabel(profile.profileKind) }} / {{ profile.summary }}</p>
            </div>
            <span :class="['status-badge', profile.status]">{{ profile.status === 'published' ? '已发布' : '草稿' }}</span>
          </li>
        </ul>

        <div class="action-row">
          <button class="ghost-button" @click="router.push('/config-center/capability-config')">
            生命能力配置
          </button>
          <button class="ghost-button" @click="router.push('/config-center/model-routes')">
            网关与模型路由
          </button>
          <button class="ghost-button" @click="router.push('/config-center/voice-profiles')">
            语音与表达档案
          </button>
          <button class="ghost-button" @click="router.push('/config-center/governance')">
            治理与主动策略模板
          </button>
        </div>
      </section>
    </div>

    <p v-if="errorMessage" class="status-message danger">
      {{ errorMessage }}
    </p>
  </StudioShell>
</template>

<style scoped>
.config-metric-card {
  display: flex;
  flex-direction: column;
  gap: 0.38rem;
  justify-content: flex-start;
  min-height: 118px;
  padding: 0.85rem 1rem 0.8rem;
}

.config-metric-card .metric-label,
.config-metric-card .metric-value {
  margin: 0;
}

.config-metric-card .metric-value {
  font-size: clamp(1.95rem, 3vw, 2.55rem);
}

.dashboard-columns {
  flex: 1;
  min-height: 0;
}

.dashboard-columns > .panel-card {
  min-height: 0;
  overflow: hidden;
}

.compact-list {
  min-height: 0;
  overflow: auto;
  padding-right: 0.15rem;
}

@media (max-width: 1180px) {
  .dashboard-columns,
  .dashboard-columns > .panel-card,
  .compact-list {
    min-height: auto;
    overflow: visible;
  }
}
</style>
