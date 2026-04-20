export const speechProviderKindValues = ['openai-compatible'] as const
export const speechAudioFormatValues = ['mp3', 'opus', 'wav'] as const
export const speechVoicePackSourceTypeValues = ['builtin', 'provider-reference', 'user-imported'] as const
export const voiceAssetPackageSourceTypeValues = ['imported-package', 'local-package', 'sample-import'] as const

export type SpeechProviderKind = (typeof speechProviderKindValues)[number]
export type SpeechAudioFormat = (typeof speechAudioFormatValues)[number]
export type SpeechVoicePackSourceType = (typeof speechVoicePackSourceTypeValues)[number]
export type VoiceAssetPackageSourceType = (typeof voiceAssetPackageSourceTypeValues)[number]
export type SpeechVoiceDiscoveryMode = 'builtin-fallback' | 'disabled' | 'dynamic'

export interface LifeSpeechSettings {
  autoPlayAssistant: boolean
  enabled: boolean
  format: SpeechAudioFormat
  model: string
  provider: SpeechProviderKind
  rate: number
  voice: string
}

export interface SpeechProviderConfig {
  apiKey: string
  baseUrl: string
  format: SpeechAudioFormat
  model: string
  provider: SpeechProviderKind
  voice: string
}

export interface SpeechSynthesisRequest {
  format: SpeechAudioFormat
  lifeId: string
  messageId: string
  model: string
  provider: SpeechProviderKind
  rate: number
  text: string
  voice: string
}

export interface SpeechSynthesisTrace {
  errorMessage?: string
  fromCache: boolean
  generatedAt: string
  model: string
  provider: SpeechProviderKind
  voice: string
}

export interface SpeechSynthesisResult {
  audioData: ArrayBuffer
  byteLength: number
  contentType: string
  trace: SpeechSynthesisTrace
}

export interface SpeechVoiceOption {
  description: string
  id: string
  language: string
  name: string
  previewText: string
  provider: SpeechProviderKind
}

export interface SpeechProviderCapabilitySummary {
  discoveryMode: SpeechVoiceDiscoveryMode
  provider: SpeechProviderKind
  statusLabel: string
  statusReason: string
  supportsVoiceDiscovery: boolean
}

export interface SpeechVoiceDiscoveryResult {
  capability: SpeechProviderCapabilitySummary
  options: SpeechVoiceOption[]
}

export interface LifeVoicePackSample {
  assetId: string
  fileName: string
  importedAt: string
  mimeType: string
  sampleId: string
  sizeBytes: number
}

export interface LifeVoiceAssetPackage {
  assetIds: string[]
  assetPackageId: string
  createdAt: string
  description: string
  lifeId: string
  name: string
  sourceType: VoiceAssetPackageSourceType
  updatedAt: string
}

export interface LifeVoicePack {
  assetPackageId?: string
  createdAt: string
  description: string
  language: string
  lifeId: string
  model: string
  name: string
  primarySampleId?: string
  previewText: string
  provider: SpeechProviderKind
  rate: number
  sample?: LifeVoicePackSample
  sortOrder: number
  sourceType: SpeechVoicePackSourceType
  updatedAt: string
  voiceId: string
  voicePackId: string
}

export interface ImportedLifeVoicePackAsset {
  assetId: string
  base64Data: string
  fileName: string
  mimeType: string
}

export interface ImportedLifeVoicePackManifest {
  assets: ImportedLifeVoicePackAsset[]
  description: string
  language: string
  model: string
  name: string
  previewText: string
  provider: SpeechProviderKind
  rate: number
  version: '1'
  voiceId: string
}

export interface CreateLifeVoiceAssetPackageInput {
  assetIds: string[]
  assetPackageId?: string
  createdAt?: string
  description?: string
  lifeId: string
  name: string
  sourceType: VoiceAssetPackageSourceType
  updatedAt?: string
}

export interface CreateLifeVoicePackInput {
  assetPackageId?: string
  createdAt?: string
  description?: string
  language?: string
  lifeId: string
  model?: string
  name: string
  primarySampleId?: string
  previewText?: string
  provider?: SpeechProviderKind
  rate?: number
  sample?: Partial<LifeVoicePackSample> & Pick<LifeVoicePackSample, 'fileName' | 'mimeType' | 'sizeBytes'>
  sortOrder?: number
  sourceType: SpeechVoicePackSourceType
  updatedAt?: string
  voiceId: string
  voicePackId?: string
}

function resolveTrimmedString(value: null | string | undefined, fallback: string): string {
  const normalized = value?.trim()
  return normalized?.length ? normalized : fallback
}

function clampSpeechRate(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback
  }

  return Math.max(0.5, Math.min(2, value))
}

function createTimestamp(): string {
  return new Date().toISOString()
}

function readOptionalString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readRequiredString(value: unknown, fieldName: string): string {
  const normalized = readOptionalString(value)

  if (!normalized) {
    throw new TypeError(`Imported voice pack field ${fieldName} is invalid.`)
  }

  return normalized
}

function parseImportedLifeVoicePackAsset(input: unknown): ImportedLifeVoicePackAsset {
  if (!input || typeof input !== 'object') {
    throw new TypeError('Imported voice pack asset is invalid.')
  }

  const record = input as Record<string, unknown>

  return {
    assetId: readOptionalString(record.assetId) || crypto.randomUUID(),
    base64Data: readRequiredString(record.base64Data, 'assets[].base64Data'),
    fileName: readRequiredString(record.fileName, 'assets[].fileName'),
    mimeType: readRequiredString(record.mimeType, 'assets[].mimeType'),
  }
}

export function createDefaultLifeSpeechSettings(): LifeSpeechSettings {
  return {
    autoPlayAssistant: false,
    enabled: false,
    format: 'mp3',
    model: '',
    provider: 'openai-compatible',
    rate: 1,
    voice: 'default',
  }
}

export function parseImportedLifeVoicePackManifest(input: unknown): ImportedLifeVoicePackManifest {
  if (!input || typeof input !== 'object') {
    throw new TypeError('Imported voice pack manifest is invalid.')
  }

  const record = input as Record<string, unknown>
  const rawVersion = readOptionalString(record.version)
  const version = rawVersion || '1'

  if (version !== '1') {
    throw new TypeError('Imported voice pack manifest version is unsupported.')
  }

  const assets = Array.isArray(record.assets)
    ? record.assets.map(parseImportedLifeVoicePackAsset)
    : []

  const provider = readOptionalString(record.provider) || 'openai-compatible'
  if (!speechProviderKindValues.includes(provider as SpeechProviderKind)) {
    throw new TypeError('Imported voice pack field provider is invalid.')
  }

  const rate = typeof record.rate === 'number' ? clampSpeechRate(record.rate, 1) : 1

  return {
    assets,
    description: readOptionalString(record.description) || `${readRequiredString(record.name, 'name')} 的导入语音包`,
    language: readOptionalString(record.language) || 'zh-CN',
    model: readOptionalString(record.model),
    name: readRequiredString(record.name, 'name'),
    previewText: readOptionalString(record.previewText) || '你好，我会用这条导入语音继续陪你说话。',
    provider: provider as SpeechProviderKind,
    rate,
    version: '1',
    voiceId: readRequiredString(record.voiceId, 'voiceId'),
  }
}

export function mergeLifeSpeechSettings(
  base: LifeSpeechSettings | undefined,
  input: Partial<LifeSpeechSettings> | undefined,
): LifeSpeechSettings {
  const nextBase = base ?? createDefaultLifeSpeechSettings()

  return {
    autoPlayAssistant: input?.autoPlayAssistant ?? nextBase.autoPlayAssistant,
    enabled: input?.enabled ?? nextBase.enabled,
    format: input?.format ?? nextBase.format,
    model: resolveTrimmedString(input?.model, nextBase.model),
    provider: input?.provider ?? nextBase.provider,
    rate: clampSpeechRate(input?.rate, nextBase.rate),
    voice: resolveTrimmedString(input?.voice, nextBase.voice),
  }
}

export function resolveSpeechSettingsFromVoicePack(
  base: LifeSpeechSettings | undefined,
  voicePack: LifeVoicePack,
): LifeSpeechSettings {
  return mergeLifeSpeechSettings(base, {
    model: voicePack.model,
    provider: voicePack.provider,
    rate: voicePack.rate,
    voice: voicePack.voiceId,
  })
}

export function createLifeVoiceAssetPackage(input: CreateLifeVoiceAssetPackageInput): LifeVoiceAssetPackage {
  const createdAt = input.createdAt?.trim() || createTimestamp()
  const updatedAt = input.updatedAt?.trim() || createdAt

  return {
    assetIds: [...new Set(input.assetIds.map(assetId => assetId.trim()).filter(Boolean))],
    assetPackageId: resolveTrimmedString(input.assetPackageId, crypto.randomUUID()),
    createdAt,
    description: resolveTrimmedString(input.description, `${input.name.trim()} 的本地语音资产包`),
    lifeId: input.lifeId.trim(),
    name: resolveTrimmedString(input.name, '未命名资产包'),
    sourceType: input.sourceType,
    updatedAt,
  }
}

export function createLifeVoicePack(input: CreateLifeVoicePackInput): LifeVoicePack {
  const createdAt = input.createdAt?.trim() || createTimestamp()
  const updatedAt = input.updatedAt?.trim() || createdAt
  const sample = input.sample
    ? {
      assetId: resolveTrimmedString(input.sample.assetId, crypto.randomUUID()),
      fileName: resolveTrimmedString(input.sample.fileName, 'sample-audio'),
      importedAt: resolveTrimmedString(input.sample.importedAt, createdAt),
      mimeType: resolveTrimmedString(input.sample.mimeType, 'audio/mpeg'),
      sampleId: resolveTrimmedString(input.sample.sampleId, crypto.randomUUID()),
      sizeBytes: Math.max(0, Number(input.sample.sizeBytes) || 0),
    } satisfies LifeVoicePackSample
    : undefined

  return {
    assetPackageId: resolveTrimmedString(input.assetPackageId, ''),
    createdAt,
    description: resolveTrimmedString(input.description, `${input.name.trim()} 的声音配置`),
    language: resolveTrimmedString(input.language, 'zh-CN'),
    lifeId: input.lifeId.trim(),
    model: resolveTrimmedString(input.model, ''),
    name: resolveTrimmedString(input.name, '未命名语音包'),
    primarySampleId: resolveTrimmedString(input.primarySampleId, sample?.sampleId ?? ''),
    previewText: resolveTrimmedString(input.previewText, '你好，我会用这条声音继续陪你说话。'),
    provider: input.provider ?? 'openai-compatible',
    rate: clampSpeechRate(input.rate, 1),
    sample,
    sortOrder: Number.isFinite(input.sortOrder) ? Math.max(0, Math.trunc(input.sortOrder!)) : 0,
    sourceType: input.sourceType,
    updatedAt,
    voiceId: resolveTrimmedString(input.voiceId, 'alloy'),
    voicePackId: resolveTrimmedString(input.voicePackId, crypto.randomUUID()),
  }
}

export function listDefaultSpeechVoiceOptions(): SpeechVoiceOption[] {
  return [
    {
      description: '沉稳、中性的基础声音，适合作为通用默认值。',
      id: 'alloy',
      language: 'zh-CN',
      name: 'Alloy',
      previewText: '你好，我会稳定地陪你继续这段对话。',
      provider: 'openai-compatible',
    },
    {
      description: '偏温柔、叙述感更强，适合陪伴和修复场景。',
      id: 'fable',
      language: 'zh-CN',
      name: 'Fable',
      previewText: '我会用更柔和的语气接住你现在的状态。',
      provider: 'openai-compatible',
    },
    {
      description: '更明亮轻快，适合高活力和日常续聊。',
      id: 'nova',
      language: 'zh-CN',
      name: 'Nova',
      previewText: '我会带着一点轻快感，和你把这轮聊天接下去。',
      provider: 'openai-compatible',
    },
    {
      description: '更克制冷静，适合理性解释和边界清晰的表达。',
      id: 'sage',
      language: 'zh-CN',
      name: 'Sage',
      previewText: '我会保持克制和清晰，把重点讲明白。',
      provider: 'openai-compatible',
    },
    {
      description: '更厚重低沉，适合稳固、慢节奏的回应。',
      id: 'onyx',
      language: 'zh-CN',
      name: 'Onyx',
      previewText: '我会用更慢、更稳的方式继续回应你。',
      provider: 'openai-compatible',
    },
    {
      description: '更明亮柔和，适合日常轻量陪伴。',
      id: 'shimmer',
      language: 'zh-CN',
      name: 'Shimmer',
      previewText: '我会用更轻一点的方式和你继续说话。',
      provider: 'openai-compatible',
    },
  ]
}

export function createDefaultVoicePacksForLife(lifeId: string): LifeVoicePack[] {
  const voiceDefinitions = [
    {
      description: '温和陪伴的默认声音，适合长会话和修复场景。',
      name: '温和陪伴',
      rate: 0.98,
      sortOrder: 0,
      voiceId: 'fable',
    },
    {
      description: '克制理性的默认声音，适合解释和边界更清晰的表达。',
      name: '冷静理性',
      rate: 1,
      sortOrder: 1,
      voiceId: 'sage',
    },
    {
      description: '轻快活跃的默认声音，适合日常续聊和主动开场。',
      name: '轻快活跃',
      rate: 1.06,
      sortOrder: 2,
      voiceId: 'nova',
    },
    {
      description: '沉稳陪伴的默认声音，适合慢节奏、低压的陪伴。',
      name: '沉稳陪伴',
      rate: 0.94,
      sortOrder: 3,
      voiceId: 'onyx',
    },
  ]

  return voiceDefinitions.map(definition => createLifeVoicePack({
    description: definition.description,
    lifeId,
    name: definition.name,
    previewText: `你好，我是“${definition.name}”这条声音。`,
    rate: definition.rate,
    sortOrder: definition.sortOrder,
    sourceType: 'builtin',
    voiceId: definition.voiceId,
  }))
}

export function buildSpeechCacheKey(input: {
  format: SpeechAudioFormat
  messageId: string
  model: string
  provider: SpeechProviderKind
  rate: number
  textHash: string
  voice: string
}): string {
  const format = input.format.trim()
  const messageId = input.messageId.trim()
  const model = resolveTrimmedString(input.model, 'default-model')
  const provider = input.provider.trim()
  const rate = clampSpeechRate(input.rate, 1).toFixed(3)
  const textHash = input.textHash.trim()
  const voice = input.voice.trim()
  return `speech:${messageId}:${provider}:${model}:${voice}:${format}:${rate}:${textHash}`
}

function encodeArrayBufferToBase64(audioData: ArrayBuffer): string {
  const bytes = new Uint8Array(audioData)

  if (typeof btoa === 'function') {
    let binary = ''
    for (const byte of bytes) {
      binary += String.fromCharCode(byte)
    }
    return btoa(binary)
  }

  throw new TypeError('Current runtime does not support voice asset export.')
}

export function buildImportedLifeVoicePackManifest(input: {
  samples?: Array<LifeVoicePackSample & { audioData: ArrayBuffer }>
  voicePack: LifeVoicePack
}): ImportedLifeVoicePackManifest {
  return {
    assets: (input.samples ?? []).map(sample => ({
      assetId: sample.assetId,
      base64Data: encodeArrayBufferToBase64(sample.audioData),
      fileName: sample.fileName,
      mimeType: sample.mimeType,
    })),
    description: input.voicePack.description,
    language: input.voicePack.language,
    model: input.voicePack.model,
    name: input.voicePack.name,
    previewText: input.voicePack.previewText,
    provider: input.voicePack.provider,
    rate: input.voicePack.rate,
    version: '1',
    voiceId: input.voicePack.voiceId,
  }
}
