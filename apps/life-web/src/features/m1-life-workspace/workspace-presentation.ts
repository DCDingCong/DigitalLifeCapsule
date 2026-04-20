import type {
  ProactiveInteractionTaskRecord,
  TemporarySessionMessageDeliverySource,
  TemporarySessionMessageStreamStatus,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { RelationshipStage } from '@digital-life-capsule/life-relationship'

export interface WorkspaceSessionBadge {
  label: string
  tone: 'danger' | 'info' | 'success' | 'warning'
}

export function resolveWorkspaceRelationshipStageLabel(
  stage: null | RelationshipStage | undefined,
): string {
  if (stage === 'stranger') {
    return '陌生'
  }

  if (stage === 'familiar') {
    return '熟悉中'
  }

  if (stage === 'bonding') {
    return '升温中'
  }

  if (stage === 'close') {
    return '亲近'
  }

  if (stage === 'strained') {
    return '紧张'
  }

  if (stage === 'repairing') {
    return '修复中'
  }

  return '建立中'
}

export function resolveWorkspaceDeliverySourceLabel(
  source: null | TemporarySessionMessageDeliverySource | undefined,
): null | string {
  if (source === 'proactive') {
    return '主动发起'
  }

  if (source === 'scheduled') {
    return '固定触发'
  }

  if (source === 'follow-up') {
    return '记忆跟进'
  }

  return null
}

export function resolveWorkspaceStreamStatusLabel(
  status: null | TemporarySessionMessageStreamStatus | undefined,
): null | string {
  if (status === 'streaming') {
    return '生成中'
  }

  if (status === 'interrupted') {
    return '已中断'
  }

  if (status === 'failed') {
    return '生成失败'
  }

  return null
}

export function countPendingWorkspaceProactiveTasks(
  tasks: ProactiveInteractionTaskRecord[],
): number {
  return tasks.filter(task =>
    task.status === 'queued' || task.status === 'ready' || task.status === 'running',
  ).length
}

export function summarizeWorkspaceLifeOverview(options: {
  lifeSummary: null | string | undefined
  personaStateLabel: string
  workspaceName: null | string | undefined
}): string {
  const normalizedSummary = options.lifeSummary?.trim()
  if (normalizedSummary) {
    return normalizedSummary
  }

  if (options.workspaceName) {
    return `当前数字生命正在 ${options.workspaceName} 中以${options.personaStateLabel}运行。`
  }

  return `当前数字生命正以${options.personaStateLabel}运行。`
}

export function summarizeWorkspaceUserOverview(options: {
  eventCount: number
  relationshipStageLabel: string
  relationshipSummary: null | string | undefined
}): string {
  const normalizedSummary = options.relationshipSummary?.trim()
  const prefix = `当前与用户的关系处于${options.relationshipStageLabel}`

  if (!normalizedSummary && options.eventCount <= 0) {
    return `${prefix}，仍在积累第一轮有效互动。`
  }

  const suffix = normalizedSummary ? ` ${normalizedSummary}` : ''
  return `${prefix}，累计 ${options.eventCount} 次关系事件。${suffix}`.trim()
}

export function summarizeWorkspacePolicyOverview(options: {
  governanceSummary: null | string | undefined
  pendingTaskCount: number
  proactiveEnabled: boolean | null
  recallCandidateCount: number
}): string {
  const proactiveLabel = options.proactiveEnabled === null
    ? '主动策略待配置'
    : options.proactiveEnabled
      ? '主动策略已启用'
      : '主动策略已关闭'

  const normalizedSummary = options.governanceSummary?.trim()
  const queueSummary = options.pendingTaskCount > 0
    ? `当前有 ${options.pendingTaskCount} 条待处理主动任务`
    : '当前没有待处理主动任务'
  const recallSummary = options.recallCandidateCount > 0
    ? `本轮命中 ${options.recallCandidateCount} 条记忆提示`
    : '本轮尚未命中记忆提示'
  const governanceSummary = normalizedSummary?.replace(/[。！？]+$/u, '')

  return governanceSummary
    ? `${proactiveLabel}，${queueSummary}。${governanceSummary}，${recallSummary}。`
    : `${proactiveLabel}，${queueSummary}，${recallSummary}。`
}

function resolveWorkspaceDecisionTimestamp(task: ProactiveInteractionTaskRecord): string {
  return task.lastPolicyCheckAt
    ?? task.updatedAt
    ?? task.nextRunAt
    ?? task.createdAt
}

export function summarizeWorkspaceProactiveDecisionOverview(
  tasks: ProactiveInteractionTaskRecord[],
): string {
  if (tasks.length === 0) {
    return '最近还没有形成主动策略判断记录。'
  }

  const tasksWithPolicyDecision = tasks
    .filter(task => Boolean(task.lastPolicyDecision?.trim()))
    .sort((left, right) => (
      resolveWorkspaceDecisionTimestamp(right).localeCompare(resolveWorkspaceDecisionTimestamp(left))
    ))

  if (tasksWithPolicyDecision.length === 0) {
    return '最近主动任务仍在排队或执行，暂时没有额外的策略拦截说明。'
  }

  const latestDecision = tasksWithPolicyDecision[0]!
  const blockedCount = tasksWithPolicyDecision.filter(task => task.status === 'cancelled').length

  if (blockedCount > 0) {
    return `最近有 ${blockedCount} 条主动任务被延后或取消；最新判断：${latestDecision.lastPolicyDecision}`
  }

  return `最近主动任务仍在继续推进；最新判断：${latestDecision.lastPolicyDecision}`
}

export function resolveWorkspaceSessionBadges(
  session: TemporarySessionRecord,
): WorkspaceSessionBadge[] {
  const badges: WorkspaceSessionBadge[] = []
  const latestAssistantMessage = [...session.messages]
    .reverse()
    .find(message => message.role === 'assistant')

  const deliverySourceLabel = resolveWorkspaceDeliverySourceLabel(latestAssistantMessage?.deliverySource)
  const streamStatusLabel = resolveWorkspaceStreamStatusLabel(latestAssistantMessage?.streamStatus)

  if (deliverySourceLabel) {
    badges.push({
      label: deliverySourceLabel,
      tone: 'success',
    })
  }

  if (streamStatusLabel) {
    badges.push({
      label: streamStatusLabel,
      tone: latestAssistantMessage?.streamStatus === 'failed' ? 'danger' : 'warning',
    })
  }

  if (session.sessionDigest) {
    badges.push({
      label: '已摘要',
      tone: 'info',
    })
  }

  return badges.slice(0, 3)
}
