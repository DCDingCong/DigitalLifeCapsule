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
  const response = await fetch(resolveChatCompletionsUrl(config.baseUrl), {
    body: JSON.stringify({
      messages: buildLifeDraftMessages(trimmedConcept),
      model: config.model,
      stream: false,
      temperature: 0.35,
    }),
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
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

  return parse(LifeDraftAssistantResultSchema, parsedJson)
}

export type { LifeDraftAssistantResult }
