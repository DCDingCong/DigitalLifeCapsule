const LIFE_NAME_MAP = {
  'life-aurora': '极光 Aurora',
  'life-mori': '森语 Mori',
  'life-solace': '澄怀 Solace',
}

const LIFE_TAGLINE_MAP = {
  'life-aurora': '温柔、稳定、愿意慢慢听你说',
  'life-mori': '克制、安静、适合慢慢靠近',
  'life-solace': '先接住情绪，再陪你把话讲清楚',
}

const LIFE_INITIAL_MAP = {
  'life-aurora': '极',
  'life-mori': '森',
  'life-solace': '澄',
}

const LIFE_AURA_CLASS_MAP = {
  'life-aurora': 'theme-aurora',
  'life-mori': 'theme-mori',
  'life-solace': 'theme-solace',
}

const RELATION_STATE_LABELS = {
  'steady-support': '稳定陪伴',
  'warm-bonding': '慢热靠近',
}

const BOUNDARY_STATE_LABELS = {
  warm: '温和开放',
}

const HEALTH_STATUS_LABELS = {
  checking: '检查中',
  ok: '服务正常',
}

const NOTIFICATION_PERMISSION_LABELS = {
  denied: '已拒绝',
  granted: '已允许',
  unknown: '未设置',
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function wrapTopic(summary) {
  if (!summary)
    return ''
  return `“${summary}”`
}

function getLifeLabel(input) {
  return LIFE_NAME_MAP[input.lifeId] || input.displayName || input.lifeId
}

function getLifeInitial(lifeId) {
  return LIFE_INITIAL_MAP[lifeId] || getLifeLabel({ lifeId }).slice(0, 1)
}

function getLifeAuraClass(lifeId) {
  return LIFE_AURA_CLASS_MAP[lifeId] || 'theme-default'
}

function findLifeLabel(lifeId, lives) {
  const matchedLife = Array.isArray(lives)
    ? lives.find(item => item.lifeId === lifeId)
    : null
  return getLifeLabel({
    displayName: matchedLife && matchedLife.displayName,
    lifeId,
  })
}

function getLifeTagline(input) {
  return LIFE_TAGLINE_MAP[input.lifeId] || input.summary || '保持边界感和连续关系的数字生命。'
}

function getRelationStateLabel(value) {
  if (!value)
    return '尚未建立'
  return RELATION_STATE_LABELS[value] || value
}

function getBoundaryStateLabel(value) {
  if (!value)
    return '未标注'
  return BOUNDARY_STATE_LABELS[value] || value
}

function getHealthStatusLabel(value) {
  return HEALTH_STATUS_LABELS[value] || value
}

function getNotificationPermissionLabel(value) {
  return NOTIFICATION_PERMISSION_LABELS[value] || value
}

function formatSavedAt(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime()))
    return value
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function pickTopicSummary(memories) {
  const privateSummary = memories && Array.isArray(memories.privateMemories) && memories.privateMemories[0]
    ? memories.privateMemories[0].summary
    : ''
  const sharedSummary = memories && Array.isArray(memories.sharedMemories) && memories.sharedMemories[0]
    ? memories.sharedMemories[0].summary
    : ''
  return privateSummary || sharedSummary || ''
}

function getContinuationHint(input) {
  const topicSummary = pickTopicSummary(input.memories)
  if (topicSummary)
    return `上次你们停在 ${wrapTopic(topicSummary)}，这次可以从那里继续。`

  if (input.relation && input.relation.relationshipState === 'steady-support')
    return '她还记得你更适合被慢慢接住，而不是被追问。'

  if (input.lifeSummary)
    return input.lifeSummary

  return '先从一句最想说的话开始，她会按现在的节奏接住你。'
}

function getRecoveryHint(input) {
  if (input.reentry && input.hasSession)
    return '我们已经帮你回到最近一次聊天现场。'
  if (input.reentry)
    return '这次先回到生命主页语境，再从这里继续。'
  if (input.hasSession)
    return '可以顺着上次停下来的地方接着聊。'
  return '第一次开始也没关系，先从一句轻松的话开头就好。'
}

function getLifeActionLabel(input) {
  if (!input.isAvailable)
    return '暂不可继续'
  return input.hasStoredSession ? '继续聊天' : '开始认识'
}

function getLifePresenceLabel(input) {
  if (!input.isAvailable)
    return '静默中'
  return input.hasStoredSession ? '继续关系' : '初次相遇'
}

function getLifePresenceTone(input) {
  if (!input.isAvailable)
    return 'tone-muted'
  return input.hasStoredSession ? 'tone-signal' : 'tone-soft'
}

function getHomePrimaryLabel(hasStoredSession) {
  return hasStoredSession ? '继续聊天' : '开始聊天'
}

function getNotificationSummary(input) {
  if (input.permission !== 'granted')
    return '通知还没有开启，你仍然可以先继续聊天。'
  if (input.proactiveNotificationsEnabled)
    return '主动消息提醒已经开启，新的续接消息会优先回到“最近”。'
  return '系统通知已允许，但主动消息提醒仍处于关闭状态。'
}

function getChatOpeningLine(input) {
  const topicSummary = pickTopicSummary(input.memories)
  if (input.hasSession && topicSummary)
    return `我们就从 ${wrapTopic(topicSummary)} 这句附近继续，好吗？`
  if (input.hasSession)
    return `我还在这里，我们可以接着和 ${input.lifeLabel} 慢慢聊。`
  if (input.relation && input.relation.relationshipState)
    return `这次想从哪里开始？${input.lifeLabel} 会按现在的节奏接住你。`
  return `第一次见面也没关系，你想先和 ${input.lifeLabel} 说什么？`
}

module.exports = {
  findLifeLabel,
  formatSavedAt,
  getBoundaryStateLabel,
  getChatOpeningLine,
  getContinuationHint,
  getHealthStatusLabel,
  getHomePrimaryLabel,
  getLifeActionLabel,
  getLifeAuraClass,
  getLifeInitial,
  getLifeLabel,
  getLifePresenceLabel,
  getLifePresenceTone,
  getLifeTagline,
  getNotificationPermissionLabel,
  getNotificationSummary,
  getRecoveryHint,
  getRelationStateLabel,
  pickTopicSummary,
}
