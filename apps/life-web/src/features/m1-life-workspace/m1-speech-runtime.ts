import type {
  LifeSpeechSettings,
  SpeechAudioFormat,
  SpeechProviderConfig,
  SpeechProviderKind,
  SpeechSynthesisTrace,
} from '@digital-life-capsule/life-speech'

import {
  buildSpeechCacheKey,
  mergeLifeSpeechSettings,
} from '@digital-life-capsule/life-speech'

import { readOptionalM1SpeechConfig } from './m1-speech-config'

export type M1SpeechPlaybackStatus = 'failed' | 'idle' | 'playing' | 'synthesizing'
export type M1SpeechLocalPlaybackResult = 'completed' | 'interrupted'

export interface M1SpeechCacheRecord {
  audioData: ArrayBuffer
  cacheKey: string
  contentType: string
  createdAt: string
  format: SpeechAudioFormat
  lifeId: string
  messageId: string
  model: string
  provider: SpeechProviderKind
  rate: number
  textHash: string
  voice: string
}

export interface M1SpeechCacheRepo {
  getByKey: (cacheKey: string) => Promise<M1SpeechCacheRecord | null>
  upsert: (record: M1SpeechCacheRecord) => Promise<void>
}

interface M1SpeechRuntimeAudio {
  currentTime: number
  onended: null | (() => void)
  onerror: null | (() => void)
  pause: () => void
  play: () => Promise<void>
  src: string
}

interface M1SpeechRuntimeDeps {
  audioFactory?: () => M1SpeechRuntimeAudio
  cacheRepo: M1SpeechCacheRepo
  fetcher?: typeof fetch
  now?: () => string
  providerConfigLoader?: () => null | SpeechProviderConfig
  urlFactory?: {
    createObjectURL: (blob: Blob) => string
    revokeObjectURL: (url: string) => void
  }
}

interface M1SpeechPlaybackInput {
  lifeId: string
  messageId: string
  settings: Partial<LifeSpeechSettings> | undefined
  targetId: string
  text: string
}

interface M1SpeechPlaybackStateChange {
  errorMessage?: string
  status: M1SpeechPlaybackStatus
  targetId: null | string
}

interface M1LocalAudioPlaybackInput {
  audioData: ArrayBuffer
  contentType: string
  targetId: string
}

function createTextHash(text: string): string {
  let hash = 2166136261

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }

  return Math.abs(hash >>> 0).toString(16)
}

function resolveContentType(format: SpeechAudioFormat): string {
  if (format === 'wav') {
    return 'audio/wav'
  }

  if (format === 'opus') {
    return 'audio/ogg; codecs=opus'
  }

  return 'audio/mpeg'
}

function resolveSpeechRequest(
  input: M1SpeechPlaybackInput,
  providerConfig: SpeechProviderConfig,
) {
  const settings = mergeLifeSpeechSettings(undefined, input.settings)
  const format = settings.format || providerConfig.format
  const model = settings.model.trim() || providerConfig.model
  const voice = settings.voice.trim() || providerConfig.voice
  const text = input.text.trim()

  if (!text) {
    throw new TypeError('当前消息没有可播放的语音内容。')
  }

  return {
    contentType: resolveContentType(format),
    format,
    messageId: input.messageId.trim(),
    model,
    provider: providerConfig.provider,
    rate: settings.rate,
    targetId: input.targetId,
    text,
    textHash: createTextHash(text),
    voice,
  }
}

/**
 * 创建 M1 阶段的浏览器侧语音播放 runtime。
 *
 * 使用场景：
 * - 只为工作台提供最小的消息级手动播报能力
 * - 在 app 层统一处理缓存、请求和播放状态
 *
 * 约束：
 * - 当前只支持 openai-compatible `/audio/speech` provider
 * - 只处理单条 assistant 回复的手动播放，不提前实现自动播报
 *
 * 返回：
 * - 包含配置判断、播放与停止能力的 runtime 接口
 */
export function createM1SpeechRuntime(deps: M1SpeechRuntimeDeps) {
  const audioFactory = deps.audioFactory ?? (() => new Audio() as unknown as M1SpeechRuntimeAudio)
  const fetcher = deps.fetcher ?? fetch
  const now = deps.now ?? (() => new Date().toISOString())
  const providerConfigLoader = deps.providerConfigLoader ?? readOptionalM1SpeechConfig
  const urlFactory = deps.urlFactory ?? URL

  let activeAudio: M1SpeechRuntimeAudio | null = null
  let activeUrl: null | string = null
  let activeLocalPlaybackResolver: null | ((result: M1SpeechLocalPlaybackResult) => void) = null

  function cleanupPlayback(result: M1SpeechLocalPlaybackResult = 'interrupted') {
    if (activeAudio) {
      activeAudio.pause()
      activeAudio.currentTime = 0
      activeAudio.onended = null
      activeAudio.onerror = null
      activeAudio = null
    }

    if (activeUrl) {
      urlFactory.revokeObjectURL(activeUrl)
      activeUrl = null
    }

    if (activeLocalPlaybackResolver) {
      const resolve = activeLocalPlaybackResolver
      activeLocalPlaybackResolver = null
      resolve(result)
    }
  }

  function isConfigured(): boolean {
    return !!providerConfigLoader()
  }

  function stop() {
    cleanupPlayback()
  }

  async function playLocalAudio(
    input: M1LocalAudioPlaybackInput,
    onStateChange?: (state: M1SpeechPlaybackStateChange) => void,
  ): Promise<M1SpeechLocalPlaybackResult> {
    cleanupPlayback()

    const blob = new Blob([input.audioData], { type: input.contentType })
    const nextUrl = urlFactory.createObjectURL(blob)
    const nextAudio = audioFactory()

    activeAudio = nextAudio
    activeUrl = nextUrl
    nextAudio.src = nextUrl

    const completed = new Promise<M1SpeechLocalPlaybackResult>((resolve, reject) => {
      activeLocalPlaybackResolver = resolve
      nextAudio.onended = () => {
        cleanupPlayback('completed')
        onStateChange?.({
          status: 'idle',
          targetId: null,
        })
      }
      nextAudio.onerror = () => {
        activeLocalPlaybackResolver = null
        const errorMessage = '语音播放失败，请稍后重试。'
        cleanupPlayback('interrupted')
        onStateChange?.({
          errorMessage,
          status: 'failed',
          targetId: input.targetId,
        })
        reject(new Error(errorMessage))
      }
    })

    try {
      await nextAudio.play()
      onStateChange?.({
        status: 'playing',
        targetId: input.targetId,
      })
      return completed
    }
    catch (error) {
      cleanupPlayback('interrupted')
      const errorMessage = error instanceof Error ? error.message : '语音播放失败，请稍后重试。'
      onStateChange?.({
        errorMessage,
        status: 'failed',
        targetId: input.targetId,
      })
      throw error
    }
  }

  async function play(
    input: M1SpeechPlaybackInput,
    onStateChange?: (state: M1SpeechPlaybackStateChange) => void,
  ): Promise<SpeechSynthesisTrace> {
    const providerConfig = providerConfigLoader()

    if (!providerConfig) {
      throw new TypeError('当前未配置语音模型，请先补齐 VITE_M1_SPEECH_MODEL_NAME。')
    }

    cleanupPlayback()
    onStateChange?.({
      status: 'synthesizing',
      targetId: input.targetId,
    })

    const request = resolveSpeechRequest(input, providerConfig)
    const cacheKey = buildSpeechCacheKey({
      format: request.format,
      messageId: request.messageId,
      model: request.model,
      provider: request.provider,
      rate: request.rate,
      textHash: request.textHash,
      voice: request.voice,
    })

    const cachedRecord = await deps.cacheRepo.getByKey(cacheKey)
    const fromCache = !!cachedRecord
    const audioData = cachedRecord?.audioData ?? await synthesizeSpeech(fetcher, providerConfig, request)
    const contentType = cachedRecord?.contentType ?? request.contentType

    if (!cachedRecord) {
      await deps.cacheRepo.upsert({
        audioData,
        cacheKey,
        contentType,
        createdAt: now(),
        format: request.format,
        lifeId: input.lifeId,
        messageId: request.messageId,
        model: request.model,
        provider: request.provider,
        rate: request.rate,
        textHash: request.textHash,
        voice: request.voice,
      })
    }

    const trace: SpeechSynthesisTrace = {
      fromCache,
      generatedAt: now(),
      model: request.model,
      provider: providerConfig.provider,
      voice: request.voice,
    }

    try {
      const blob = new Blob([audioData], { type: contentType })
      const nextUrl = urlFactory.createObjectURL(blob)
      const nextAudio = audioFactory()

      activeAudio = nextAudio
      activeUrl = nextUrl
      nextAudio.src = nextUrl
      nextAudio.onended = () => {
        cleanupPlayback()
        onStateChange?.({
          status: 'idle',
          targetId: null,
        })
      }
      nextAudio.onerror = () => {
        const errorMessage = '语音播放失败，请稍后重试。'
        cleanupPlayback()
        onStateChange?.({
          errorMessage,
          status: 'failed',
          targetId: input.targetId,
        })
      }

      await nextAudio.play()

      onStateChange?.({
        status: 'playing',
        targetId: input.targetId,
      })

      return trace
    }
    catch (error) {
      cleanupPlayback()
      const errorMessage = error instanceof Error ? error.message : '语音播放失败，请稍后重试。'
      onStateChange?.({
        errorMessage,
        status: 'failed',
        targetId: input.targetId,
      })

      throw error
    }
  }

  return {
    isConfigured,
    play,
    playLocalAudio,
    stop,
  }
}

async function synthesizeSpeech(
  fetcher: typeof fetch,
  providerConfig: SpeechProviderConfig,
  request: {
    format: SpeechAudioFormat
    model: string
    rate: number
    text: string
    voice: string
  },
): Promise<ArrayBuffer> {
  const response = await fetcher(
    `${providerConfig.baseUrl.replace(/\/$/, '')}/audio/speech`,
    {
      body: JSON.stringify({
        input: request.text,
        model: request.model,
        response_format: request.format,
        speed: request.rate,
        voice: request.voice,
      }),
      headers: {
        'authorization': `Bearer ${providerConfig.apiKey}`,
        'Content-Type': 'application/json',
      },
      method: 'POST',
    },
  )

  if (!response.ok) {
    const failureText = await response.text()
    throw new Error(failureText || '语音合成失败，请检查当前语音模型配置。')
  }

  return response.arrayBuffer()
}
