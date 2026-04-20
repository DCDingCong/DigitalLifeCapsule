import { afterEach, describe, expect, it, vi } from 'vitest'

import { readM1EmbeddingConfig, readM1ModelConfig } from './m1-model-config'

describe('m1 model config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('throws a readable error when a required direct model env is missing', () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', '')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'test-model')

    expect(() => readM1ModelConfig())
      .toThrow('模型配置缺少 VITE_M1_MODEL_API_KEY，请先补齐环境变量。')
  })

  it('parses a valid direct model config from env', () => {
    vi.stubEnv('VITE_M1_MODEL_API_KEY', 'test-key')
    vi.stubEnv('VITE_M1_MODEL_BASE_URL', 'https://example.test/v1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'test-model')
    vi.stubEnv('VITE_M1_MODEL_TEMPERATURE', '0.55')

    const config = readM1ModelConfig()

    expect(config).toEqual({
      apiKey: 'test-key',
      baseUrl: 'https://example.test/v1',
      model: 'test-model',
      temperature: 0.55,
      transport: 'direct',
    })
  })

  it('parses a gateway-first model config without requiring a direct provider api key', () => {
    vi.stubEnv('VITE_M1_MODEL_GATEWAY_BASE_URL', '/api/m1')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'gateway-model')

    const config = readM1ModelConfig()

    expect(config).toEqual({
      apiKey: null,
      baseUrl: '/api/m1',
      model: 'gateway-model',
      temperature: 0.7,
      transport: 'gateway',
    })
  })

  it('lets embedding config inherit the gateway transport by default', () => {
    vi.stubEnv('VITE_M1_MODEL_GATEWAY_BASE_URL', '/api/m1')
    vi.stubEnv('VITE_M1_MODEL_GATEWAY_API_KEY', 'gateway-token')
    vi.stubEnv('VITE_M1_MODEL_NAME', 'gateway-model')
    vi.stubEnv('VITE_M1_EMBEDDING_MODEL_NAME', 'embedding-model')

    const config = readM1EmbeddingConfig()

    expect(config).toEqual({
      apiKey: 'gateway-token',
      baseUrl: '/api/m1',
      model: 'embedding-model',
      transport: 'gateway',
    })
  })
})
