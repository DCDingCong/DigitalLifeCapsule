import { describe, expect, it, vi } from 'vitest'

import { createM1SpeechRuntime } from './m1-speech-runtime'

function createMockAudio() {
  return {
    currentTime: 0,
    onended: null as null | (() => void),
    onerror: null as null | (() => void),
    pause: vi.fn(),
    play: vi.fn(async () => {}),
    src: '',
  }
}

describe('m1 speech runtime', () => {
  it('plays cached audio without calling the network', async () => {
    const audio = createMockAudio()
    const fetcher = vi.fn<typeof fetch>()
    const cacheRepo = {
      getByKey: vi.fn(async () => ({
        audioData: Uint8Array.from([1, 2, 3]).buffer,
        cacheKey: 'speech:msg-1:openai-compatible:speech-model:alloy:mp3:1.000:hash',
        contentType: 'audio/mpeg',
        createdAt: '2026-04-18T00:00:00.000Z',
        format: 'mp3' as const,
        lifeId: 'life-1',
        messageId: 'msg-1',
        model: 'speech-model',
        provider: 'openai-compatible' as const,
        rate: 1,
        textHash: 'hash',
        voice: 'alloy',
      })),
      upsert: vi.fn(async () => {}),
    }
    const states: string[] = []

    const runtime = createM1SpeechRuntime({
      audioFactory: () => audio,
      cacheRepo,
      fetcher,
      now: () => '2026-04-18T00:00:00.000Z',
      providerConfigLoader: () => ({
        apiKey: 'speech-key',
        baseUrl: 'https://example.test/v1',
        format: 'mp3',
        model: 'speech-model',
        provider: 'openai-compatible',
        voice: 'alloy',
      }),
      urlFactory: {
        createObjectURL: vi.fn(() => 'blob:test'),
        revokeObjectURL: vi.fn(),
      },
    })

    const trace = await runtime.play({
      lifeId: 'life-1',
      messageId: 'msg-1',
      settings: {
        model: '',
        voice: '',
      },
      targetId: 'group-1',
      text: '你好',
    }, (state) => {
      states.push(`${state.status}:${state.targetId ?? 'null'}`)
    })

    expect(fetcher).not.toHaveBeenCalled()
    expect(cacheRepo.upsert).not.toHaveBeenCalled()
    expect(audio.play).toHaveBeenCalledTimes(1)
    expect(trace.fromCache).toBe(true)
    expect(states).toEqual([
      'synthesizing:group-1',
      'playing:group-1',
    ])
  })

  it('misses the cache when the speech model or rate changes', async () => {
    const audio = createMockAudio()
    const cacheRepo = {
      getByKey: vi.fn(async () => null),
      upsert: vi.fn(async () => {}),
    }
    const fetcher = vi.fn<typeof fetch>(async () =>
      new Response(Uint8Array.from([7, 8, 9]), {
        headers: {
          'content-type': 'audio/mpeg',
        },
        status: 200,
      }),
    )

    const runtime = createM1SpeechRuntime({
      audioFactory: () => audio,
      cacheRepo,
      fetcher,
      now: () => '2026-04-18T00:00:00.000Z',
      providerConfigLoader: () => ({
        apiKey: 'speech-key',
        baseUrl: 'https://example.test/v1',
        format: 'mp3',
        model: 'speech-model',
        provider: 'openai-compatible',
        voice: 'alloy',
      }),
      urlFactory: {
        createObjectURL: vi.fn(() => 'blob:test'),
        revokeObjectURL: vi.fn(),
      },
    })

    await runtime.play({
      lifeId: 'life-1',
      messageId: 'msg-3',
      settings: {
        model: 'speech-model-v2',
        rate: 1.15,
        voice: 'alloy',
      },
      targetId: 'group-3',
      text: '新的语音配置',
    })

    expect(cacheRepo.getByKey).toHaveBeenCalledWith(
      expect.stringContaining('speech:msg-3:openai-compatible:speech-model-v2:alloy:mp3:1.150:'),
    )
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('fetches, caches and clears playback when stopped', async () => {
    const audio = createMockAudio()
    const cacheRepo = {
      getByKey: vi.fn(async () => null),
      upsert: vi.fn(async () => {}),
    }
    const fetcher = vi.fn<typeof fetch>(async () =>
      new Response(Uint8Array.from([7, 8, 9]), {
        headers: {
          'content-type': 'audio/mpeg',
        },
        status: 200,
      }),
    )
    const revokeObjectURL = vi.fn()

    const runtime = createM1SpeechRuntime({
      audioFactory: () => audio,
      cacheRepo,
      fetcher,
      now: () => '2026-04-18T00:00:00.000Z',
      providerConfigLoader: () => ({
        apiKey: 'speech-key',
        baseUrl: 'https://example.test/v1',
        format: 'mp3',
        model: 'speech-model',
        provider: 'openai-compatible',
        voice: 'alloy',
      }),
      urlFactory: {
        createObjectURL: vi.fn(() => 'blob:test'),
        revokeObjectURL,
      },
    })

    await runtime.play({
      lifeId: 'life-1',
      messageId: 'msg-2',
      settings: {
        enabled: true,
      },
      targetId: 'group-2',
      text: '继续说',
    })

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(cacheRepo.upsert).toHaveBeenCalledTimes(1)

    runtime.stop()

    expect(audio.pause).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
  })

  it('plays local audio previews without calling the network', async () => {
    const audio = createMockAudio()
    const fetcher = vi.fn<typeof fetch>()
    const runtime = createM1SpeechRuntime({
      audioFactory: () => audio,
      cacheRepo: {
        getByKey: vi.fn(async () => null),
        upsert: vi.fn(async () => {}),
      },
      fetcher,
      urlFactory: {
        createObjectURL: vi.fn(() => 'blob:local'),
        revokeObjectURL: vi.fn(),
      },
    })

    const playback = runtime.playLocalAudio({
      audioData: Uint8Array.from([1, 2, 3]).buffer,
      contentType: 'audio/wav',
      targetId: 'voice-sample:1',
    })

    expect(fetcher).not.toHaveBeenCalled()
    expect(audio.play).toHaveBeenCalledTimes(1)
    audio.onended?.()

    await expect(playback).resolves.toBe('completed')
  })
})
