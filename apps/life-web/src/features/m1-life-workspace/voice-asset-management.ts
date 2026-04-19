import type { LifeVoiceAssetPackage, LifeVoicePack } from '../../../../../packages/life-speech/src/index'

import type { M1VoiceSampleRecord } from './m1-localforage-repos'

import {
  createLifeVoiceAssetPackage,
  createLifeVoicePack,
} from '../../../../../packages/life-speech/src/index'

export interface VoiceAssetPackageDetail {
  assetPackage: LifeVoiceAssetPackage
  linkedVoicePacks: LifeVoicePack[]
  samples: M1VoiceSampleRecord[]
}

function toVoicePackSample(record: M1VoiceSampleRecord) {
  return {
    assetId: record.assetId,
    fileName: record.fileName,
    importedAt: record.importedAt,
    mimeType: record.mimeType,
    sampleId: record.sampleId,
    sizeBytes: record.sizeBytes,
  }
}

export function sortVoiceSamplesForAssetPackage(
  assetPackage: LifeVoiceAssetPackage,
  samples: M1VoiceSampleRecord[],
): M1VoiceSampleRecord[] {
  const assetIndexMap = new Map(assetPackage.assetIds.map((assetId, index) => [assetId, index]))

  return [...samples].sort((left, right) => {
    const leftIndex = assetIndexMap.get(left.assetId) ?? Number.MAX_SAFE_INTEGER
    const rightIndex = assetIndexMap.get(right.assetId) ?? Number.MAX_SAFE_INTEGER

    if (leftIndex !== rightIndex) {
      return leftIndex - rightIndex
    }

    if (left.importedAt !== right.importedAt) {
      return left.importedAt.localeCompare(right.importedAt)
    }

    return left.fileName.localeCompare(right.fileName)
  })
}

export function resolvePrimaryVoiceSample(
  voicePack: LifeVoicePack,
  samples: M1VoiceSampleRecord[],
): M1VoiceSampleRecord | null {
  const orderedSamples = sortVoiceSamplesForAssetPackage({
    assetIds: samples.map(sample => sample.assetId),
    assetPackageId: voicePack.assetPackageId ?? '',
    createdAt: voicePack.createdAt,
    description: voicePack.description,
    lifeId: voicePack.lifeId,
    name: voicePack.name,
    sourceType: 'local-package',
    updatedAt: voicePack.updatedAt,
  }, samples)
  const primarySampleId = voicePack.primarySampleId?.trim() || voicePack.sample?.sampleId

  if (primarySampleId) {
    const matched = orderedSamples.find(sample => sample.sampleId === primarySampleId)
    if (matched) {
      return matched
    }
  }

  return orderedSamples[0] ?? null
}

export function syncVoicePackWithSamples(
  voicePack: LifeVoicePack,
  samples: M1VoiceSampleRecord[],
  updatedAt: string,
): LifeVoicePack {
  const primarySample = resolvePrimaryVoiceSample(voicePack, samples)

  return createLifeVoicePack({
    ...voicePack,
    primarySampleId: primarySample?.sampleId,
    sample: primarySample ? toVoicePackSample(primarySample) : undefined,
    updatedAt,
  })
}

export function buildVoiceAssetPackageDetails(input: {
  assetPackages: LifeVoiceAssetPackage[]
  samples: M1VoiceSampleRecord[]
  voicePacks: LifeVoicePack[]
}): VoiceAssetPackageDetail[] {
  return [...input.assetPackages]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .map((assetPackage) => {
      const linkedVoicePacks = input.voicePacks.filter(voicePack => voicePack.assetPackageId === assetPackage.assetPackageId)
      const samples = sortVoiceSamplesForAssetPackage(
        assetPackage,
        input.samples.filter(sample => linkedVoicePacks.some(voicePack => voicePack.voicePackId === sample.voicePackId)),
      )

      return {
        assetPackage,
        linkedVoicePacks,
        samples,
      }
    })
}

export function removeVoiceSampleFromPackageState(input: {
  assetPackage: LifeVoiceAssetPackage
  samples: M1VoiceSampleRecord[]
  sampleId: string
  updatedAt: string
  voicePack: LifeVoicePack
}) {
  const nextSamples = input.samples.filter(sample => sample.sampleId !== input.sampleId)
  const nextAssetPackage = createLifeVoiceAssetPackage({
    assetIds: nextSamples.map(sample => sample.assetId),
    assetPackageId: input.assetPackage.assetPackageId,
    createdAt: input.assetPackage.createdAt,
    description: input.assetPackage.description,
    lifeId: input.assetPackage.lifeId,
    name: input.assetPackage.name,
    sourceType: input.assetPackage.sourceType,
    updatedAt: input.updatedAt,
  })
  const nextVoicePack = syncVoicePackWithSamples(input.voicePack, nextSamples, input.updatedAt)

  return {
    nextAssetPackage,
    nextSamples,
    nextVoicePack,
  }
}
