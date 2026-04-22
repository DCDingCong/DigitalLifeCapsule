import { createRouter, createWebHistory } from 'vue-router'

import AccountSettingsPage from './pages/AccountSettingsPage.vue'
import ChatPage from './pages/ChatPage.vue'
import LifeDirectoryPage from './pages/LifeDirectoryPage.vue'
import LifeHomePage from './pages/LifeHomePage.vue'
import LoginPage from './pages/LoginPage.vue'
import RecentInteractionsPage from './pages/RecentInteractionsPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      component: LoginPage,
      path: '/',
      name: 'login',
    },
    {
      component: LifeDirectoryPage,
      path: '/lives',
      name: 'lives',
    },
    {
      component: RecentInteractionsPage,
      path: '/recent',
      name: 'recent',
    },
    {
      component: AccountSettingsPage,
      path: '/account',
      name: 'account',
    },
    {
      component: LifeHomePage,
      path: '/life/:lifeId',
      name: 'life-home',
    },
    {
      component: ChatPage,
      path: '/chat/:lifeId',
      name: 'chat',
    },
  ],
})
