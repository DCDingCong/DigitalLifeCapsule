import { describe, expect, it } from 'vitest'

import {
  buildImportedLifeVoicePackManifest,
  buildSpeechCacheKey,
  createDefaultLifeSpeechSettings,
  createDefaultVoicePacksForLife,
  createLifeVoiceAssetPackage,
  createLifeVoicePack,
  listDefaultSpeechVoiceOptions,
  mergeLifeSpeechSettings,
  parseImportedLifeVoicePackManifest,
  resolveSpeechSettingsFromVoicePack,
} from './index'

describe('life-speech', () => {
  it('creates conservative default speech settings', () => {
    expect(createDefaultLifeSpeechSettings()).toEqual({
      autoPlayAssistant: false,
      enabled: false,
      format: 'mp3',
      model: '',
      provider: 'openai-compatible',
      rate: 1,
      voice: 'default',
    })
  })

  it('merges speech settings without losing defaults', () => {
    expect(mergeLifeSpeechSettings(undefined, {
      autoPlayAssistant: true,
      enabled: true,
      rate: 1.15,
      voice: 'alloy',
    })).toEqual({
      autoPlayAssistant: true,
      enabled: true,
      format: 'mp3',
      model: '',
      provider: 'openai-compatible',
      rate: 1.15,
      voice: 'alloy',
    })
  })

  it('builds a stable speech cache key', () => {
    expect(buildSpeechCacheKey({
      format: 'mp3',
      messageId: 'msg-1',
      model: 'speech-model',
      provider: 'openai-compatible',
      rate: 1,
      textHash: 'hash-1',
      voice: 'nova',
    })).toBe('speech:msg-1:openai-compatible:speech-model:nova:mp3:1.000:hash-1')
  })

  it('changes the speech cache key when model or rate changes', () => {
    const baseInput = {
      format: 'mp3' as const,
      messageId: 'msg-1',
      model: 'speech-model',
      provider: 'openai-compatible' as const,
      rate: 1,
      textHash: 'hash-1',
      voice: 'nova',
    }

    expect(buildSpeechCacheKey(baseInput)).not.toBe(buildSpeechCacheKey({
      ...baseInput,
      model: 'speech-model-v2',
    }))
    expect(buildSpeechCacheKey(baseInput)).not.toBe(buildSpeechCacheKey({
      ...baseInput,
      rate: 1.15,
    }))
  })

  it('creates voice packs and resolves speech settings from them', () => {
    const voicePack = createLifeVoicePack({
      lifeId: 'life-1',
      name: '温和陪伴',
      rate: 0.95,
      sourceType: 'builtin',
      voiceId: 'fable',
    })

    expect(resolveSpeechSettingsFromVoicePack(undefined, voicePack)).toEqual({
      autoPlayAssistant: false,
      enabled: false,
      format: 'mp3',
      model: '',
      provider: 'openai-compatible',
      rate: 0.95,
      voice: 'fable',
    })
  })

  it('keeps imported sample metadata on user-imported voice packs', () => {
    const voicePack = createLifeVoicePack({
      assetPackageId: 'asset-pack-1',
      lifeId: 'life-1',
      name: 'sample voice',
      primarySampleId: 'sample-primary',
      sample: {
        assetId: 'asset-1',
        fileName: 'voice-sample.wav',
        mimeType: 'audio/wav',
        sampleId: 'sample-primary',
        sizeBytes: 4096,
      },
      sortOrder: 4,
      sourceType: 'user-imported',
      voiceId: 'sample-pack-1',
    })

    expect(voicePack.sample).toMatchObject({
      assetId: 'asset-1',
      fileName: 'voice-sample.wav',
      mimeType: 'audio/wav',
      sizeBytes: 4096,
    })
    expect(voicePack.assetPackageId).toBe('asset-pack-1')
    expect(voicePack.primarySampleId).toBe('sample-primary')
    expect(voicePack.sortOrder).toBe(4)
    expect(voicePack.sample?.sampleId).toBe('sample-primary')
    expect(voicePack.sample?.importedAt).toBeTruthy()
  })

  it('creates local voice asset package manifests', () => {
    expect(createLifeVoiceAssetPackage({
      assetIds: ['asset-1', 'asset-2', 'asset-1'],
      lifeId: 'life-1',
      name: 'sample assets',
      sourceType: 'imported-package',
    })).toMatchObject({
      assetIds: ['asset-1', 'asset-2'],
      lifeId: 'life-1',
      name: 'sample assets',
      sourceType: 'imported-package',
    })
  })

  it('parses imported voice pack manifests', () => {
    expect(parseImportedLifeVoicePackManifest({
      assets: [
        {
          assetId: 'asset-1',
          base64Data: 'QUJD',
          fileName: 'voice-a.wav',
          mimeType: 'audio/wav',
        },
      ],
      name: '导入语音包',
      previewText: '这是导入语音包的试听文案。',
      rate: 1.1,
      voiceId: 'custom-voice',
    })).toMatchObject({
      assets: [
        {
          assetId: 'asset-1',
          base64Data: 'QUJD',
          fileName: 'voice-a.wav',
          mimeType: 'audio/wav',
        },
      ],
      name: '导入语音包',
      provider: 'openai-compatible',
      rate: 1.1,
      version: '1',
      voiceId: 'custom-voice',
    })
  })

  it('supports metadata-only imported voice pack manifests', () => {
    expect(parseImportedLifeVoicePackManifest({
      assets: [],
      name: 'metadata only',
      voiceId: 'custom-voice',
    })).toMatchObject({
      assets: [],
      name: 'metadata only',
      version: '1',
      voiceId: 'custom-voice',
    })
  })

  it('builds exported voice pack manifests', () => {
    const manifest = buildImportedLifeVoicePackManifest({
      samples: [
        {
          assetId: 'asset-1',
          audioData: Uint8Array.from([65, 66, 67]).buffer,
          fileName: 'voice-a.wav',
          importedAt: '2026-04-19T00:00:00.000Z',
          mimeType: 'audio/wav',
          sampleId: 'sample-1',
          sizeBytes: 3,
        },
      ],
      voicePack: createLifeVoicePack({
        lifeId: 'life-1',
        name: '导出语音包',
        previewText: '这是导出的语音包。',
        sourceType: 'user-imported',
        voiceId: 'custom-voice',
      }),
    })

    expect(manifest).toMatchObject({
      assets: [
        {
          assetId: 'asset-1',
          base64Data: 'QUJD',
          fileName: 'voice-a.wav',
          mimeType: 'audio/wav',
        },
      ],
      name: '导出语音包',
      version: '1',
      voiceId: 'custom-voice',
    })
  })

  it('provides default provider voices and built-in life voice packs', () => {
    expect(listDefaultSpeechVoiceOptions().map(option => option.id)).toEqual([
      'alloy',
      'fable',
      'nova',
      'sage',
      'onyx',
      'shimmer',
    ])

    expect(createDefaultVoicePacksForLife('life-1')).toHaveLength(4)
    expect(createDefaultVoicePacksForLife('life-1').every(pack => pack.lifeId === 'life-1')).toBe(true)
    expect(createDefaultVoicePacksForLife('life-1').map(pack => pack.sortOrder)).toEqual([0, 1, 2, 3])
  })
})
