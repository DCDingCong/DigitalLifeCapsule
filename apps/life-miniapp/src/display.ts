import type { LifeDirectoryEntry } from '@digital-life-capsule/life-customer-contracts'

const LIFE_NAME_MAP: Record<string, string> = {
  'life-aurora': '极光 Aurora',
}

const RELATION_STATE_LABELS: Record<string, string> = {
  'steady-support': '稳定陪伴',
}

const BOUNDARY_STATE_LABELS: Record<string, string> = {
  warm: '温和开放',
}

const HEALTH_STATUS_LABELS: Record<string, string> = {
  checking: '检查中',
  ok: '服务正常',
}

const zhDateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
})

export function getMiniappLifeLabel(input: {
  displayName?: string | null
  lifeId: string
}) {
  return LIFE_NAME_MAP[input.lifeId] ?? input.displayName ?? input.lifeId
}

export function findMiniappLifeLabel(lifeId: string, lives: LifeDirectoryEntry[]) {
  const matchedLife = lives.find(item => item.lifeId === lifeId)
  return getMiniappLifeLabel({
    displayName: matchedLife?.displayName,
    lifeId,
  })
}

export function getMiniappRelationStateLabel(value?: string | null) {
  if (!value)
    return '尚未建立'

  return RELATION_STATE_LABELS[value] ?? value
}

export function getMiniappBoundaryStateLabel(value?: string | null) {
  if (!value)
    return '未标注'

  return BOUNDARY_STATE_LABELS[value] ?? value
}

export function getMiniappHealthStatusLabel(value: string) {
  return HEALTH_STATUS_LABELS[value] ?? value
}

export function formatMiniappSavedAt(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime()))
    return value

  return zhDateTimeFormatter.format(date)
}
