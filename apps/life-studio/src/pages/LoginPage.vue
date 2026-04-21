<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import { loginStudio } from '@/runtime'

const router = useRouter()
const errorMessage = ref('')
const isSubmitting = ref(false)
const form = reactive({
  password: 'ChangeMe123!',
  username: 'admin',
})

async function submitLogin() {
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    await loginStudio({
      password: form.password,
      username: form.username,
    })
    await router.push('/dashboard')
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '后台登录失败，请检查账号和密码。'
  }
  finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <main class="studio-screen studio-screen-login">
    <section class="login-shell">
      <div class="login-panel">
        <p class="eyebrow">
          Life Studio
        </p>
        <h1>后台管理员登录</h1>
        <p class="lead">
          从这里进入正式后台，完成生命创建、配置中台维护、真实预览、发布与回滚。
        </p>

        <form class="field-grid" @submit.prevent="submitLogin">
          <label class="field-group">
            <span>管理员账号</span>
            <input v-model="form.username" class="text-input" autocomplete="username">
          </label>
          <label class="field-group">
            <span>管理员密码</span>
            <input v-model="form.password" class="text-input" autocomplete="current-password" type="password">
          </label>

          <div class="action-row">
            <button class="primary-button" :disabled="isSubmitting" type="submit">
              {{ isSubmitting ? '登录中…' : '进入后台' }}
            </button>
          </div>
        </form>

        <p class="muted-text">
          默认演示账号：`admin` / `ChangeMe123!`
        </p>
        <p v-if="errorMessage" class="status-message danger">
          {{ errorMessage }}
        </p>
      </div>
    </section>
  </main>
</template>
