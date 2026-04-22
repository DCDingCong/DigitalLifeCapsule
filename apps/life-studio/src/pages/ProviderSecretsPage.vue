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
    description: '适合模型调用通道，通常包含 API Key、Base URL 和组织信息。',
    label: '模型服务',
    value: 'model-provider',
  },
  {
    description: '适合语音生成或语音识别通道，通常包含 API Key 和音频端点。',
    label: '语音服务',
    value: 'voice-provider',
  },
  {
    description: '适合内部网关或代理层，通常包含网关密钥和网关地址。',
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
        description: '网关根地址，通常由平台统一分配。',
        key: 'gatewayUrl',
        label: '网关地址',
        placeholder: 'https://gateway.example.internal',
        required: true,
      },
      {
        description: '可选的租户、环境或空间标识。',
        key: 'tenantId',
        label: '租户 / 环境标识',
        placeholder: '例如 prod-cn',
      },
    ],
    helper: '网关档案更适合维护内部代理层或统一出口，不建议把生命直接绑到散落的外部 URL。',
    sampleJson: '{\n  "gatewayKey": "gw-...\",\n  "gatewayUrl": "https://gateway.example.internal"\n}',
  },
  'model-provider': {
    fields: [
      {
        description: '模型服务的 API Key。编辑已有档案时，留空表示继续沿用当前已托管值。',
        key: 'apiKey',
        label: 'API Key',
        placeholder: 'sk-...',
        required: true,
        secret: true,
      },
      {
        defaultValue: 'https://api.openai.com/v1',
        description: '模型服务的根地址。OpenAI Compatible 通道通常填写到 `/v1`。',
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
    helper: '推荐优先用结构化表单维护常见字段，再用附加字段补充少量厂商特有配置。',
    sampleJson: '{\n  "apiKey": "sk-...\",\n  "baseUrl": "https://api.openai.com/v1"\n}',
  },
  'voice-provider': {
    fields: [
      {
        description: '语音服务的 API Key。编辑已有档案时，留空表示继续沿用当前已托管值。',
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
    sampleJson: '{\n  "apiKey": "sk-...\",\n  "endpoint": "https://api.openai.com/v1/audio"\n}',
  },
}

function createEntryId() {
  return `provider-config-${Math.random().toString(36).slice(2, 10)}`
}

function normalizeText(value: string | null | undefined) {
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
        description: '用于补充少量厂商特有字段。若这是敏感字段，系统会按密钥方式保留和展示。',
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

function fillForm(profile: (typeof profiles.value)[number]) {
  editingProfileId.value = profile.profileId
  editingMaskedConfig.value = structuredClone(profile.maskedConfig)
  errorMessage.value = ''
  noticeMessage.value = `已载入 ${profile.label}。敏感字段默认不会回填，留空即可继续沿用当前已托管值。`
  form.label = profile.label
  form.summary = profile.summary
  form.editorMode = 'guided'
  form.profileType = profile.profileType
  configEntries.value = buildEntriesFromConfig(profile.profileType, profile.maskedConfig, profile.maskedConfig, {
    hideSecretValues: true,
  })
  syncJsonFromGuided()
}

function addCustomEntry() {
  configEntries.value.push({
    description: '用于补充少量厂商特有字段。若这是敏感字段，系统会按密钥方式保留和展示。',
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
      reason: editingProfileId.value ? '更新 Provider 与密钥档案草稿' : '创建 Provider 与密钥档案草稿',
    })
    await loadProfiles()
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
    await studioClient.publishProviderSecretProfile(profileId, '发布 Provider 与密钥档案', createStudioContext('platform-config-center'))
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
    await studioClient.archiveProviderSecretProfile(profileId, '归档 Provider 与密钥档案', createStudioContext('platform-config-center'))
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
  draft: profiles.value.filter(profile => profile.status === 'draft').length,
  published: profiles.value.filter(profile => profile.status === 'published').length,
  total: profiles.value.length,
}))

onMounted(() => {
  resetForm()
  void loadProfiles()
})
</script>

<template>
  <StudioShell
    description="统一托管模型、语音、网关等敏感凭据。默认走结构化表单，高级 JSON 作为兜底；编辑旧档案时也可以保留已托管密钥，不必整份重录。"
    title="Provider 与密钥档案"
  >
    <div class="dashboard-columns">
      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>{{ pageTitle }}</h2>
            <p>{{ currentTemplate.helper }}</p>
          </div>
          <div class="metric-strip">
            <div class="metric-chip">
              <strong>{{ metrics.total }}</strong>
              <span>总档案</span>
            </div>
            <div class="metric-chip">
              <strong>{{ metrics.draft }}</strong>
              <span>草稿</span>
            </div>
            <div class="metric-chip">
              <strong>{{ metrics.published }}</strong>
              <span>已发布</span>
            </div>
          </div>
        </header>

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
          <section class="subpanel">
            <header class="subpanel-header">
              <div>
                <h3>推荐字段</h3>
                <p>优先用结构化表单维护常见字段；留空且已有托管值的敏感字段会继续沿用，不会被覆写。</p>
              </div>
            </header>

            <div class="field-grid">
              <label v-for="entry in presetEntries" :key="entry.id" class="field-group">
                <span>{{ entry.label }}</span>
                <input
                  v-model="entry.value"
                  :placeholder="isSecretEntry(entry) && entry.existingMaskedValue ? '留空表示沿用当前已托管值' : entry.placeholder"
                  :type="isSecretEntry(entry) ? 'password' : 'text'"
                  class="text-input"
                >
                <p class="field-hint">{{ entry.description }}</p>
                <p v-if="entry.existingMaskedValue" class="field-hint accent">
                  当前已托管：{{ entry.existingMaskedValue }}
                </p>
              </label>
            </div>
          </section>

          <section class="subpanel">
            <header class="subpanel-header">
              <div>
                <h3>附加字段</h3>
                <p>用于补充少量厂商特有配置；如果字段名里包含 key / secret / token / password，会自动按敏感字段处理。</p>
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
                      :placeholder="isSecretEntry(entry) && entry.existingMaskedValue ? '留空表示沿用当前已托管值' : entry.placeholder"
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
                  <span v-if="entry.existingMaskedValue" class="muted-text">当前已托管：{{ entry.existingMaskedValue }}</span>
                  <button class="ghost-button" type="button" @click="removeCustomEntry(entry.id)">
                    删除
                  </button>
                </div>
              </article>
            </div>
            <div v-else class="empty-state compact-empty">
              当前没有附加字段，常见配置已可直接在上方表单维护。
            </div>
          </section>

          <section class="subpanel">
            <header class="subpanel-header">
              <div>
                <h3>生成后的 JSON 预览</h3>
                <p>用于确认最终会写入加密存储的配置对象。敏感字段如果留空且已有托管值，将不会出现在这里，而会在保存时继续沿用旧值。</p>
              </div>
            </header>

            <pre class="code-block">{{ generatedConfigPreview }}</pre>
            <p v-if="preservedSecretKeys.length > 0" class="field-hint accent">
              本次会沿用的敏感字段：{{ preservedSecretKeys.join('、') }}
            </p>
          </section>
        </template>

        <template v-else>
          <section class="subpanel">
            <header class="subpanel-header">
              <div>
                <h3>高级 JSON</h3>
                <p>适合少量复杂字段或临时实验。编辑已有档案时，未写入 JSON 的敏感字段会继续沿用当前已托管值。</p>
              </div>
            </header>

            <textarea v-model="form.configJson" class="text-input json-editor" rows="14" />
            <p class="field-hint">
              当前模板示例：
            </p>
            <pre class="code-block">{{ currentTemplate.sampleJson }}</pre>
          </section>
        </template>

        <div class="action-row">
          <button class="primary-button" :disabled="isSubmitting" @click="submitProfile">
            {{ isSubmitting ? '保存中…' : editingProfileId ? '更新草稿' : '创建草稿' }}
          </button>
          <button class="ghost-button" type="button" @click="resetForm(form.profileType)">
            重置表单
          </button>
        </div>
      </section>

      <section class="panel-card">
        <header class="section-heading">
          <div>
            <h2>已有档案</h2>
            <p>支持按类型和状态筛选，生命只引用已发布档案；地址类字段会直接显示，敏感字段仍按脱敏摘要展示。</p>
          </div>
        </header>

        <div class="field-grid filter-grid">
          <label class="field-group field-span">
            <span>搜索</span>
            <input v-model="searchText" class="text-input" placeholder="按名称、摘要、ID 或类型搜索">
          </label>
          <label class="field-group">
            <span>类型筛选</span>
            <select v-model="typeFilter" class="text-input">
              <option value="all">全部类型</option>
              <option v-for="option in PROFILE_TYPE_OPTIONS" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </label>
          <label class="field-group">
            <span>状态筛选</span>
            <select v-model="statusFilter" class="text-input">
              <option value="all">全部状态</option>
              <option value="draft">草稿</option>
              <option value="published">已发布</option>
              <option value="archived">已归档</option>
            </select>
          </label>
        </div>

        <div v-if="isLoading" class="empty-state">正在加载档案…</div>
        <div v-else-if="visibleProfiles.length === 0" class="empty-state">
          当前筛选条件下没有命中的 Provider 档案。
        </div>
        <ul v-else class="compact-list">
          <li v-for="profile in visibleProfiles" :key="profile.profileId" class="list-card list-card-stacked provider-card">
            <div class="provider-card-header">
              <div>
                <p class="item-title">{{ profile.label }}</p>
                <p class="item-meta">{{ getStudioProviderTypeLabel(profile.profileType) }} / {{ profile.summary }}</p>
              </div>
              <span :class="['status-badge', profile.status]">{{ getStudioStatusLabel(profile.status) }}</span>
            </div>

            <div class="provider-card-meta">
              <span>ID：{{ profile.profileId }}</span>
              <span>更新于：{{ formatTime(profile.updatedAt) }}</span>
              <span>发布时间：{{ formatTime(profile.publishedAt) }}</span>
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
              <button class="ghost-button" type="button" @click="fillForm(profile)">编辑</button>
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
          </li>
        </ul>
      </section>
    </div>

    <p v-if="noticeMessage" class="status-message success">{{ noticeMessage }}</p>
    <p v-if="errorMessage" class="status-message danger">{{ errorMessage }}</p>
  </StudioShell>
</template>

<style scoped>
.metric-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.metric-chip {
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 1rem;
  display: flex;
  flex-direction: column;
  min-width: 92px;
  padding: 0.7rem 0.85rem;
}

.metric-chip strong {
  color: var(--ios-text-main);
  font-size: 1.1rem;
  font-weight: 700;
}

.metric-chip span {
  color: var(--ios-text-secondary);
  font-size: 0.82rem;
  margin-top: 0.2rem;
}

.editor-toolbar {
  align-items: center;
  display: flex;
  gap: 1rem;
  justify-content: space-between;
  margin-bottom: 1rem;
}

.segmented-control {
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 999px;
  display: inline-flex;
  padding: 0.25rem;
}

.segment-button {
  background: transparent;
  border: 0;
  border-radius: 999px;
  color: var(--ios-text-secondary);
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 600;
  padding: 0.55rem 0.95rem;
  transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.segment-button.active {
  background: rgba(255, 255, 255, 0.9);
  color: var(--ios-blue);
  transform: translateY(-1px);
}

.subpanel {
  background: rgba(255, 255, 255, 0.42);
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 1.15rem;
  margin-bottom: 1rem;
  padding: 1rem 1.05rem;
}

.subpanel-header {
  align-items: flex-start;
  display: flex;
  gap: 1rem;
  justify-content: space-between;
  margin-bottom: 1rem;
}

.subpanel-header h3 {
  font-size: 1rem;
  font-weight: 650;
  margin: 0;
}

.subpanel-header p {
  color: var(--ios-text-secondary);
  line-height: 1.55;
  margin: 0.35rem 0 0;
}

.custom-entry-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.custom-entry-card {
  background: rgba(255, 255, 255, 0.52);
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 1rem;
  padding: 0.9rem;
}

.custom-entry-grid {
  display: grid;
  gap: 0.85rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.custom-entry-footer {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: space-between;
  margin-top: 0.75rem;
}

.check-row.compact {
  gap: 0.45rem;
  margin-top: 0;
}

.field-hint.accent {
  color: rgba(0, 86, 179, 1);
}

.json-editor {
  min-height: 320px;
}

.filter-grid {
  margin-bottom: 1rem;
}

.provider-card {
  gap: 0.95rem;
}

.provider-card-header {
  align-items: flex-start;
  display: flex;
  gap: 1rem;
  justify-content: space-between;
}

.provider-card-meta {
  color: var(--ios-text-secondary);
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 1rem;
  font-size: 0.84rem;
}

.masked-config-grid {
  display: grid;
  gap: 0.7rem;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
}

.masked-config-item {
  background: rgba(255, 255, 255, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 0.95rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.75rem 0.85rem;
}

.masked-config-key {
  color: var(--ios-text-secondary);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.masked-config-value {
  color: var(--ios-text-main);
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}

.compact-empty {
  padding: 1rem;
}

.status-message.success {
  background: rgba(52, 199, 89, 0.12);
  border: 1px solid rgba(52, 199, 89, 0.16);
  border-radius: 18px;
  color: #248a3d;
  padding: 14px 16px;
}

@media (max-width: 960px) {
  .editor-toolbar,
  .subpanel-header,
  .provider-card-header {
    align-items: stretch;
    flex-direction: column;
  }

  .custom-entry-grid {
    grid-template-columns: 1fr;
  }
}
</style>
