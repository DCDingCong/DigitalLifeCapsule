<script setup lang="ts">
import { useRouter } from 'vue-router'

import MiniappTabBar from '@/MiniappTabBar.vue'
import {
  getMiniappNotificationPermissionLabel,
  getMiniappNotificationSummary,
} from '@/display'
import {
  clearMiniappIdentity,
  miniappPreferences,
  miniappState,
  persistMiniappPreferences,
} from '@/runtime'

const router = useRouter()

if (!miniappState.userId)
  void router.replace('/')

function enableNotifications() {
  persistMiniappPreferences({
    notificationPermission: 'granted',
    proactiveNotificationsEnabled: true,
    systemNotificationsEnabled: true,
  })
}

function openSystemSettings() {
  persistMiniappPreferences({
    notificationPermission: 'granted',
    systemNotificationsEnabled: true,
  })
}

function toggleProactiveNotifications() {
  const nextValue = !miniappPreferences.proactiveNotificationsEnabled
  persistMiniappPreferences({
    proactiveNotificationsEnabled: nextValue,
  })
}

function toggleSystemNotifications() {
  const nextValue = !miniappPreferences.systemNotificationsEnabled
  persistMiniappPreferences({
    notificationPermission: nextValue ? 'granted' : 'denied',
    proactiveNotificationsEnabled: nextValue ? miniappPreferences.proactiveNotificationsEnabled : false,
    systemNotificationsEnabled: nextValue,
  })
}

function logout() {
  clearMiniappIdentity()
  void router.replace('/')
}
</script>

<template>
  <main class="screen">
    <section class="page-surface">
      <header class="page-hero">
        <p class="eyebrow">
          我的
        </p>
        <h1>账号、渠道与通知</h1>
        <p class="lead">
          通知设置不会阻塞聊天，但这里会成为正式的小程序权限落点。
        </p>
      </header>

      <section class="settings-stack">
        <article class="settings-panel">
          <div class="settings-header">
            <div>
              <h2>账号信息</h2>
              <p>当前已绑定到统一平台账号的小程序身份。</p>
            </div>
          </div>

          <div class="settings-row">
            <span class="settings-label">当前昵称</span>
            <span class="settings-value">{{ miniappState.displayName || '演示用户' }}</span>
          </div>
          <div class="settings-row">
            <span class="settings-label">平台用户 ID</span>
            <span class="settings-value mono">{{ miniappState.userId }}</span>
          </div>
          <div class="settings-row">
            <span class="settings-label">微信身份</span>
            <span class="settings-value mono">{{ miniappState.channelUserId }}</span>
          </div>
        </article>

        <article class="settings-panel">
          <div class="settings-header">
            <div>
              <h2>通知状态</h2>
              <p>
                {{
                  getMiniappNotificationSummary({
                    permission: miniappPreferences.notificationPermission,
                    proactiveNotificationsEnabled: miniappPreferences.proactiveNotificationsEnabled,
                  })
                }}
              </p>
            </div>
            <span class="status-pill">
              {{ getMiniappNotificationPermissionLabel(miniappPreferences.notificationPermission) }}
            </span>
          </div>

          <div class="settings-row">
            <span class="settings-label">系统通知</span>
            <button class="switch-button" @click="toggleSystemNotifications">
              {{ miniappPreferences.systemNotificationsEnabled ? '已开启' : '未开启' }}
            </button>
          </div>

          <div class="settings-row">
            <span class="settings-label">主动消息提醒</span>
            <button
              class="switch-button"
              :disabled="miniappPreferences.notificationPermission !== 'granted'"
              @click="toggleProactiveNotifications"
            >
              {{ miniappPreferences.proactiveNotificationsEnabled ? '已开启' : '未开启' }}
            </button>
          </div>

          <div class="action-row compact">
            <button class="primary-button" @click="enableNotifications">
              开启通知
            </button>
            <button class="ghost-button" @click="openSystemSettings">
              去系统设置
            </button>
          </div>
        </article>
      </section>

      <section class="action-row">
        <button class="secondary-button" @click="router.push('/recent')">
          回到最近
        </button>
        <button class="ghost-button danger-button" @click="logout">
          退出当前账号
        </button>
      </section>
    </section>

    <MiniappTabBar />
  </main>
</template>
