import { createRouter, createWebHistory } from 'vue-router'

import LifeWorkspacePage from './pages/life-workspace-page.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'life-workspace',
      component: LifeWorkspacePage,
    },
  ],
})
