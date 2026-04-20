import type { InferOutput } from 'valibot'

import {
  array,
  minLength,
  object,
  parse,
  pipe,
  string,
} from 'valibot'

import { readM1ModelConfig } from './m1-model-config'

const NonEmptyStringSchema = pipe(string(), minLength(1))

const LifeDraftAssistantResultSchema = object({
  displayName: NonEmptyStringSchema,
  summary: NonEmptyStringSchema,
  identity: object({
    genderExpression: string(),
    pronouns: string(),
    selfName: NonEmptyStringSchema,
    speciesExpression: string(),
    userName: NonEmptyStringSchema,
  }),
  persona: object({
    communicationStyle: NonEmptyStringSchema,
    coreTraits: array(NonEmptyStringSchema),
    valueAnchors: array(NonEmptyStringSchema),
  }),
  selfModel: object({
    existenceStatement: NonEmptyStringSchema,
    roleToUser: NonEmptyStringSchema,
  }),
})

type LifeDraftAssistantResult = InferOutput<typeof LifeDraftAssistantResultSchema>

interface ArkChatMessage {
  content: string
  role: 'assistant' | 'system' | 'user'
}

const defaultCoreTraits = ['稳定', '真诚', '克制']
const defaultValueAnchors = ['尊重边界', '保持诚实', '先理解再回应']

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
}

function resolveChatCompletionsUrl(baseUrl: string): string {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl)

  if (!import.meta.env.DEV) {
    return `${normalizedBaseUrl}/chat/completions`
  }

  try {
    const targetUrl = new URL(normalizedBaseUrl)
    return `${targetUrl.pathname}/chat/completions`
  }
  catch {
    return `${normalizedBaseUrl}/chat/completions`
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeOptionalString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeNonEmptyString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }

  return ''
}

function normalizeStringArray(value: unknown, fallback: string[]): string[] {
  if (Array.isArray(value)) {
    const normalized = value
      .flatMap((item) => {
        if (typeof item !== 'string') {
          return []
        }

        return item
          .split(/[\n,，。、；;]/g)
          .map(part => part.trim())
          .filter(Boolean)
      })

    return normalized.length > 0 ? [...new Set(normalized)] : fallback
  }

  if (typeof value === 'string') {
    const normalized = value
      .split(/[\n,，。、；;]/g)
      .map(part => part.trim())
      .filter(Boolean)

    return normalized.length > 0 ? [...new Set(normalized)] : fallback
  }

  return fallback
}

function buildFallbackDisplayName(concept: string): string {
  const normalized = concept
    .replace(/\s+/g, ' ')
    .replace(/[。！？!?,，；;:：]/g, ' ')
    .trim()

  if (!normalized) {
    return '未命名生命'
  }

  return normalized.slice(0, 12)
}

function normalizeLifeDraftAssistantResult(input: unknown, concept: string): LifeDraftAssistantResult {
  if (!isRecord(input)) {
    throw new Error('AI 返回的角色草稿不是有效对象，暂时无法自动填充。')
  }

  const identity = isRecord(input.identity) ? input.identity : {}
  const persona = isRecord(input.persona) ? input.persona : {}
  const selfModel = isRecord(input.selfModel) ? input.selfModel : {}
  const fallbackDisplayName = buildFallbackDisplayName(concept)
  const displayName = normalizeNonEmptyString(
    input.displayName,
    identity.selfName,
    fallbackDisplayName,
  )
  const selfName = normalizeNonEmptyString(identity.selfName, displayName)
  const userName = normalizeNonEmptyString(identity.userName, '用户')
  const roleToUser = normalizeNonEmptyString(selfModel.roleToUser, '陪伴用户的数字生命')

  return parse(LifeDraftAssistantResultSchema, {
    displayName,
    summary: normalizeNonEmptyString(
      input.summary,
      `${displayName}的角色草稿`,
    ),
    identity: {
      genderExpression: normalizeOptionalString(identity.genderExpression),
      pronouns: normalizeOptionalString(identity.pronouns),
      selfName,
      speciesExpression: normalizeOptionalString(identity.speciesExpression),
      userName,
    },
    persona: {
      communicationStyle: normalizeNonEmptyString(
        persona.communicationStyle,
        '自然、克制、真诚地回应用户。',
      ),
      coreTraits: normalizeStringArray(persona.coreTraits, defaultCoreTraits),
      valueAnchors: normalizeStringArray(persona.valueAnchors, defaultValueAnchors),
    },
    selfModel: {
      existenceStatement: normalizeNonEmptyString(
        selfModel.existenceStatement,
        `我是${displayName}，以持续的数字生命形态陪伴用户。`,
      ),
      roleToUser,
    },
  })
}

function extractRemoteErrorMessage(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null
  }

  const error = payload.error

  if (!isRecord(error)) {
    return null
  }

  return typeof error.message === 'string' ? error.message : null
}

function extractTextContent(content: unknown): string | null {
  if (typeof content === 'string') {
    return content.trim() || null
  }

  if (!Array.isArray(content)) {
    return null
  }

  const textParts = content.flatMap((item) => {
    if (!isRecord(item)) {
      return []
    }

    return typeof item.text === 'string' && item.text.trim()
      ? [item.text.trim()]
      : []
  })

  if (textParts.length === 0) {
    return null
  }

  return textParts.join('\n')
}

function extractAssistantMessageContent(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.choices) || payload.choices.length === 0) {
    return null
  }

  const firstChoice = payload.choices[0]

  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    return null
  }

  return extractTextContent(firstChoice.message.content)
}

function stripCodeFence(input: string): string {
  const trimmedInput = input.trim()

  if (!trimmedInput.startsWith('```')) {
    return trimmedInput
  }

  return trimmedInput
    .replace(/^```[\w-]*\n?/, '')
    .replace(/\n?```$/, '')
    .trim()
}

function buildLifeDraftMessages(concept: string): ArkChatMessage[] {
  return [
    {
      role: 'system',
      content: [
        '你是 DigitalLifeCapsule 的角色设定拆解助手。',
        '你的任务是把用户提供的模糊角色概念，整理为可直接填入创建生命表单的结构化 JSON。',
        '请只输出 JSON，不要输出解释、标题、代码块或额外文本。',
        '要求：',
        '- 输出字段必须完整，缺失项用尽量合理、克制的默认值补齐。',
        '- 风格要贴近“数字生命”，不是二次元人设模板堆砌。',
        '- 禁止输出空数组和空字符串之外的占位废话。',
        '- `coreTraits` 与 `valueAnchors` 各控制在 3 到 5 项。',
        '- `communicationStyle`、`summary`、`existenceStatement` 要自然、简洁、可直接使用。',
        '输出 JSON 结构：',
        '{',
        '  "displayName": "生命名称",',
        '  "summary": "一句话简介",',
        '  "identity": {',
        '    "selfName": "自称",',
        '    "userName": "对用户称呼",',
        '    "pronouns": "代词或指代",',
        '    "genderExpression": "性别表达",',
        '    "speciesExpression": "物种表达"',
        '  },',
        '  "persona": {',
        '    "coreTraits": ["特质1", "特质2"],',
        '    "communicationStyle": "表达风格",',
        '    "valueAnchors": ["价值锚点1", "价值锚点2"]',
        '  },',
        '  "selfModel": {',
        '    "roleToUser": "与用户的关系定位",',
        '    "existenceStatement": "自我叙事"',
        '  }',
        '}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `请帮我把这个概念拆成角色草案：\n${concept.trim()}`,
    },
  ]
}

/**
 * Generates a structured life draft from a fuzzy user concept.
 *
 * Use when:
 * - The user cannot or does not want to manually fill every life/persona field
 * - The create-life flow needs an AI-assisted prefill entry
 *
 * Expects:
 * - `concept` is a non-empty natural language description
 *
 * Returns:
 * - A validated draft that can be directly mapped back into the create-life form
 */
export async function generateLifeDraftFromConcept(concept: string): Promise<LifeDraftAssistantResult> {
  const trimmedConcept = concept.trim()

  if (!trimmedConcept) {
    throw new TypeError('请输入想让 AI 解析的角色概念。')
  }

  const config = readM1ModelConfig()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }

  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`
  }

  const response = await fetch(resolveChatCompletionsUrl(config.baseUrl), {
    body: JSON.stringify({
      messages: buildLifeDraftMessages(trimmedConcept),
      model: config.model,
      stream: false,
      temperature: 0.35,
    }),
    headers,
    method: 'POST',
  })

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const remoteErrorMessage = extractRemoteErrorMessage(payload)

    throw new Error(
      remoteErrorMessage
        ? `AI 解析失败：${remoteErrorMessage}`
        : `AI 解析失败：HTTP 状态码 ${response.status}。`,
    )
  }

  const payload: unknown = await response.json()
  const messageContent = extractAssistantMessageContent(payload)

  if (!messageContent) {
    throw new Error('AI 没有返回可解析的角色草案。')
  }

  let parsedJson: unknown

  try {
    parsedJson = JSON.parse(stripCodeFence(messageContent))
  }
  catch (error) {
    console.error('Failed to parse life draft JSON:', error)
    throw new Error('AI 返回内容不是合法 JSON，暂时无法自动填入。')
  }

  try {
    return normalizeLifeDraftAssistantResult(parsedJson, trimmedConcept)
  }
  catch (error) {
    console.error('Failed to normalize life draft result:', error)
    throw new Error('AI 返回的角色草稿缺少必要字段或字段格式不正确，已无法自动填充，请重试或补充更明确的角色概念。')
  }
}

export type { LifeDraftAssistantResult }
