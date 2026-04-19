import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  discoverM1SpeechVoiceOptions,
  discoverM1SpeechVoices,
  readOptionalM1SpeechConfig,
} from './m1-speech-config'

describe('m1 speech config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns null when no speech model is configured', () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', '')

    expect(readOptionalM1SpeechConfig()).toBeNull()
  })

  it('falls back to chat api config when speech model is configured', () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', 'speech-model')

    expect(readOptionalM1SpeechConfig()).toEqual({
      apiKey: 'chat-key',
      baseUrl: 'https://example.test/v1',
      format: 'mp3',
      model: 'speech-model',
      provider: 'openai-compatible',
      voice: 'alloy',
    })
  })

  it('prefers speech specific env values when provided', () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_API_KEY', 'speech-key')
    vi.stubEnv('VITE_M1_SPEECH_BASE_URL', 'https://example.test/audio')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', 'speech-model')
    vi.stubEnv('VITE_M1_SPEECH_VOICE', 'nova')
    vi.stubEnv('VITE_M1_SPEECH_FORMAT', 'wav')

    expect(readOptionalM1SpeechConfig()).toEqual({
      apiKey: 'speech-key',
      baseUrl: 'https://example.test/audio',
      format: 'wav',
      model: 'speech-model',
      provider: 'openai-compatible',
      voice: 'nova',
    })
  })

  it('falls back to builtin voices and merges custom ids when provider discovery is unavailable', async () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', 'speech-model')
    vi.stubEnv('VITE_M1_SPEECH_VOICE', 'custom-voice')

    const options = await discoverM1SpeechVoiceOptions({
      extraVoiceIds: ['sample-bound-voice'],
      fetcher: vi.fn().mockResolvedValue({
        ok: false,
      } as unknown as Response),
    })

    expect(options.some(option => option.id === 'alloy')).toBe(true)
    expect(options.some(option => option.id === 'custom-voice')).toBe(true)
    expect(options.some(option => option.id === 'sample-bound-voice')).toBe(true)
  })

  it('reports builtin fallback capability when speech config is missing', async () => {
    const result = await discoverM1SpeechVoices()

    expect(result.capability).toMatchObject({
      discoveryMode: 'builtin-fallback',
      statusLabel: '当前未配置独立语音模型',
      supportsVoiceDiscovery: false,
    })
    expect(result.options.some(option => option.id === 'alloy')).toBe(true)
  })

  it('merges dynamically discovered provider voices when discovery succeeds', async () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', 'speech-model')

    const result = await discoverM1SpeechVoices({
      fetcher: vi.fn().mockResolvedValue({
        json: vi.fn().mockResolvedValue({
          voices: [
            {
              description: '动态发现声音',
              id: 'discovered-voice',
              language: 'zh-CN',
              name: 'Discovered Voice',
              previewText: '这是动态发现到的声音。',
            },
          ],
        }),
        ok: true,
      } as unknown as Response),
    })

    expect(result.capability).toMatchObject({
      discoveryMode: 'dynamic',
      statusLabel: '动态发现可用',
      supportsVoiceDiscovery: true,
    })
    expect(result.options.some(option => option.id === 'alloy')).toBe(true)
    expect(result.options.some(option => option.id === 'discovered-voice')).toBe(true)
  })

  it('supports provider payloads using voice_id fields', async () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', 'speech-model')

    const options = await discoverM1SpeechVoiceOptions({
      fetcher: vi.fn().mockResolvedValue({
        json: vi.fn().mockResolvedValue({
          data: [
            {
              description: '使用 voice_id 字段返回的声音',
              language: 'zh-CN',
              name: 'Voice Id Payload',
              voice_id: 'voice-id-payload',
            },
          ],
        }),
        ok: true,
      } as unknown as Response),
    })

    expect(options.some(option => option.id === 'voice-id-payload')).toBe(true)
  })

  it('tries the next discovery endpoint when the first one fails', async () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', 'speech-model')

    const fetcher = vi.fn()
      .mockResolvedValueOnce({
        ok: false,
      } as unknown as Response)
      .mockResolvedValueOnce({
        json: vi.fn().mockResolvedValue({
          items: [
            {
              id: 'fallback-endpoint-voice',
              name: 'Fallback Endpoint Voice',
            },
          ],
        }),
        ok: true,
      } as unknown as Response)

    const options = await discoverM1SpeechVoiceOptions({ fetcher })

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(options.some(option => option.id === 'fallback-endpoint-voice')).toBe(true)
  })

  it('returns fallback capability when provider discovery fails with configured speech model', async () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'chat-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'chat-model')
    vi.stubEnv('VITE_M1_SPEECH_MODEL_NAME', 'speech-model')

    const result = await discoverM1SpeechVoices({
      fetcher: vi.fn().mockResolvedValue({
        ok: false,
      } as unknown as Response),
    })

    expect(result.capability).toMatchObject({
      discoveryMode: 'builtin-fallback',
      statusLabel: '已回退到默认声音列表',
      supportsVoiceDiscovery: true,
    })
    expect(result.options.some(option => option.id === 'alloy')).toBe(true)
  })
})
