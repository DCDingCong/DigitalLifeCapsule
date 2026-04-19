import type { M1VoiceSampleRecord } from './m1-localforage-repos'

import { describe, expect, it } from 'vitest'

import { createLifeVoiceAssetPackage, createLifeVoicePack } from '../../../../../packages/life-speech/src/index'

import {
  buildVoiceAssetPackageDetails,
  removeVoiceSampleFromPackageState,
  syncVoicePackWithSamples,
} from './voice-asset-management'

function createSampleRecord(input: Partial<M1VoiceSampleRecord> & Pick<M1VoiceSampleRecord, 'assetId' | 'sampleId' | 'voicePackId'>): M1VoiceSampleRecord {
  return {
    assetId: input.assetId,
    audioData: input.audioData ?? Uint8Array.from([1, 2, 3]).buffer,
    fileName: input.fileName ?? `${input.sampleId}.wav`,
    importedAt: input.importedAt ?? '2026-04-19T00:00:00.000Z',
    mimeType: input.mimeType ?? 'audio/wav',
    sampleId: input.sampleId,
    sizeBytes: input.sizeBytes ?? 3,
    voicePackId: input.voicePackId,
  }
}

describe('voice asset management', () => {
  it('builds asset package details in asset order', () => {
    const voicePack = createLifeVoicePack({
      assetPackageId: 'asset-package-1',
      lifeId: 'life-1',
      name: '本地资产语音包',
      primarySampleId: 'sample-2',
      sourceType: 'user-imported',
      voiceId: 'nova',
    })
    const assetPackage = createLifeVoiceAssetPackage({
      assetIds: ['asset-2', 'asset-1'],
      assetPackageId: 'asset-package-1',
      lifeId: 'life-1',
      name: '本地资产包',
      sourceType: 'local-package',
    })
    const details = buildVoiceAssetPackageDetails({
      assetPackages: [assetPackage],
      samples: [
        createSampleRecord({ assetId: 'asset-1', fileName: 'a.wav', sampleId: 'sample-1', voicePackId: voicePack.voicePackId }),
        createSampleRecord({ assetId: 'asset-2', fileName: 'b.wav', sampleId: 'sample-2', voicePackId: voicePack.voicePackId }),
      ],
      voicePacks: [voicePack],
    })

    expect(details).toHaveLength(1)
    expect(details[0]?.samples.map(sample => sample.sampleId)).toEqual(['sample-2', 'sample-1'])
  })

  it('falls back to the next available sample when removing the primary sample', () => {
    const voicePack = createLifeVoicePack({
      assetPackageId: 'asset-package-1',
      lifeId: 'life-1',
      name: '本地资产语音包',
      primarySampleId: 'sample-1',
      sample: {
        assetId: 'asset-1',
        fileName: 'a.wav',
        mimeType: 'audio/wav',
        sampleId: 'sample-1',
        sizeBytes: 12,
      },
      sourceType: 'user-imported',
      voiceId: 'nova',
    })
    const assetPackage = createLifeVoiceAssetPackage({
      assetIds: ['asset-1', 'asset-2'],
      assetPackageId: 'asset-package-1',
      lifeId: 'life-1',
      name: '本地资产包',
      sourceType: 'local-package',
    })
    const result = removeVoiceSampleFromPackageState({
      assetPackage,
      sampleId: 'sample-1',
      samples: [
        createSampleRecord({ assetId: 'asset-1', fileName: 'a.wav', sampleId: 'sample-1', voicePackId: voicePack.voicePackId }),
        createSampleRecord({ assetId: 'asset-2', fileName: 'b.wav', sampleId: 'sample-2', voicePackId: voicePack.voicePackId }),
      ],
      updatedAt: '2026-04-19T01:00:00.000Z',
      voicePack,
    })

    expect(result.nextAssetPackage.assetIds).toEqual(['asset-2'])
    expect(result.nextVoicePack.primarySampleId).toBe('sample-2')
    expect(result.nextVoicePack.sample?.sampleId).toBe('sample-2')
  })

  it('clears primary sample data when the last sample is removed', () => {
    const voicePack = createLifeVoicePack({
      assetPackageId: 'asset-package-1',
      lifeId: 'life-1',
      name: '本地资产语音包',
      primarySampleId: 'sample-1',
      sample: {
        assetId: 'asset-1',
        fileName: 'a.wav',
        mimeType: 'audio/wav',
        sampleId: 'sample-1',
        sizeBytes: 12,
      },
      sourceType: 'user-imported',
      voiceId: 'nova',
    })

    const synced = syncVoicePackWithSamples(voicePack, [], '2026-04-19T01:00:00.000Z')

    expect(synced.primarySampleId).toBe('')
    expect(synced.sample).toBeUndefined()
  })
})
