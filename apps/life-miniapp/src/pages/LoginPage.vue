<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import { getMiniappHealthStatusLabel } from '@/display'
import {
  miniappClient,
  miniappState,
  resolveMiniappHomePath,
  setMiniappIdentity,
} from '@/runtime'

const router = useRouter()
const channelUserId = ref('wx-user-1')
const message = ref('')
const isSubmitting = ref(false)

async function enterMiniapp() {
  isSubmitting.value = true
  message.value = ''

  try {
    const health = await miniappClient.getHealth()
    miniappState.healthStatus = health.status

    const identity = await miniappClient.resolveIdentity({
      channel: 'wechat-miniapp',
      channelUserId: channelUserId.value,
    })

    if (identity.bindingStatus !== 'bound' || !identity.user) {
      message.value = '当前微信身份还没有绑定到平台账号，请先完成绑定后再进入。'
      return
    }

    setMiniappIdentity({
      channelUserId: channelUserId.value,
      displayName: identity.user.displayName,
      userId: identity.user.userId,
    })
    miniappState.lives = await miniappClient.listLives(identity.user.userId)
    await router.push(resolveMiniappHomePath(identity.user.userId))
  }
  catch (error) {
    message.value = error instanceof Error ? error.message : '登录失败，请稍后再试。'
  }
  finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <main class="screen auth-screen">
    <section class="auth-panel">
      <p class="eyebrow">
        微信首发端
      </p>
      <h1>进入你的数字生命入口</h1>
      <p class="lead">
        先用统一账号进入，再从“生命”或“最近”继续。这个入口优先服务高频、轻量、可继续的小程序体验。
      </p>

      <div class="field-group">
        <label for="channel-user-id">渠道用户 ID</label>
        <input
          id="channel-user-id"
          v-model="channelUserId"
          class="text-input"
          placeholder="请输入已绑定的小程序用户 ID"
        >
      </div>

      <button class="primary-button" :disabled="isSubmitting" @click="enterMiniapp">
        {{ isSubmitting ? '进入中…' : '进入数字生命' }}
      </button>

      <section class="auth-meta">
        <div>
          <p class="meta-label">
            演示微信身份
          </p>
          <p class="meta-value mono">
            wx-user-1
          </p>
        </div>
        <div>
          <p class="meta-label">
            服务状态
          </p>
          <p class="meta-value">
            {{ getMiniappHealthStatusLabel(miniappState.healthStatus) }}
          </p>
        </div>
      </section>

      <p v-if="message" class="status-message danger auth-message">
        {{ message }}
      </p>
    </section>
  </main>
</template>
