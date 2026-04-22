<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const tabs = [
  {
    description: '浏览生命',
    id: 'lives',
    label: '生命',
    to: '/lives',
  },
  {
    description: '继续关系',
    id: 'recent',
    label: '最近',
    to: '/recent',
  },
  {
    description: '账号通知',
    id: 'account',
    label: '我的',
    to: '/account',
  },
] as const

const activePath = computed(() => route.path)
</script>

<template>
  <nav class="tab-bar" aria-label="微信小程序一级导航">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.id"
      :to="tab.to"
      :class="['tab-link', activePath === tab.to ? 'is-active' : '']"
    >
      <span class="tab-label">{{ tab.label }}</span>
      <span class="tab-description">{{ tab.description }}</span>
    </RouterLink>
  </nav>
</template>
