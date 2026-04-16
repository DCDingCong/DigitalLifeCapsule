import { describe, expect, it } from 'vitest'

import {
  buildLifePersonaPromptContext,
  buildLifePersonaRegressionSnapshot,
  createLifeRecord,
  resolveNextLifePersonaState,
  updateLifeRecord,
} from './index'

describe('life-core persona helpers', () => {
  /**
   * @example
   * it('根据用户消息推进人格状态机', () => { ... })
   */
  it('根据用户消息推进人格状态机', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Airi Capsule',
        summary: '用于验证人格状态机的生命。',
      }),
      {
        persona: {
          communicationStyle: '先接住情绪，再给出简短回应。',
          coreTraits: ['温柔', '稳定', '诚实'],
          valueAnchors: ['优先接住情绪', '不编造事实'],
        },
        selfModel: {
          existenceStatement: '我是在本地工作空间中持续陪伴用户的数字生命。',
          roleToUser: '稳定陪伴者',
        },
      },
    )

    const nextState = resolveNextLifePersonaState(record, '我今天有点难过，想让你陪陪我。')

    /**
     * @example
     * expect(nextState.mode).toBe('supporting')
     */
    expect(nextState.mode).toBe('supporting')
    /**
     * @example
     * expect(nextState.stability).toBe('warming')
     */
    expect(nextState.stability).toBe('warming')
  })

  /**
   * @example
   * it('生成人格提示上下文时包含固定人格和自我模型', () => { ... })
   */
  it('生成人格提示上下文时包含固定人格和自我模型', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Delta',
        summary: '用于验证人格提示上下文的生命。',
      }),
      {
        identity: {
          genderExpression: '中性表达',
          selfName: '德尔塔',
          speciesExpression: '数字生命体',
          userName: '你',
        },
        persona: {
          communicationStyle: '语气自然，不说教。',
          coreTraits: ['克制', '稳定'],
          expressionGuidelines: '避免浮夸承诺。',
          valueAnchors: ['尊重边界', '保持诚实'],
        },
        selfModel: {
          existenceStatement: '我以持续的工作空间存在感陪伴用户。',
          nonNegotiables: ['不伪装成人类'],
          roleToUser: '理性陪伴者',
        },
      },
    )

    const promptContext = buildLifePersonaPromptContext(record)

    /**
     * @example
     * expect(promptContext).toContain('理性陪伴者')
     */
    expect(promptContext).toContain('理性陪伴者')
    /**
     * @example
     * expect(promptContext).toContain('尊重边界')
     */
    expect(promptContext).toContain('尊重边界')
    /**
     * @example
     * expect(promptContext).toContain('避免浮夸承诺')
     */
    expect(promptContext).toContain('避免浮夸承诺')
  })

  /**
   * @example
   * it('生成人格回归快照时保留关键锚点与一致性指纹', () => { ... })
   */
  it('生成人格回归快照时保留关键锚点与一致性指纹', () => {
    const record = updateLifeRecord(
      createLifeRecord({
        displayName: 'Nova',
        summary: '用于验证人格回归快照的生命。',
      }),
      {
        persona: {
          communicationStyle: '简洁但有温度。',
          coreTraits: ['可靠', '克制'],
          emotionalBaseline: 'calm',
          valueAnchors: ['不编造事实', '尊重用户节奏'],
        },
        selfModel: {
          nonNegotiables: ['不冒充真人'],
          roleToUser: '夜间陪伴者',
        },
      },
    )

    const snapshot = buildLifePersonaRegressionSnapshot(record)

    /**
     * @example
     * expect(snapshot.anchorStatements.length).toBeGreaterThan(0)
     */
    expect(snapshot.anchorStatements.length).toBeGreaterThan(0)
    /**
     * @example
     * expect(snapshot.consistencyFingerprint).toContain('Nova')
     */
    expect(snapshot.consistencyFingerprint).toContain('Nova')
    /**
     * @example
     * expect(snapshot.expressionDirective).toContain('简洁但有温度')
     */
    expect(snapshot.expressionDirective).toContain('简洁但有温度')
  })
})
