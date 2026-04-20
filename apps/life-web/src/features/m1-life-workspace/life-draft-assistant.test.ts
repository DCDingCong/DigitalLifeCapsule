import { createLifeWorkspaceBundle } from '@digital-life-capsule/life-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { generateLifeDraftFromConcept } from './life-draft-assistant'

vi.mock('./m1-model-config', () => ({
  readM1ModelConfig: () => ({
    apiKey: 'test-key',
    baseUrl: 'https://example.test/v1',
    model: 'test-model',
    temperature: 0.7,
    transport: 'direct',
  }),
}))

describe('life draft assistant', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('normalizes incomplete ai draft payloads into a usable form result', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [
        {
          message: {
            content: JSON.stringify({
              displayName: '夜航',
              identity: {
                selfName: '夜航',
              },
              persona: {
                coreTraits: '冷静，稳定，克制',
              },
              selfModel: {},
            }),
          },
        },
      ],
    }), {
      headers: {
        'Content-Type': 'application/json',
      },
      status: 200,
    })) as typeof fetch

    const result = await generateLifeDraftFromConcept('我想要一个夜里能陪我整理情绪的数字生命')

    expect(result.displayName).toBe('夜航')
    expect(result.summary).toBe('夜航的角色草稿')
    expect(result.identity.selfName).toBe('夜航')
    expect(result.identity.userName).toBe('用户')
    expect(result.persona.communicationStyle).toBe('自然、克制、真诚地回应用户。')
    expect(result.persona.coreTraits).toEqual(['冷静', '稳定', '克制'])
    expect(result.persona.valueAnchors).toEqual(['尊重边界', '保持诚实', '先理解再回应'])
    expect(result.selfModel.roleToUser).toBe('陪伴用户的数字生命')
    expect(result.selfModel.existenceStatement).toContain('夜航')
  })

  it('lets normalized ai drafts pass the real create-life bundle path', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [
        {
          message: {
            content: JSON.stringify({
              identity: {
                selfName: '晚潮',
              },
              persona: {
                valueAnchors: ['真诚', '边界'],
              },
            }),
          },
        },
      ],
    }), {
      headers: {
        'Content-Type': 'application/json',
      },
      status: 200,
    })) as typeof fetch

    const draft = await generateLifeDraftFromConcept('一个夜里比较安静的数字生命')
    const bundle = createLifeWorkspaceBundle({
      displayName: draft.displayName,
      identity: draft.identity,
      persona: draft.persona,
      selfModel: draft.selfModel,
      summary: draft.summary,
    })

    expect(bundle.life.displayName).toBe(draft.displayName)
    expect(bundle.life.summary).toBe(draft.summary)
    expect(bundle.life.identity.selfName).toBe(draft.identity.selfName)
    expect(bundle.life.persona.communicationStyle).toBeTruthy()
    expect(bundle.life.selfModel.roleToUser).toBeTruthy()
  })

  it('throws a readable error when ai returns invalid json content', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [
        {
          message: {
            content: 'not-json',
          },
        },
      ],
    }), {
      headers: {
        'Content-Type': 'application/json',
      },
      status: 200,
    })) as typeof fetch

    await expect(generateLifeDraftFromConcept('随便生成一个角色'))
      .rejects
      .toThrow('AI 返回内容不是合法 JSON，暂时无法自动填入。')
  })
})
