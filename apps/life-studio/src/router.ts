import { createRouter, createWebHistory } from 'vue-router'

import AuditCenterPage from './pages/AuditCenterPage.vue'
import CapabilityConfigPage from './pages/CapabilityConfigPage.vue'
import ConfigCenterPage from './pages/ConfigCenterPage.vue'
import CreateLifePage from './pages/CreateLifePage.vue'
import DashboardPage from './pages/DashboardPage.vue'
import GovernanceProfilesPage from './pages/GovernanceProfilesPage.vue'
import LifeAvailabilityPage from './pages/LifeAvailabilityPage.vue'
import LifeDetailPage from './pages/LifeDetailPage.vue'
import LifeObserverPage from './pages/LifeObserverPage.vue'
import LifeVoiceAssetsPage from './pages/LifeVoiceAssetsPage.vue'
import LivesListPage from './pages/LivesListPage.vue'
import LoginPage from './pages/LoginPage.vue'
import ModelRoutesPage from './pages/ModelRoutesPage.vue'
import PreviewPage from './pages/PreviewPage.vue'
import ProviderSecretsPage from './pages/ProviderSecretsPage.vue'
import PublishCenterPage from './pages/PublishCenterPage.vue'
import RelationDetailPage from './pages/RelationDetailPage.vue'
import RelationsPage from './pages/RelationsPage.vue'
import ReleaseRecordsPage from './pages/ReleaseRecordsPage.vue'
import RollbackExecutePage from './pages/RollbackExecutePage.vue'
import RollbackRecordsPage from './pages/RollbackRecordsPage.vue'
import SessionsPage from './pages/SessionsPage.vue'
import SharedMemoriesPage from './pages/SharedMemoriesPage.vue'
import SharedMemoryDetailPage from './pages/SharedMemoryDetailPage.vue'
import VoiceProfilesPage from './pages/VoiceProfilesPage.vue'
import { getCanonicalLifeRouteParam } from './life-route'
import { restoreStudioSession, studioState } from './runtime'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      component: LoginPage,
      meta: { unauthOnly: true },
      path: '/',
    },
    {
      component: DashboardPage,
      meta: { requiresAuth: true },
      path: '/dashboard',
    },
    {
      component: LivesListPage,
      meta: { requiresAuth: true },
      path: '/lives',
    },
    {
      component: CreateLifePage,
      meta: { requiresAuth: true },
      path: '/lives/new',
    },
    {
      component: LifeDetailPage,
      meta: { requiresAuth: true },
      path: '/lives/:lifeRef',
    },
    {
      component: LifeObserverPage,
      meta: { requiresAuth: true },
      path: '/lives/:lifeRef/observer',
    },
    {
      component: LifeAvailabilityPage,
      meta: { requiresAuth: true },
      path: '/lives/:lifeRef/availability',
    },
    {
      component: LifeVoiceAssetsPage,
      meta: { requiresAuth: true },
      path: '/lives/:lifeRef/voice-assets',
    },
    {
      component: ConfigCenterPage,
      meta: { requiresAuth: true },
      path: '/config-center',
    },
    {
      component: CapabilityConfigPage,
      meta: { requiresAuth: true },
      path: '/config-center/capability-config',
    },
    {
      component: ProviderSecretsPage,
      meta: { requiresAuth: true },
      path: '/config-center/provider-secrets',
    },
    {
      component: ModelRoutesPage,
      meta: { requiresAuth: true },
      path: '/config-center/model-routes',
    },
    {
      component: VoiceProfilesPage,
      meta: { requiresAuth: true },
      path: '/config-center/voice-profiles',
    },
    {
      component: GovernanceProfilesPage,
      meta: { requiresAuth: true },
      path: '/config-center/governance',
    },
    {
      component: SharedMemoriesPage,
      meta: { requiresAuth: true },
      path: '/shared-memories',
    },
    {
      component: SharedMemoryDetailPage,
      meta: { requiresAuth: true },
      path: '/shared-memories/:memoryId',
    },
    {
      component: RelationsPage,
      meta: { requiresAuth: true },
      path: '/relations',
    },
    {
      component: RelationDetailPage,
      meta: { requiresAuth: true },
      path: '/relations/:relationId',
    },
    {
      component: SessionsPage,
      meta: { requiresAuth: true },
      path: '/sessions',
    },
    {
      component: PreviewPage,
      meta: { requiresAuth: true },
      path: '/preview/:lifeRef',
    },
    {
      component: PublishCenterPage,
      meta: { requiresAuth: true },
      path: '/publish-center',
    },
    {
      component: ReleaseRecordsPage,
      meta: { requiresAuth: true },
      path: '/release-records/:lifeRef',
    },
    {
      component: RollbackRecordsPage,
      meta: { requiresAuth: true },
      path: '/rollback-records/:lifeRef',
    },
    {
      component: RollbackExecutePage,
      meta: { requiresAuth: true },
      path: '/rollback-execute/:lifeRef/:releaseId',
    },
    {
      component: AuditCenterPage,
      meta: { requiresAuth: true },
      path: '/audit-center',
    },
  ],
})

router.beforeEach(async (to) => {
  await restoreStudioSession()

  if (to.meta.requiresAuth && !studioState.isAuthenticated)
    return '/'

  if (to.meta.unauthOnly && studioState.isAuthenticated)
    return '/dashboard'

  const lifeRef = Array.isArray(to.params.lifeRef)
    ? to.params.lifeRef[0]
    : typeof to.params.lifeRef === 'string'
      ? to.params.lifeRef
      : ''

  if (lifeRef) {
    const canonicalLifeRef = getCanonicalLifeRouteParam(lifeRef)

    if (canonicalLifeRef && canonicalLifeRef !== lifeRef) {
      const segments = to.path.split('/')
      const lifeRefIndex = segments.findIndex(segment => segment === lifeRef)

      if (lifeRefIndex >= 0) {
        segments[lifeRefIndex] = canonicalLifeRef
        return {
          hash: to.hash,
          path: segments.join('/'),
          query: to.query,
          replace: true,
        }
      }
    }
  }

  return true
})
