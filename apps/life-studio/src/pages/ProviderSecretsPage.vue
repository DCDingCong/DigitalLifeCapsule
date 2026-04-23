<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'

import { getStudioProviderTypeLabel, getStudioStatusLabel } from '@/display'
import { createStudioContext, studioClient } from '@/runtime'
import StudioShell from '@/StudioShell.vue'

type ProviderProfileType = 'gateway-provider' | 'model-provider' | 'voice-provider'
type EditorMode = 'guided' | 'json'
type StatusFilter = 'all' | 'archived' | 'draft' | 'published'

interface ProviderFieldTemplate {
  defaultValue?: string
  description: string
  key: string
  label: string
  placeholder: string
  required?: boolean
  secret?: boolean
}

interface ProviderConfigEntry {
  description: string
  existingMaskedValue?: string
  id: string
  key: string
  label: string
  originalKey: string
  placeholder: string
  required: boolean
  secret: boolean
  source: 'custom' | 'preset'
  value: string
}

function isSecretEntry(entry: Pick<ProviderConfigEntry, 'key' | 'secret'>) {
  return entry.secret || isSecretConfigKey(entry.key)
}

const errorMessage = ref('')
const noticeMessage = ref('')
const isLoading = ref(true)
const isSubmitting = ref(false)
const isDrawerOpen = ref(false)
const profiles = ref<Awaited<ReturnType<typeof studioClient.getProviderSecretProfiles>>>([])
const editingProfileId = ref<string | null>(null)
const editingMaskedConfig = ref<Record<string, string>>({})
const configEntries = ref<ProviderConfigEntry[]>([])
const searchText = ref('')
const typeFilter = ref<'all' | ProviderProfileType>('all')
const statusFilter = ref<StatusFilter>('all')

const form = reactive({
  configJson: '',
  editorMode: 'guided' as EditorMode,
  label: '',
  profileType: 'model-provider' as ProviderProfileType,
  summary: '',
})

const PROFILE_TYPE_OPTIONS: Array<{ description: string, label: string, value: ProviderProfileType }> = [
  {
    description: '模型调用通道，通常包括 API Key、Base URL 和组织标识。',
    label: '模型服务',
    value: 'model-provider',
  },
  {
    description: '语音生成或语音识别通道，通常包括 API Key 和音频端点。',
    label: '语音服务',
    value: 'voice-provider',
  },
  {
    description: '内部网关或代理层，通常包括网关密钥与网关地址。',
    label: '网关服务',
    value: 'gateway-provider',
  },
]

const PROFILE_TEMPLATES: Record<ProviderProfileType, { helper: string, sampleJson: string, fields: ProviderFieldTemplate[] }> = {
  'gateway-provider': {
    fields: [
      {
        description: '用于网关鉴权的密钥或令牌。',
        key: 'gatewayKey',
        label: '网关密钥',
        placeholder: 'gw-...',
        required: true,
        secret: true,
      },
      {
        defaultValue: 'https://gateway.example.internal',
        description: '统一网关根地址，通常由平台统一分配。',
        key: 'gatewayUrl',
        label: '网关地址',
        placeholder: 'https://gateway.example.internal',
        required: true,
      },
      {
        description: '可选的租户、环境或部署空间标识。',
        key: 'tenantId',
        label: '租户 / 环境标识',
        placeholder: '例如 prod-cn',
      },
    ],
    helper: '网关档案适合维护内部代理层或统一出口，不建议让生命直接依赖散落的外部 URL。',
    sampleJson: '{\n  "gatewayKey": "gw-...",\n  "gatewayUrl": "https://gateway.example.internal"\n}',
  },
  'model-provider': {
    fields: [
      {
        description: '模型服务的 API Key。编辑旧档案时留空会继续沿用当前托管值。',
        key: 'apiKey',
        label: 'API Key',
        placeholder: 'sk-...',
        required: true,
        secret: true,
      },
      {
        defaultValue: 'https://api.openai.com/v1',
        description: '模型服务的根地址；OpenAI Compatible 通道通常填写到 /v1。',
        key: 'baseUrl',
        label: 'Base URL',
        placeholder: 'https://api.openai.com/v1',
        required: true,
      },
      {
        description: '可选的组织标识，用于区分账单或团队。',
        key: 'organization',
        label: 'Organization',
        placeholder: 'org_...',
      },
      {
        description: '可选的项目标识。',
        key: 'projectId',
        label: 'Project ID',
        placeholder: 'proj_...',
      },
    ],
    helper: '优先用结构化表单维护常见字段，再用附加字段补充少量厂商特有配置。',
    sampleJson: '{\n  "apiKey": "sk-...",\n  "baseUrl": "https://api.openai.com/v1"\n}',
  },
  'voice-provider': {
    fields: [
      {
        description: '语音服务的 API Key。编辑旧档案时留空会继续沿用当前托管值。',
        key: 'apiKey',
        label: 'API Key',
        placeholder: 'sk-...',
        required: true,
        secret: true,
      },
      {
        defaultValue: 'https://api.openai.com/v1/audio',
        description: '语音服务的音频端点或网关地址。',
        key: 'endpoint',
        label: '音频端点',
        placeholder: 'https://api.openai.com/v1/audio',
        required: true,
      },
      {
        description: '可选的区域、机房或部署标识。',
        key: 'region',
        label: '区域 / 部署',
        placeholder: '例如 ap-southeast-1',
      },
    ],
    helper: '语音档案建议明确端点和区域，后续切换语音表达档案时更容易排查音频链路。',
    sampleJson: '{\n  "apiKey": "sk-...",\n  "endpoint": "https://api.openai.com/v1/audio"\n}',
  },
}

function createEntryId() {
  return `provider-config-${Math.random().toString(36).slice(2, 10)}`
}

function normalizeText(value: null | string | undefined) {
  return value?.trim() ?? ''
}

function isSecretConfigKey(key: string) {
  return /key|secret|token|password|credential/i.test(key)
}

function isUrlConfigKey(key: string) {
  return /url|baseurl|endpoint/i.test(key)
}

function parseConfigJson(input: string) {
  const parsed = JSON.parse(input) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('密钥配置必须是 JSON 对象。')

  const record = parsed as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(record).flatMap(([key, value]) => {
      if (typeof value !== 'string')
        throw new Error(`字段 ${key} 的值必须是字符串。`)

      const normalizedKey = normalizeText(key)
      return normalizedKey ? [[normalizedKey, value] as const] : []
    }),
  ) as Record<string, string>
}

function buildEntriesFromConfig(
  profileType: ProviderProfileType,
  config: Record<string, string>,
  existingMasked = editingMaskedConfig.value,
  options: { hideSecretValues?: boolean } = {},
) {
  const template = PROFILE_TEMPLATES[profileType]
  const presetKeys = new Set(template.fields.map(field => field.key))
  const presetEntries = template.fields.map<ProviderConfigEntry>((field) => {
    const maskedValue = existingMasked[field.key]
    const secret = Boolean(field.secret)

    return {
      description: field.description,
      existingMaskedValue: secret ? maskedValue : undefined,
      id: createEntryId(),
      key: field.key,
      label: field.label,
      originalKey: field.key,
      placeholder: field.placeholder,
      required: Boolean(field.required),
      secret,
      source: 'preset',
      value: secret && options.hideSecretValues
        ? ''
        : normalizeText(config[field.key] ?? field.defaultValue ?? ''),
    }
  })

  const customKeys = [...new Set([
    ...Object.keys(config),
    ...Object.keys(existingMasked).filter(key => !presetKeys.has(key) && isSecretConfigKey(key)),
  ])]

  const customEntries = customKeys
    .filter(key => !presetKeys.has(key))
    .map<ProviderConfigEntry>((key) => {
      const maskedValue = existingMasked[key]
      const secret = isSecretConfigKey(key)

      return {
        description: '用于补充少量厂商特有字段；若字段名包含 key、secret、token、password，会自动按敏感字段处理。',
        existingMaskedValue: secret ? maskedValue : undefined,
        id: createEntryId(),
        key,
        label: '附加字段',
        originalKey: key,
        placeholder: '字段值',
        required: false,
        secret,
        source: 'custom',
        value: secret && options.hideSecretValues ? '' : normalizeText(config[key]),
      }
    })

  return [...presetEntries, ...customEntries]
}

function collectConfigPayload(entries: ProviderConfigEntry[]) {
  const config: Record<string, string> = {}
  const preserveKeys: string[] = []

  entries.forEach((entry) => {
    const key = normalizeText(entry.key)
    const value = normalizeText(entry.value)
    const secret = isSecretEntry(entry)
    const canPreserve = Boolean(
      editingProfileId.value
      && secret
      && entry.existingMaskedValue
      && normalizeText(entry.originalKey) === key,
    )

    if (!key)
      return

    if (value) {
      config[key] = value
      return
    }

    if (canPreserve)
      preserveKeys.push(key)
  })

  return {
    config,
    preserveKeys: [...new Set(preserveKeys)],
  }
}

function getTypeTemplate(profileType: ProviderProfileType) {
  return PROFILE_TEMPLATES[profileType]
}

function getCurrentConfigFromEditor() {
  if (form.editorMode === 'json')
    return parseConfigJson(form.configJson)

  return collectConfigPayload(configEntries.value).config
}

function syncJsonFromGuided() {
  form.configJson = JSON.stringify(collectConfigPayload(configEntries.value).config, null, 2)
}

function applyProfileType(profileType: ProviderProfileType, config: Record<string, string> = {}, existingMasked = editingMaskedConfig.value) {
  form.profileType = profileType
  configEntries.value = buildEntriesFromConfig(profileType, config, existingMasked)
  syncJsonFromGuided()
}

function resetForm(profileType: ProviderProfileType = 'model-provider') {
  editingProfileId.value = null
  editingMaskedConfig.value = {}
  errorMessage.value = ''
  noticeMessage.value = ''
  form.label = ''
  form.summary = ''
  form.editorMode = 'guided'
  applyProfileType(profileType, {})
}

function openCreateDrawer(profileType: ProviderProfileType = form.profileType) {
  resetForm(profileType)
  isDrawerOpen.value = true
}

function fillForm(profile: (typeof profiles.value)[number]) {
  editingProfileId.value = profile.profileId
  editingMaskedConfig.value = structuredClone(profile.maskedConfig)
  errorMessage.value = ''
  noticeMessage.value = `已载入 ${profile.label}。敏感字段不会回填，留空即可沿用当前托管值。`
  form.label = profile.label
  form.summary = profile.summary
  form.editorMode = 'guided'
  form.profileType = profile.profileType
  configEntries.value = buildEntriesFromConfig(profile.profileType, profile.maskedConfig, profile.maskedConfig, {
    hideSecretValues: true,
  })
  syncJsonFromGuided()
}

function openEditDrawer(profile: (typeof profiles.value)[number]) {
  fillForm(profile)
  isDrawerOpen.value = true
}

function closeDrawer() {
  isDrawerOpen.value = false
  resetForm(form.profileType)
}

function addCustomEntry() {
  configEntries.value.push({
    description: '用于补充少量厂商特有字段；若字段名里包含 key、secret、token、password，会自动按敏感字段处理。',
    existingMaskedValue: undefined,
    id: createEntryId(),
    key: '',
    label: '附加字段',
    originalKey: '',
    placeholder: '字段值',
    required: false,
    secret: false,
    source: 'custom',
    value: '',
  })
}

function removeCustomEntry(entryId: string) {
  configEntries.value = configEntries.value.filter(entry => entry.id !== entryId)
}

function formatTime(value: null | string | undefined) {
  if (!value)
    return '暂无'

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN')
}

function getProfileMonogram(label: string) {
  const words = label.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    const [firstWord = '', secondWord = ''] = words
    return `${firstWord[0] ?? ''}${secondWord[0] ?? ''}`.toUpperCase()
  }

  return label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '').slice(0, 2).toUpperCase() || 'PF'
}

function validateGuidedProfile() {
  if (!normalizeText(form.label))
    throw new Error('请输入档案名称。')
  if (!normalizeText(form.summary))
    throw new Error('请输入档案摘要。')

  const seenKeys = new Set<string>()

  for (const entry of configEntries.value) {
    const key = normalizeText(entry.key)
    const value = normalizeText(entry.value)
    const secret = isSecretEntry(entry)
    const canPreserve = Boolean(
      editingProfileId.value
      && secret
      && entry.existingMaskedValue
      && normalizeText(entry.originalKey) === key,
    )

    if (entry.source === 'custom' && !key && !value)
      continue

    if (!key)
      throw new Error('附加字段的键不能为空。')
    if (seenKeys.has(key))
      throw new Error(`字段 ${key} 重复了，请保留一份。`)

    seenKeys.add(key)

    if (entry.required && !value && !canPreserve)
      throw new Error(`请填写 ${entry.label}。`)

    if (value && isUrlConfigKey(key)) {
      try {
        new URL(value)
      }
      catch {
        throw new Error(`${entry.label} 需要是合法的 URL。`)
      }
    }
  }

  const payload = collectConfigPayload(configEntries.value)
  if (Object.keys(payload.config).length === 0 && payload.preserveKeys.length === 0)
    throw new Error('至少需要填写一项配置字段。')

  return payload
}

function validateJsonProfile() {
  if (!normalizeText(form.label))
    throw new Error('请输入档案名称。')
  if (!normalizeText(form.summary))
    throw new Error('请输入档案摘要。')

  const config = parseConfigJson(form.configJson)
  Object.entries(config).forEach(([key, value]) => {
    if (isUrlConfigKey(key) && normalizeText(value)) {
      try {
        new URL(value)
      }
      catch {
        throw new Error(`字段 ${key} 需要是合法的 URL。`)
      }
    }
  })

  const preserveKeys = editingProfileId.value
    ? Object.keys(editingMaskedConfig.value).filter(key => isSecretConfigKey(key) && !(key in config))
    : []

  if (Object.keys(config).length === 0 && preserveKeys.length === 0)
    throw new Error('至少需要填写一项配置字段。')

  return { config, preserveKeys }
}

function switchEditorMode(mode: EditorMode) {
  if (mode === form.editorMode)
    return

  errorMessage.value = ''

  if (mode === 'json') {
    syncJsonFromGuided()
    form.editorMode = mode
    return
  }

  try {
    const parsed = parseConfigJson(form.configJson)
    configEntries.value = buildEntriesFromConfig(form.profileType, parsed, editingMaskedConfig.value)
    form.editorMode = mode
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'JSON 配置解析失败。'
  }
}

function applyCurrentTemplate() {
  errorMessage.value = ''

  try {
    const nextConfig = getCurrentConfigFromEditor()
    applyProfileType(form.profileType, nextConfig, editingMaskedConfig.value)
    noticeMessage.value = `已按 ${getStudioProviderTypeLabel(form.profileType)} 模板整理字段。`
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '模板整理失败。'
  }
}

function formatJsonEditor() {
  try {
    form.configJson = JSON.stringify(parseConfigJson(form.configJson), null, 2)
    noticeMessage.value = 'JSON 已格式化。'
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'JSON 格式化失败。'
  }
}

async function loadProfiles() {
  isLoading.value = true
  errorMessage.value = ''

  try {
    profiles.value = await studioClient.getProviderSecretProfiles()
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案加载失败。'
  }
  finally {
    isLoading.value = false
  }
}

async function submitProfile() {
  isSubmitting.value = true
  errorMessage.value = ''
  noticeMessage.value = ''

  try {
    const wasEditing = Boolean(editingProfileId.value)
    const payload = form.editorMode === 'guided'
      ? validateGuidedProfile()
      : validateJsonProfile()
    form.configJson = JSON.stringify(payload.config, null, 2)

    await studioClient.upsertProviderSecretProfile({
      context: createStudioContext('platform-config-center'),
      profile: {
        configJson: form.configJson,
        label: normalizeText(form.label),
        preserveKeys: payload.preserveKeys.length > 0 ? payload.preserveKeys : undefined,
        profileId: editingProfileId.value,
        profileType: form.profileType,
        summary: normalizeText(form.summary),
      },
      reason: editingProfileId.value ? '更新 Provider 与密钥档案草稿。' : '创建 Provider 与密钥档案草稿。',
    })

    await loadProfiles()
    isDrawerOpen.value = false
    resetForm(form.profileType)
    noticeMessage.value = wasEditing ? 'Provider 档案草稿已更新。' : 'Provider 档案草稿已创建。'
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案保存失败。'
  }
  finally {
    isSubmitting.value = false
  }
}

async function publishProfile(profileId: string) {
  errorMessage.value = ''
  noticeMessage.value = ''

  try {
    await studioClient.publishProviderSecretProfile(profileId, '发布 Provider 与密钥档案。', createStudioContext('platform-config-center'))
    await loadProfiles()
    noticeMessage.value = 'Provider 档案已发布。'
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案发布失败。'
  }
}

async function archiveProfile(profileId: string) {
  errorMessage.value = ''
  noticeMessage.value = ''

  try {
    await studioClient.archiveProviderSecretProfile(profileId, '归档 Provider 与密钥档案。', createStudioContext('platform-config-center'))
    await loadProfiles()
    noticeMessage.value = 'Provider 档案已归档。'
  }
  catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Provider 密钥档案归档失败。'
  }
}

const pageTitle = computed(() => editingProfileId.value ? '编辑 Provider 与密钥档案' : '新建 Provider 与密钥档案')
const currentTemplate = computed(() => getTypeTemplate(form.profileType))
const presetEntries = computed(() => configEntries.value.filter(entry => entry.source === 'preset'))
const customEntries = computed(() => configEntries.value.filter(entry => entry.source === 'custom'))
const generatedConfigPreview = computed(() => JSON.stringify(collectConfigPayload(configEntries.value).config, null, 2))
const preservedSecretKeys = computed(() => collectConfigPayload(configEntries.value).preserveKeys)
const visibleProfiles = computed(() => {
  return profiles.value.filter((profile) => {
    if (typeFilter.value !== 'all' && profile.profileType !== typeFilter.value)
      return false
    if (statusFilter.value !== 'all' && profile.status !== statusFilter.value)
      return false
    if (!searchText.value.trim())
      return true

    const keyword = searchText.value.trim().toLowerCase()
    return [
      profile.label,
      profile.summary,
      profile.profileId,
      profile.profileType,
    ].some(value => value.toLowerCase().includes(keyword))
  })
})
const metrics = computed(() => ({
  archived: profiles.value.filter(profile => profile.status === 'archived').length,
  draft: profiles.value.filter(profile => profile.status === 'draft').length,
  published: profiles.value.filter(profile => profile.status === 'published').length,
  total: profiles.value.length,
}))
const typeTabs = computed(() => [
  { count: profiles.value.length, label: '全部', value: 'all' as const },
  ...PROFILE_TYPE_OPTIONS.map(option => ({
    count: profiles.value.filter(profile => profile.profileType === option.value).length,
    label: option.label,
    value: option.value,
  })),
])

onMounted(() => {
  resetForm()
  void loadProfiles()
})
</script>

<template>
  <StudioShell
    description="统一托管模型、语音、网关等敏感密钥配置。结构化表单优先，高级 JSON 作为兜底。"
    title="Provider 与密钥档案"
  >
    <div class="provider-page">
      <section class="panel-card provider-hero">
        <div class="provider-hero-copy">
          <p class="provider-overline">Secret Vault</p>
          <h2>Provider 档案中心</h2>
          <p>这里集中维护模型、语音和网关三类 Provider 档案。敏感字段只支持单向写入，编辑旧档案时留空会沿用线上托管值。</p>
        </div>

        <div class="provider-metrics">
          <article class="metric-chip">
            <span>总档案</span>
            <strong>{{ metrics.total }}</strong>
          </article>
          <article class="metric-chip">
            <span>草稿</span>
            <strong>{{ metrics.draft }}</strong>
          </article>
          <article class="metric-chip">
            <span>已发布</span>
            <strong>{{ metrics.published }}</strong>
          </article>
          <article class="metric-chip">
            <span>已归档</span>
            <strong>{{ metrics.archived }}</strong>
          </article>
        </div>

        <div class="provider-hero-actions">
          <button class="primary-button" type="button" @click="openCreateDrawer()">
            新建档案
          </button>
        </div>
      </section>

      <section class="panel-card provider-filter-panel">
        <div class="provider-filter-row">
          <label class="field-group provider-search">
            <span>搜索</span>
            <input v-model="searchText" class="text-input" placeholder="按名称、摘要、ID 或类型搜索" />
          </label>

          <label class="field-group provider-status-filter">
            <span>状态</span>
            <select v-model="statusFilter" class="text-input">
              <option value="all">全部状态</option>
              <option value="draft">草稿</option>
              <option value="published">已发布</option>
              <option value="archived">已归档</option>
            </select>
          </label>

          <button class="secondary-button" type="button" @click="openCreateDrawer(typeFilter === 'all' ? 'model-provider' : typeFilter)">
            新建当前类型草稿
          </button>
        </div>

        <div class="provider-tabs">
          <button
            v-for="tab in typeTabs"
            :key="tab.value"
            :class="['provider-tab', { active: typeFilter === tab.value }]"
            type="button"
            @click="typeFilter = tab.value"
          >
            <span>{{ tab.label }}</span>
            <strong>{{ tab.count }}</strong>
          </button>
        </div>
      </section>

      <section class="provider-grid-shell">
        <div v-if="isLoading" class="panel-card empty-state">
          正在加载档案...
        </div>

        <div v-else-if="visibleProfiles.length === 0" class="panel-card empty-state">
          当前筛选条件下没有匹配的 Provider 档案。
        </div>

        <div v-else class="provider-grid">
          <article v-for="profile in visibleProfiles" :key="profile.profileId" class="panel-card provider-card">
            <div class="provider-card-head">
              <div class="provider-brand">
                <div class="provider-brand-mark">{{ getProfileMonogram(profile.label) }}</div>
                <div>
                  <p class="provider-card-title">{{ profile.label }}</p>
                  <p class="provider-card-subtitle">{{ getStudioProviderTypeLabel(profile.profileType) }}</p>
                </div>
              </div>
              <span :class="['status-badge', profile.status]">{{ getStudioStatusLabel(profile.status) }}</span>
            </div>

            <p class="provider-card-summary">{{ profile.summary }}</p>

            <div class="provider-card-meta">
              <span>ID：{{ profile.profileId }}</span>
              <span>更新于：{{ formatTime(profile.updatedAt) }}</span>
              <span>发布于：{{ formatTime(profile.publishedAt) }}</span>
            </div>

            <div class="masked-config-grid">
              <div
                v-for="([key, value]) in Object.entries(profile.maskedConfig)"
                :key="key"
                class="masked-config-item"
              >
                <span class="masked-config-key">{{ key }}</span>
                <code class="masked-config-value">{{ value }}</code>
              </div>
            </div>

            <div class="action-row">
              <button class="ghost-button" type="button" @click="openEditDrawer(profile)">
                编辑
              </button>
              <button
                class="secondary-button"
                :disabled="profile.status === 'published'"
                type="button"
                @click="publishProfile(profile.profileId)"
              >
                发布
              </button>
              <button
                class="ghost-button"
                :disabled="profile.status === 'archived'"
                type="button"
                @click="archiveProfile(profile.profileId)"
              >
                归档
              </button>
            </div>
          </article>
        </div>
      </section>

      <Transition name="drawer-fade">
        <div v-if="isDrawerOpen" class="drawer-overlay" @click.self="closeDrawer">
          <aside class="provider-drawer">
            <div class="provider-drawer-shell">
              <header class="provider-drawer-header">
                <div>
                  <p class="provider-overline">Schema Form</p>
                  <h2>{{ pageTitle }}</h2>
                  <p>{{ currentTemplate.helper }}</p>
                </div>
                <button class="ghost-button" type="button" @click="closeDrawer">
                  关闭
                </button>
              </header>

              <div class="provider-drawer-body">
                <div class="field-grid">
                  <label class="field-group">
                    <span>档案名称</span>
                    <input v-model="form.label" class="text-input" placeholder="例如 OpenAI 主模型凭据">
                  </label>
                  <label class="field-group">
                    <span>Provider 类型</span>
                    <select v-model="form.profileType" class="text-input" @change="applyCurrentTemplate">
                      <option v-for="option in PROFILE_TYPE_OPTIONS" :key="option.value" :value="option.value">
                        {{ option.label }}
                      </option>
                    </select>
                    <p class="field-hint">
                      {{ PROFILE_TYPE_OPTIONS.find(option => option.value === form.profileType)?.description }}
                    </p>
                  </label>
                  <label class="field-group field-span">
                    <span>摘要</span>
                    <input v-model="form.summary" class="text-input" placeholder="说明这份档案服务哪条正式链路、适合什么用途">
                  </label>
                </div>

                <div class="editor-toolbar">
                  <div class="segmented-control">
                    <button
                      :class="['segment-button', { active: form.editorMode === 'guided' }]"
                      type="button"
                      @click="switchEditorMode('guided')"
                    >
                      结构化表单
                    </button>
                    <button
                      :class="['segment-button', { active: form.editorMode === 'json' }]"
                      type="button"
                      @click="switchEditorMode('json')"
                    >
                      高级 JSON
                    </button>
                  </div>

                  <div class="action-row">
                    <button class="ghost-button" type="button" @click="applyCurrentTemplate">
                      套用当前模板
                    </button>
                    <button
                      v-if="form.editorMode === 'json'"
                      class="ghost-button"
                      type="button"
                      @click="formatJsonEditor"
                    >
                      格式化 JSON
                    </button>
                  </div>
                </div>

                <template v-if="form.editorMode === 'guided'">
                  <section class="provider-subpanel">
                    <header class="provider-subpanel-header">
                      <div>
                        <h3>推荐字段</h3>
                        <p>敏感字段默认不回显明文；若当前已有托管值，留空即可延用。</p>
                      </div>
                    </header>

                    <div class="field-grid">
                      <label v-for="entry in presetEntries" :key="entry.id" class="field-group">
                        <span>{{ entry.label }}</span>
                        <input
                          v-model="entry.value"
                          :placeholder="isSecretEntry(entry) && entry.existingMaskedValue ? '留空则沿用线上托管配置' : entry.placeholder"
                          :type="isSecretEntry(entry) ? 'password' : 'text'"
                          class="text-input"
                        >
                        <p class="field-hint">{{ entry.description }}</p>
                        <p v-if="entry.existingMaskedValue" class="field-hint accent">
                          当前托管值：{{ entry.existingMaskedValue }}
                        </p>
                      </label>
                    </div>
                  </section>

                  <section class="provider-subpanel">
                    <header class="provider-subpanel-header">
                      <div>
                        <h3>附加字段</h3>
                        <p>用于补充少量厂商特有字段，适合不想改 Schema 时的轻量扩展。</p>
                      </div>
                      <button class="secondary-button" type="button" @click="addCustomEntry">
                        添加字段
                      </button>
                    </header>

                    <div v-if="customEntries.length > 0" class="custom-entry-list">
                      <article v-for="entry in customEntries" :key="entry.id" class="custom-entry-card">
                        <div class="custom-entry-grid">
                          <label class="field-group">
                            <span>字段名</span>
                            <input v-model="entry.key" class="text-input" placeholder="例如 deploymentId">
                          </label>
                          <label class="field-group">
                            <span>字段值</span>
                            <input
                              v-model="entry.value"
                              :placeholder="isSecretEntry(entry) && entry.existingMaskedValue ? '留空则沿用线上托管配置' : entry.placeholder"
                              :type="isSecretEntry(entry) ? 'password' : 'text'"
                              class="text-input"
                            >
                          </label>
                        </div>
                        <div class="custom-entry-footer">
                          <label class="check-row compact">
                            <input v-model="entry.secret" type="checkbox">
                            <span>按敏感字段处理</span>
                          </label>
                          <span v-if="!entry.secret && isSecretConfigKey(entry.key)" class="muted-text">字段名已自动识别为敏感字段</span>
                          <span v-if="entry.existingMaskedValue" class="muted-text">当前托管值：{{ entry.existingMaskedValue }}</span>
                          <button class="ghost-button" type="button" @click="removeCustomEntry(entry.id)">
                            删除
                          </button>
                        </div>
                      </article>
                    </div>
                    <div v-else class="empty-state compact-empty">
                      当前没有附加字段，常见配置已经可以直接在上方表单维护。
                    </div>
                  </section>

                  <section class="provider-subpanel">
                    <header class="provider-subpanel-header">
                      <div>
                        <h3>生成后的 JSON 预览</h3>
                        <p>这里展示最终会写入加密存储的 JSON 对象；留空但已有托管值的敏感字段不会出现在预览中。</p>
                      </div>
                    </header>

                    <pre class="code-block preview-code">{{ generatedConfigPreview }}</pre>
                    <p v-if="preservedSecretKeys.length > 0" class="field-hint accent">
                      本次会沿用的敏感字段：{{ preservedSecretKeys.join('、') }}
                    </p>
                  </section>
                </template>

                <template v-else>
                  <section class="provider-subpanel json-subpanel">
                    <header class="provider-subpanel-header">
                      <div>
                        <h3>高级 JSON</h3>
                        <p>适合少量复杂字段或临时实验。未写入 JSON 的敏感字段会继续沿用当前托管值。</p>
                      </div>
                    </header>

                    <div class="json-editor-frame">
                      <textarea v-model="form.configJson" class="text-input json-editor" rows="16" />
                    </div>
                    <p class="field-hint">当前模板示例：</p>
                    <pre class="code-block preview-code">{{ currentTemplate.sampleJson }}</pre>
                  </section>
                </template>
              </div>

              <div class="action-row drawer-actions">
                <button class="primary-button" :disabled="isSubmitting" @click="submitProfile">
                  {{ isSubmitting ? '保存中...' : editingProfileId ? '更新草稿' : '创建草稿' }}
                </button>
                <button class="ghost-button" type="button" @click="resetForm(form.profileType)">
                  重置表单
                </button>
              </div>
            </div>
          </aside>
        </div>
      </Transition>

      <p v-if="noticeMessage" class="status-message success">{{ noticeMessage }}</p>
      <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
    </div>
  </StudioShell>
</template>

<style scoped>
.provider-page {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 24px;
  min-height: 0;
  overflow: hidden;
}

.provider-hero {
  align-items: center;
  display: grid;
  gap: 20px;
  grid-template-columns: minmax(0, 1fr) auto auto;
  padding: 28px;
}

.provider-overline {
  color: rgba(79, 70, 229, 0.8);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  margin: 0 0 8px;
  text-transform: uppercase;
}

.provider-hero-copy h2,
.provider-drawer-header h2 {
  color: var(--studio-text);
  font-size: 1.58rem;
  font-weight: 520;
  letter-spacing: -0.03em;
  margin: 0;
}

.provider-hero-copy p,
.provider-drawer-header p,
.provider-subpanel-header p,
.provider-card-summary {
  color: var(--studio-text-soft);
  line-height: 1.7;
  margin: 10px 0 0;
}

.provider-hero-copy p,
.provider-drawer-header p,
.provider-subpanel-header p {
  display: none;
}

.provider-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.metric-chip {
  background: rgba(255, 255, 255, 0.54);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 98px;
  padding: 12px 14px;
}

.metric-chip span {
  color: var(--studio-text-faint);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.metric-chip strong {
  color: var(--studio-text);
  font-size: 1.22rem;
  font-weight: 660;
  margin-top: 2px;
}

.provider-hero-actions {
  display: flex;
  justify-content: flex-end;
}

.provider-filter-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px 28px;
}

.provider-filter-row {
  align-items: end;
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr) 220px auto;
}

.provider-search,
.provider-status-filter {
  margin: 0;
}

.provider-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.provider-tab {
  align-items: center;
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 999px;
  color: var(--studio-text-soft);
  cursor: pointer;
  display: inline-flex;
  gap: 12px;
  padding: 10px 16px;
  transition: all 0.2s ease;
}

.provider-tab strong {
  background: rgba(79, 70, 229, 0.1);
  border-radius: 999px;
  color: var(--studio-accent-strong);
  font-size: 0.84rem;
  min-width: 24px;
  padding: 3px 8px;
}

.provider-tab.active {
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.16), rgba(59, 130, 246, 0.14));
  border-color: rgba(79, 70, 229, 0.3);
  color: var(--studio-accent-strong);
}

.provider-grid-shell {
  flex: 1;
  min-height: 240px;
  overflow: auto;
  padding-right: 0.15rem;
}

.provider-grid {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
}

.provider-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 22px;
}

.provider-card-head,
.provider-brand {
  align-items: center;
  display: flex;
  gap: 14px;
  justify-content: space-between;
}

.provider-brand {
  justify-content: flex-start;
}

.provider-brand-mark {
  align-items: center;
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.22), rgba(59, 130, 246, 0.18));
  border: 1px solid rgba(255, 255, 255, 0.82);
  border-radius: 20px;
  color: var(--studio-accent-strong);
  display: flex;
  font-size: 0.95rem;
  font-weight: 800;
  height: 52px;
  justify-content: center;
  width: 52px;
}

.provider-card-title {
  color: var(--studio-text);
  font-size: 1.05rem;
  font-weight: 650;
  margin: 0;
}

.provider-card-subtitle {
  color: var(--studio-text-faint);
  font-size: 0.84rem;
  margin: 6px 0 0;
}

.provider-card-meta {
  color: var(--studio-text-faint);
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 0.83rem;
}

.masked-config-grid {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
}

.masked-config-item {
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.74);
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
}

.masked-config-key {
  color: var(--studio-text-faint);
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.masked-config-value {
  color: var(--studio-text);
  font-size: 0.83rem;
  overflow-wrap: anywhere;
}

.drawer-overlay {
  background: rgba(248, 250, 252, 0.36);
  backdrop-filter: blur(16px);
  inset: 0;
  position: fixed;
  z-index: 80;
}

.provider-drawer {
  height: 100%;
  margin-left: auto;
  max-width: 760px;
  width: min(760px, 100vw);
}

.provider-drawer-shell {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.82), rgba(255, 255, 255, 0.68));
  border-left: 1px solid rgba(255, 255, 255, 0.82);
  box-shadow: -24px 0 64px rgba(79, 70, 229, 0.08);
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
  max-height: 100svh;
  overflow: hidden;
  padding: 28px 28px 36px;
}

.provider-drawer-header {
  align-items: flex-start;
  display: flex;
  gap: 16px;
  justify-content: space-between;
}

.provider-drawer-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 18px;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.2rem;
}

.editor-toolbar {
  align-items: center;
  display: flex;
  gap: 16px;
  justify-content: space-between;
}

.segmented-control {
  background: rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 999px;
  display: inline-flex;
  padding: 4px;
}

.segment-button {
  background: transparent;
  border: 0;
  border-radius: 999px;
  color: var(--studio-text-soft);
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 620;
  padding: 10px 16px;
}

.segment-button.active {
  background: rgba(255, 255, 255, 0.95);
  color: var(--studio-accent-strong);
  box-shadow: 0 6px 16px rgba(79, 70, 229, 0.08);
}

.provider-subpanel {
  background: rgba(255, 255, 255, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
}

.provider-subpanel-header {
  align-items: flex-start;
  display: flex;
  gap: 14px;
  justify-content: space-between;
}

.provider-subpanel-header h3 {
  color: var(--studio-text);
  font-size: 1.02rem;
  font-weight: 650;
  margin: 0;
}

.custom-entry-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.custom-entry-card {
  background: rgba(255, 255, 255, 0.54);
  border: 1px solid rgba(255, 255, 255, 0.76);
  border-radius: 20px;
  padding: 16px;
}

.custom-entry-grid {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.custom-entry-footer {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: space-between;
  margin-top: 12px;
}

.check-row.compact {
  gap: 8px;
  margin-top: 0;
}

.field-hint.accent {
  color: var(--studio-accent-strong);
}

.json-subpanel {
  background: rgba(255, 255, 255, 0.3);
}

.json-editor-frame {
  background:
    radial-gradient(circle at top left, rgba(129, 140, 248, 0.18), transparent 42%),
    radial-gradient(circle at bottom right, rgba(59, 130, 246, 0.16), transparent 42%),
    rgba(12, 18, 32, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.82);
  border-radius: 24px;
  padding: 12px;
}

.json-editor {
  background: transparent;
  border: 0;
  box-shadow: none;
  color: #dbeafe;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  min-height: 340px;
}

.preview-code {
  margin: 0;
}

.drawer-actions {
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  padding-top: 6px;
}

.compact-empty {
  margin: 0;
  min-height: 140px;
}

.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 0.22s ease;
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
}

@media (max-width: 1100px) {
  .provider-hero,
  .provider-filter-row,
  .provider-drawer-header,
  .editor-toolbar,
  .provider-subpanel-header,
  .provider-card-head {
    grid-template-columns: 1fr;
    flex-direction: column;
  }

  .provider-hero {
    grid-template-columns: 1fr;
  }

  .custom-entry-grid {
    grid-template-columns: 1fr;
  }

  .provider-page,
  .provider-grid-shell {
    min-height: auto;
    overflow: visible;
  }
}
</style>
