import type {
  SpeechAudioFormat,
  SpeechProviderCapabilitySummary,
  SpeechProviderConfig,
  SpeechVoiceDiscoveryResult,
  SpeechVoiceOption,
} from '../../../../../packages/life-speech/src/index'

import {
  listDefaultSpeechVoiceOptions,
} from '../../../../../packages/life-speech/src/index'

type SpeechVoiceDiscoveryItem = Partial<SpeechVoiceOption> & {
  id?: string
  voiceId?: string
  voice_id?: string
}

type SpeechVoiceCapabilityReason
  = 'dynamic-ready'
    | 'fetcher-unavailable'
    | 'missing-config'
    | 'remote-discovery-failed'

interface DiscoverM1SpeechVoicesInput {
  extraVoiceIds?: string[]
  fetcher?: typeof fetch
}

interface SpeechVoiceDiscoveryProfile {
  endpointCandidates: string[]
}

const speechVoiceDiscoveryDefaultPaths = ['/audio/voices', '/voices'] as const

function readNullableEnvString(envName: string): null | string {
  const value = import.meta.env[envName]
  if (typeof value !== 'string') {
    return null
  }

  const normalized = value.trim()
  return normalized.length ? normalized : null
}

function resolveSpeechFormat(value: null | string | undefined): SpeechAudioFormat {
  if (value === 'wav' || value === 'opus' || value === 'mp3') {
    return value
  }

  return 'mp3'
}

export function readOptionalM1SpeechConfig(): null | SpeechProviderConfig {
  const model = readNullableEnvString('VITE_M1_SPEECH_MODEL_NAME')

  if (!model) {
    return null
  }

  const apiKey = readNullableEnvString('VITE_M1_SPEECH_API_KEY')
    ?? readNullableEnvString('VITE_M1_MODEL_API_KEY')
  const baseUrl = readNullableEnvString('VITE_M1_SPEECH_BASE_URL')
    ?? readNullableEnvString('VITE_M1_MODEL_BASE_URL')

  if (!apiKey || !baseUrl) {
    return null
  }

  return {
    apiKey,
    baseUrl,
    format: resolveSpeechFormat(readNullableEnvString('VITE_M1_SPEECH_FORMAT')),
    model,
    provider: 'openai-compatible',
    voice: readNullableEnvString('VITE_M1_SPEECH_VOICE') ?? 'alloy',
  }
}

function createSpeechCapabilitySummary(input: {
  provider: SpeechProviderConfig['provider']
  reason: SpeechVoiceCapabilityReason
}): SpeechProviderCapabilitySummary {
  switch (input.reason) {
    case 'dynamic-ready':
      return {
        discoveryMode: 'dynamic',
        provider: input.provider,
        statusLabel: '动态发现可用',
        statusReason: '动态发现成功，当前已使用 provider 返回的声音列表。',
        supportsVoiceDiscovery: true,
      }
    case 'fetcher-unavailable':
      return {
        discoveryMode: 'builtin-fallback',
        provider: input.provider,
        statusLabel: '已回退到默认声音列表',
        statusReason: '当前运行环境未提供动态发现能力，已回退到默认声音列表。',
        supportsVoiceDiscovery: true,
      }
    case 'remote-discovery-failed':
      return {
        discoveryMode: 'builtin-fallback',
        provider: input.provider,
        statusLabel: '已回退到默认声音列表',
        statusReason: '动态发现失败，当前已回退到默认声音列表。',
        supportsVoiceDiscovery: true,
      }
    case 'missing-config':
    default:
      return {
        discoveryMode: 'builtin-fallback',
        provider: input.provider,
        statusLabel: '当前未配置独立语音模型',
        statusReason: '当前未配置独立语音模型，正在使用默认声音列表。',
        supportsVoiceDiscovery: false,
      }
  }
}

function createCustomSpeechVoiceOption(voiceId: string): SpeechVoiceOption {
  return {
    description: '当前生命引用或导入的自定义声音。',
    id: voiceId,
    language: 'zh-CN',
    name: voiceId,
    previewText: '你好，我会继续用这个声音和你说话。',
    provider: 'openai-compatible',
  }
}

function normalizeSpeechVoiceOption(input: SpeechVoiceDiscoveryItem): null | SpeechVoiceOption {
  const rawId = input.id ?? input.voiceId ?? input.voice_id
  const id = typeof rawId === 'string' ? rawId.trim() : ''

  if (!id) {
    return null
  }

  return {
    description: typeof input.description === 'string' && input.description.trim().length
      ? input.description.trim()
      : '动态发现到的 provider 声音。',
    id,
    language: typeof input.language === 'string' && input.language.trim().length
      ? input.language.trim()
      : 'zh-CN',
    name: typeof input.name === 'string' && input.name.trim().length
      ? input.name.trim()
      : id,
    previewText: typeof input.previewText === 'string' && input.previewText.trim().length
      ? input.previewText.trim()
      : '这是动态发现到的声音。',
    provider: 'openai-compatible',
  }
}

function parseSpeechVoiceDiscoveryPayload(input: unknown): SpeechVoiceOption[] {
  const candidates = Array.isArray(input)
    ? input
    : input && typeof input === 'object'
      ? (
          (Array.isArray((input as { voices?: unknown }).voices) && (input as { voices: unknown[] }).voices)
          || (Array.isArray((input as { data?: unknown }).data) && (input as { data: unknown[] }).data)
          || (Array.isArray((input as { items?: unknown }).items) && (input as { items: unknown[] }).items)
          || []
        )
      : []

  return candidates
    .map(candidate => normalizeSpeechVoiceOption(candidate as SpeechVoiceDiscoveryItem))
    .filter((option): option is SpeechVoiceOption => !!option)
}

function mergeSpeechVoiceOptions(...groups: SpeechVoiceOption[][]): SpeechVoiceOption[] {
  const recordMap = new Map<string, SpeechVoiceOption>()

  for (const group of groups) {
    for (const option of group) {
      recordMap.set(option.id, option)
    }
  }

  return [...recordMap.values()]
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
}

function buildDiscoveryProfile(baseUrl: string): SpeechVoiceDiscoveryProfile {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl)
  const overridePath = readNullableEnvString('VITE_M1_SPEECH_VOICE_DISCOVERY_PATH')
  const pathCandidates = overridePath
    ? [overridePath]
    : [...speechVoiceDiscoveryDefaultPaths]

  const endpointCandidates = pathCandidates.map((candidate) => {
    if (/^https?:\/\//.test(candidate)) {
      return candidate
    }

    const normalizedPath = candidate.startsWith('/') ? candidate : `/${candidate}`
    return `${normalizedBaseUrl}${normalizedPath}`
  })

  return {
    endpointCandidates,
  }
}

function buildFallbackVoiceOptions(
  extraVoiceIds: string[],
  config: null | SpeechProviderConfig,
): SpeechVoiceOption[] {
  const builtinOptions = listDefaultSpeechVoiceOptions()
  const extraOptions = [...new Set([
    ...extraVoiceIds,
    config?.voice ?? '',
  ].map(voiceId => voiceId.trim()).filter(Boolean))]
    .map(createCustomSpeechVoiceOption)

  return mergeSpeechVoiceOptions(builtinOptions, extraOptions)
}

async function discoverOpenAiCompatibleSpeechVoices(
  input: DiscoverM1SpeechVoicesInput,
  config: SpeechProviderConfig,
): Promise<SpeechVoiceDiscoveryResult> {
  const fallbackOptions = buildFallbackVoiceOptions(input.extraVoiceIds ?? [], config)

  if (!input.fetcher) {
    return {
      capability: createSpeechCapabilitySummary({
        provider: config.provider,
        reason: 'fetcher-unavailable',
      }),
      options: fallbackOptions,
    }
  }

  const profile = buildDiscoveryProfile(config.baseUrl)

  for (const endpoint of profile.endpointCandidates) {
    try {
      const response = await input.fetcher(endpoint, {
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
        },
        method: 'GET',
      })

      if (!response.ok) {
        continue
      }

      const payload = await response.json()
      const discoveredOptions = parseSpeechVoiceDiscoveryPayload(payload)

      if (discoveredOptions.length > 0) {
        return {
          capability: createSpeechCapabilitySummary({
            provider: config.provider,
            reason: 'dynamic-ready',
          }),
          options: mergeSpeechVoiceOptions(listDefaultSpeechVoiceOptions(), discoveredOptions, fallbackOptions),
        }
      }
    }
    catch {
      continue
    }
  }

  return {
    capability: createSpeechCapabilitySummary({
      provider: config.provider,
      reason: 'remote-discovery-failed',
    }),
    options: fallbackOptions,
  }
}

export async function discoverM1SpeechVoices(
  input: DiscoverM1SpeechVoicesInput = {},
): Promise<SpeechVoiceDiscoveryResult> {
  const config = readOptionalM1SpeechConfig()

  if (!config) {
    return {
      capability: createSpeechCapabilitySummary({
        provider: 'openai-compatible',
        reason: 'missing-config',
      }),
      options: buildFallbackVoiceOptions(input.extraVoiceIds ?? [], null),
    }
  }

  return discoverOpenAiCompatibleSpeechVoices(input, config)
}

export async function discoverM1SpeechVoiceOptions(
  input: DiscoverM1SpeechVoicesInput = {},
): Promise<SpeechVoiceOption[]> {
  const result = await discoverM1SpeechVoices(input)
  return result.options
}
