export const emotionalBaselineOptions = [
  { label: '温暖', value: 'warm' },
  { label: '冷静', value: 'calm' },
  { label: '活泼', value: 'playful' },
  { label: '谨慎', value: 'guarded' },
  { label: '严肃', value: 'serious' },
] as const

export const proactivityOptions = [
  { label: '低主动', value: 'low' },
  { label: '平衡', value: 'balanced' },
  { label: '高主动', value: 'high' },
] as const

export const boundaryStrengthOptions = [
  { label: '柔和边界', value: 'soft' },
  { label: '平衡边界', value: 'balanced' },
  { label: '明确边界', value: 'firm' },
] as const

export const responseRhythmOptions = [
  { label: '简洁', value: 'concise' },
  { label: '平衡', value: 'balanced' },
  { label: '详细', value: 'detailed' },
] as const

export const proactiveTriggerOptions = [
  { description: '当用户重新回到会话时，允许生命主动衔接。', label: '会话重开', value: 'session-reopen' },
  { description: '当记忆需要回访时，允许生命补充后续。', label: '记忆跟进', value: 'memory-follow-up' },
  { description: '按计划节奏进行轻量 check-in。', label: '定时问候', value: 'scheduled-check-in' },
  { description: '首次进入或冷启动时主动建立上下文。', label: '冷启动承接', value: 'cold-start' },
  { description: '在摘要或 digest 之后触发后续跟进。', label: '摘要跟进', value: 'digest-follow-up' },
  { description: '围绕时间线节点做低压提醒。', label: '时间线关心', value: 'timeline-check-in' },
] as const

export const speechProviderOptions = [
  { label: 'OpenAI Compatible', value: 'openai-compatible' },
] as const

export const speechFormatOptions = [
  { label: 'MP3', value: 'mp3' },
  { label: 'Opus', value: 'opus' },
  { label: 'WAV', value: 'wav' },
] as const
