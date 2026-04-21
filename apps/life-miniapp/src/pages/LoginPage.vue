<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import { getMiniappHealthStatusLabel } from '@/display'
import { miniappClient, miniappState, setMiniappIdentity } from '@/runtime'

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
      message.value = '这个渠道身份还没有绑定平台用户，请先使用演示账号 wx-user-1。'
      return
    }

    setMiniappIdentity({
      channelUserId: channelUserId.value,
      displayName: identity.user.displayName,
      userId: identity.user.userId,
    })
    miniappState.lives = await miniappClient.listLives(identity.user.userId)
    await router.push('/lives')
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
  <main class="screen">
    <section class="hero-card">
      <p class="eyebrow">
        微信首发端
      </p>
      <h1>中文友好的数字生命入口</h1>
      <p class="lead">
        这里先把最小首发链路跑通：统一账号解析、生命目录选择、会话进入和最近回流恢复。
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
        {{ isSubmitting ? '登录中…' : '进入生命目录' }}
      </button>

      <p class="hint">
        当前演示账号：`wx-user-1`
      </p>
      <p v-if="message" class="status-message danger">
        {{ message }}
      </p>
      <p v-else class="status-message">
        服务健康状态：{{ getMiniappHealthStatusLabel(miniappState.healthStatus) }}
      </p>
    </section>
  </main>
</template>
