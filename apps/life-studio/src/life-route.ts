const LIFE_ROUTE_SEGMENTS: Record<string, string> = {
  'life-aurora': 'aurora',
  'life-mori': 'mori',
}

const LIFE_ROUTE_SEGMENT_TO_ID = Object.fromEntries(
  Object.entries(LIFE_ROUTE_SEGMENTS).map(([lifeId, segment]) => [segment, lifeId]),
) as Record<string, string>

export function toLifeRouteSegment(lifeId: string) {
  return LIFE_ROUTE_SEGMENTS[lifeId] ?? lifeId
}

export function resolveLifeIdFromRouteParam(lifeRef: string) {
  if (!lifeRef)
    return ''

  if (lifeRef.startsWith('life-'))
    return lifeRef

  return LIFE_ROUTE_SEGMENT_TO_ID[lifeRef] ?? lifeRef
}

export function getCanonicalLifeRouteParam(lifeRef: string) {
  return toLifeRouteSegment(resolveLifeIdFromRouteParam(lifeRef))
}

export function buildLifeDetailPath(lifeId: string) {
  return `/lives/${toLifeRouteSegment(lifeId)}`
}

export function buildLifeObserverPath(lifeId: string) {
  return `${buildLifeDetailPath(lifeId)}/observer`
}

export function buildLifeAvailabilityPath(lifeId: string) {
  return `${buildLifeDetailPath(lifeId)}/availability`
}

export function buildLifeVoiceAssetsPath(lifeId: string) {
  return `${buildLifeDetailPath(lifeId)}/voice-assets`
}

export function buildLifePreviewPath(lifeId: string) {
  return `/preview/${toLifeRouteSegment(lifeId)}`
}

export function buildLifeReleaseRecordsPath(lifeId: string) {
  return `/release-records/${toLifeRouteSegment(lifeId)}`
}

export function buildLifeRollbackRecordsPath(lifeId: string) {
  return `/rollback-records/${toLifeRouteSegment(lifeId)}`
}

export function buildLifeRollbackExecutePath(lifeId: string, releaseId: string) {
  return `/rollback-execute/${toLifeRouteSegment(lifeId)}/${releaseId}`
}
