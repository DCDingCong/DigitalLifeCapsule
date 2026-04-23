<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { getStudioRoleLabel } from '@/display'
import { logoutStudio, studioState } from '@/runtime'

defineProps<{
  description: string
  title: string
}>()

const route = useRoute()
const router = useRouter()
const isAccountMenuOpen = ref(false)
const accountMenuRef = ref<HTMLElement | null>(null)

const navigationSections = [
  {
    hint: '入口与全局态势',
    items: [
      { label: '控制台', path: '/dashboard' },
    ],
    title: '总览',
  },
  {
    hint: '生命与关系运营',
    items: [
      { label: '生命管理', path: '/lives' },
      { label: '共享记忆', path: '/shared-memories' },
      { label: '用户关系', path: '/relations' },
      { label: '会话与主动消息', path: '/sessions' },
    ],
    title: '生命工作台',
  },
  {
    hint: '配置、能力与上线动作',
    items: [
      { label: '配置中台', path: '/config-center' },
      { label: '发布中心', path: '/publish-center' },
    ],
    title: '配置与发布',
  },
  {
    hint: '高风险动作留痕',
    items: [
      { label: '审计中心', path: '/audit-center' },
    ],
    title: '安全与审计',
  },
]

function isActive(path: string) {
  if (path === '/dashboard')
    return route.path === path

  return route.path.startsWith(path)
}

function closeAccountMenu() {
  isAccountMenuOpen.value = false
}

function toggleAccountMenu() {
  isAccountMenuOpen.value = !isAccountMenuOpen.value
}

function handleDocumentClick(event: MouseEvent) {
  const menuRoot = accountMenuRef.value
  const target = event.target

  if (!menuRoot || !(target instanceof Node))
    return

  if (!menuRoot.contains(target))
    closeAccountMenu()
}

async function handleLogout() {
  closeAccountMenu()
  await logoutStudio()
  await router.push('/')
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
})
</script>

<template>
  <main class="studio-screen">
    <aside class="studio-sidebar">
      <div class="studio-brand">
        <div class="brand-mark">
          <div class="brand-mark-core" />
        </div>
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
        <div v-for="section in navigationSections" :key="section.title" class="nav-group">
          <div class="nav-group-head">
            <p class="nav-section-title">
              {{ section.title }}
            </p>
            <p class="nav-section-hint">
              {{ section.hint }}
            </p>
          </div>
          <div class="nav-section">
            <button
              v-for="item in section.items"
              :key="item.path"
              :class="['sidebar-link', { active: isActive(item.path) }]"
              @click="router.push(item.path)"
            >
              <span class="sidebar-link-indicator" />
              <span class="sidebar-link-text">{{ item.label }}</span>
            </button>
          </div>
        </div>
      </nav>

      <div ref="accountMenuRef" class="sidebar-account-slot">
        <button class="sidebar-footer sidebar-account-button" type="button" @click.stop="toggleAccountMenu">
          <div class="admin-avatar">
            A
          </div>
          <div class="sidebar-account-copy">
            <p class="sidebar-footer-name">
              {{ studioState.account?.displayName ?? '后台管理员' }}
            </p>
            <p class="sidebar-footer-role">
              {{ studioState.account?.username ?? 'admin' }} / {{ getStudioRoleLabel('platform-admin') }}
            </p>
          </div>
          <span :class="['sidebar-account-caret', { open: isAccountMenuOpen }]" />
        </button>

        <transition name="sidebar-menu-fade">
          <div v-if="isAccountMenuOpen" class="sidebar-account-menu">
            <div class="sidebar-account-menu-header">
              <p class="sidebar-account-menu-title">{{ studioState.account?.displayName ?? '后台管理员' }}</p>
              <p class="sidebar-account-menu-meta">{{ studioState.account?.username ?? 'admin' }} / {{ getStudioRoleLabel('platform-admin') }}</p>
            </div>
            <button class="sidebar-account-menu-item danger" type="button" @click="handleLogout">
              退出账号
            </button>
          </div>
        </transition>
      </div>
    </aside>

    <section class="studio-main">
      <section class="studio-shell">
        <div class="studio-page-root">
          <slot />
        </div>
      </section>
    </section>
  </main>
</template>
