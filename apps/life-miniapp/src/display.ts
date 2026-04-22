import type {
  LifeDirectoryEntry,
  MemoryReadResponse,
  RelationReadResponse,
} from '@digital-life-capsule/life-customer-contracts'

import type { MiniappNotificationPermission } from './runtime'

const LIFE_NAME_MAP: Record<string, string> = {
  'life-aurora': '极光 Aurora',
  'life-mori': '森语 Mori',
  'life-solace': '澄怀 Solace',
}

const LIFE_TAGLINE_MAP: Record<string, string> = {
  'life-aurora': '温柔、稳定、愿意慢慢听你说',
  'life-mori': '克制、安静、适合慢慢靠近',
  'life-solace': '先接住情绪，再陪你把话讲清楚',
}

const LIFE_INITIAL_MAP: Record<string, string> = {
  'life-aurora': '极',
  'life-mori': '森',
  'life-solace': '澄',
}

const RELATION_STATE_LABELS: Record<string, string> = {
  'steady-support': '稳定陪伴',
  'warm-bonding': '慢热靠近',
}

const BOUNDARY_STATE_LABELS: Record<string, string> = {
  warm: '温和开放',
}

const HEALTH_STATUS_LABELS: Record<string, string> = {
  checking: '检查中',
  ok: '服务正常',
}

const NOTIFICATION_PERMISSION_LABELS: Record<MiniappNotificationPermission, string> = {
  denied: '已拒绝',
  granted: '已允许',
  unknown: '未设置',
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

export function getMiniappLifeInitial(lifeId: string) {
  return LIFE_INITIAL_MAP[lifeId] ?? getMiniappLifeLabel({ lifeId }).slice(0, 1)
}

export function findMiniappLifeLabel(lifeId: string, lives: LifeDirectoryEntry[]) {
  const matchedLife = lives.find(item => item.lifeId === lifeId)
  return getMiniappLifeLabel({
    displayName: matchedLife?.displayName,
    lifeId,
  })
}

export function getMiniappLifeTagline(input: {
  lifeId: string
  summary?: string | null
}) {
  return LIFE_TAGLINE_MAP[input.lifeId] ?? input.summary ?? '保持边界感和连续关系的数字生命。'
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

export function getMiniappNotificationPermissionLabel(value: MiniappNotificationPermission) {
  return NOTIFICATION_PERMISSION_LABELS[value]
}

export function formatMiniappSavedAt(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime()))
    return value

  return zhDateTimeFormatter.format(date)
}

function wrapTopic(summary?: null | string) {
  if (!summary)
    return ''

  return `“${summary}”`
}

export function pickMiniappTopicSummary(memories?: MemoryReadResponse | null) {
  const preferredSummary = memories?.privateMemories[0]?.summary ?? memories?.sharedMemories[0]?.summary
  return preferredSummary ?? ''
}

export function getMiniappContinuationHint(input: {
  lifeSummary?: null | string
  memories?: MemoryReadResponse | null
  relation?: RelationReadResponse['relation']
}) {
  const topicSummary = pickMiniappTopicSummary(input.memories)
  if (topicSummary)
    return `上次你们停在 ${wrapTopic(topicSummary)}，这次可以从那里继续。`

  if (input.relation?.relationshipState === 'steady-support')
    return '她还记得你更适合被慢慢接住，而不是被追问。'

  if (input.lifeSummary)
    return input.lifeSummary

  return '先从一句最想说的话开始，她会按现在的节奏接住你。'
}

export function getMiniappRecoveryHint(input: {
  hasSession: boolean
  reentry?: boolean
}) {
  if (input.reentry && input.hasSession)
    return '我们已经帮你回到最近一次聊天现场。'

  if (input.reentry)
    return '这次先回到生命主页语境，再从这里继续。'

  if (input.hasSession)
    return '可以顺着上次停下来的地方接着聊。'

  return '第一次开始也没关系，先从一句轻松的话开头就好。'
}

export function getMiniappLifeActionLabel(input: {
  hasStoredSession: boolean
  isAvailable: boolean
}) {
  if (!input.isAvailable)
    return '暂不可继续'

  return input.hasStoredSession ? '继续聊天' : '开始认识'
}

export function getMiniappHomePrimaryLabel(hasStoredSession: boolean) {
  return hasStoredSession ? '继续聊天' : '开始聊天'
}

export function getMiniappNotificationSummary(input: {
  permission: MiniappNotificationPermission
  proactiveNotificationsEnabled: boolean
}) {
  if (input.permission !== 'granted')
    return '通知还没有开启，你仍然可以先继续聊天。'

  if (input.proactiveNotificationsEnabled)
    return '主动消息提醒已经开启，新的续接消息会优先回到“最近”。'

  return '系统通知已允许，但主动消息提醒仍处于关闭状态。'
}

export function getMiniappChatOpeningLine(input: {
  hasSession: boolean
  lifeLabel: string
  memories?: MemoryReadResponse | null
  relation?: RelationReadResponse['relation']
}) {
  const topicSummary = pickMiniappTopicSummary(input.memories)
  if (input.hasSession && topicSummary)
    return `我们就从 ${wrapTopic(topicSummary)} 这句附近继续，好吗？`

  if (input.hasSession)
    return `我还在这里，我们可以接着和 ${input.lifeLabel} 慢慢聊。`

  if (input.relation?.relationshipState)
    return `这次想从哪里开始？${input.lifeLabel} 会按现在的节奏接住你。`

  return `第一次见面也没关系，你想先和 ${input.lifeLabel} 说什么？`
}
