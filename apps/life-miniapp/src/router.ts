import { createRouter, createWebHistory } from 'vue-router'

import ChatPage from './pages/ChatPage.vue'
import LifeDirectoryPage from './pages/LifeDirectoryPage.vue'
import LoginPage from './pages/LoginPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      component: LoginPage,
      path: '/',
    },
    {
      component: LifeDirectoryPage,
      path: '/lives',
    },
    {
      component: ChatPage,
      path: '/chat/:lifeId',
    },
  ],
})
