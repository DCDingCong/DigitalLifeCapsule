<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioRoleLabel } from '@/display'
import { logoutStudio, studioState } from '@/runtime'

defineProps<{
  description: string
  title: string
}>()

const route = useRoute()
const router = useRouter()

const navigationSections = computed(() => [
  {
    items: [
      { label: '控制台', path: '/dashboard' },
      { label: '生命管理', path: '/lives' },
      { label: '配置中台', path: '/config-center' },
      { label: '共享记忆', path: '/shared-memories' },
      { label: '用户关系', path: '/relations' },
      { label: '会话与主动消息', path: '/sessions' },
      { label: '发布中心', path: '/publish-center' },
      { label: '审计中心', path: '/audit-center' },
    ],
    title: '后台模块',
  },
])

const currentSectionLabel = computed(() => {
  const current = route.path
  if (current.startsWith('/lives'))
    return '生命管理'
  if (current.startsWith('/config-center'))
    return '配置中台'
  if (current.startsWith('/shared-memories'))
    return '共享记忆'
  if (current.startsWith('/relations'))
    return '用户关系'
  if (current.startsWith('/sessions') || current.startsWith('/preview'))
    return '会话与主动消息'
  if (current.startsWith('/publish-center') || current.startsWith('/release-records') || current.startsWith('/rollback'))
    return '发布中心'
  if (current.startsWith('/audit-center'))
    return '审计中心'

  return '控制台'
})

function isActive(path: string) {
  if (path === '/dashboard')
    return route.path === path

  return route.path.startsWith(path)
}

async function handleLogout() {
  await logoutStudio()
  await router.push('/')
}
</script>

<template>
  <main class="studio-screen">
    <aside class="studio-sidebar">
      <div class="studio-brand">
        <div class="brand-mark" />
        <div>
          <p class="brand-name">
            Life Studio
          </p>
          <p class="brand-subtitle">
            数字生命正式后台
          </p>
        </div>
      </div>

      <nav class="sidebar-nav">
        <div v-for="section in navigationSections" :key="section.title">
          <div class="nav-section-title">
            {{ section.title }}
          </div>
          <div class="nav-section">
            <button
              v-for="item in section.items"
              :key="item.path"
              :class="['sidebar-link', { active: isActive(item.path) }]"
              @click="router.push(item.path)"
            >
              <span class="sidebar-link-text">{{ item.label }}</span>
            </button>
          </div>
        </div>
      </nav>

      <div class="sidebar-footer">
        <div class="admin-avatar">
          A
        </div>
        <div>
          <p class="sidebar-footer-name">
            {{ studioState.account?.displayName ?? '后台管理员' }}
          </p>
          <p class="sidebar-footer-role">
            {{ getStudioRoleLabel('platform-admin') }}
          </p>
        </div>
      </div>
    </aside>

    <section class="studio-main">
      <header class="studio-topbar">
        <p class="topbar-path">
          Life Studio <span>/</span> {{ currentSectionLabel }}
        </p>
        <div class="header-actions">
          <div class="admin-chip">
            {{ studioState.account?.username ?? 'admin' }} / {{ getStudioRoleLabel('platform-admin') }}
          </div>
          <button class="ghost-button" @click="handleLogout">
            退出后台
          </button>
        </div>
      </header>

      <section class="studio-shell">
        <header class="studio-header">
          <div>
            <p class="eyebrow">
              正式后台工作流
            </p>
            <h1>{{ title }}</h1>
            <p class="lead">
              {{ description }}
            </p>
          </div>
        </header>

        <slot />
      </section>
    </section>
  </main>
</template>
