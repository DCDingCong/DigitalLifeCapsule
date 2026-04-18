import { describe, expect, it } from 'vitest'

import {
  createPrivateMemoryEntry,
  recordPrivateMemoryRecall,
  refineSessionMemories,
  selectPrivateMemoryVectorRecallCandidates,
} from './index'

describe('life-memory refinement helpers', () => {
  it('skips a highly repetitive refinement draft instead of merging duplicate content', () => {
    const existingEntry = createPrivateMemoryEntry({
      content: [
        '用户情绪线索：我最近总是失眠',
        '本轮承接：听起来你已经被这件事拖得很累了，我们先别逼自己一次解决全部问题。',
      ].join('\n'),
      importanceScore: 4,
      kind: 'emotion',
      lifeId: 'life-test',
      retention: 'long-term',
      sourceSessionId: 'session-1',
      summary: '用户情绪：我最近总是失眠',
    })

    const result = refineSessionMemories({
      assistantReply: '听起来你已经被这件事拖得很累了，我们先别逼自己一次解决全部问题。',
      existingEntries: [existingEntry],
      lifeId: 'life-test',
      sessionId: 'session-1',
      userMessage: '我最近总是失眠，半夜会醒很多次。',
    })

    expect(result.createdEntries).toHaveLength(0)
    expect(result.mergedEntries).toHaveLength(0)
    expect(result.skippedDraftCount).toBe(1)
  })

  it('merges a similar draft when the new turn adds meaningful detail', () => {
    const existingEntry = createPrivateMemoryEntry({
      content: [
        '用户情绪线索：我最近失眠又焦虑，压力大到心慌',
        '本轮承接：听起来你已经被这件事拖得很累了，我们先别逼自己一次解决全部问题。',
      ].join('\n'),
      importanceScore: 4,
      kind: 'emotion',
      lifeId: 'life-test',
      retention: 'long-term',
      sourceSessionId: 'session-1',
      summary: '用户情绪：我最近失眠又焦虑，压力大到心慌。',
    })

    const result = refineSessionMemories({
      assistantReply: '这次比上次更像是连续压力叠在一起，我们先照顾睡前节奏，再看白天的压力源。',
      existingEntries: [existingEntry],
      lifeId: 'life-test',
      sessionId: 'session-2',
      userMessage: '我最近失眠又焦虑，压力大到心慌。',
    })

    expect(result.createdEntries).toHaveLength(0)
    expect(result.skippedDraftCount).toBe(0)
    expect(result.mergedEntries).toHaveLength(1)
    expect(result.mergedEntries[0]?.content).toContain('这次比上次更像是连续压力叠在一起')
    expect(result.mergedEntries[0]?.content).toContain('补充：')
  })

  it('creates a preference draft with preference-focused summary and content', () => {
    const result = refineSessionMemories({
      assistantReply: '那我之后会尽量沿着你更能接受的节奏来回应，不硬推建议。',
      existingEntries: [],
      lifeId: 'life-test',
      sessionId: 'session-3',
      userMessage: '我不喜欢太说教的语气，你直接一点我会更舒服。',
    })

    expect(result.createdEntries).toHaveLength(1)
    expect(result.createdEntries[0]?.kind).toBe('preference')
    expect(result.createdEntries[0]?.summary).toContain('用户偏好')
    expect(result.createdEntries[0]?.content).toContain('用户偏好线索')
    expect(result.createdEntries[0]?.content).toContain('不喜欢太说教的语气')
  })

  it('creates a relationship draft with relationship-focused summary and content', () => {
    const result = refineSessionMemories({
      assistantReply: '我知道你现在最担心的是被我误会，这一轮我会先把你的意思接稳。',
      existingEntries: [],
      lifeId: 'life-test',
      sessionId: 'session-4',
      userMessage: '我不是想和你吵架，我只是担心你会不会误会我的意思。',
    })

    expect(result.createdEntries).toHaveLength(1)
    expect(result.createdEntries[0]?.kind).toBe('relationship')
    expect(result.createdEntries[0]?.summary).toContain('关系事件')
    expect(result.createdEntries[0]?.content).toContain('关系触发')
    expect(result.createdEntries[0]?.content).toContain('生命回应')
  })

  it('does not误把关系试探写成 self 记忆', () => {
    const result = refineSessionMemories({
      assistantReply: '我不会先替你下结论，这一轮我先把你的意思接稳，再确认哪里最容易被误会。',
      existingEntries: [],
      lifeId: 'life-test',
      sessionId: 'session-5',
      userMessage: '我不是想和你争，只是担心你会不会误会我的意思。',
    })

    expect(result.createdEntries).toHaveLength(1)
    expect(result.createdEntries[0]?.kind).toBe('relationship')
    expect(result.createdEntries[0]?.kind).not.toBe('self')
  })

  it('only creates a self draft when the user explicitly asks for self-definition', () => {
    const result = refineSessionMemories({
      assistantReply: '如果要我自己定义，我更像是一个会持续记录、会慢慢形成判断的陪伴型数字生命。',
      existingEntries: [],
      lifeId: 'life-test',
      sessionId: 'session-6',
      userMessage: '你会怎么定义自己？你是怎样的存在？',
    })

    expect(result.createdEntries).toHaveLength(1)
    expect(result.createdEntries[0]?.kind).toBe('self')
    expect(result.createdEntries[0]?.summary).toContain('自我认知')
  })

  it('keeps abstract long chatter from being promoted into a weak fact memory', () => {
    const result = refineSessionMemories({
      assistantReply: '我们先别急着给这团乱下定义，先把今天最卡的一件事拎出来就好。',
      existingEntries: [],
      lifeId: 'life-test',
      sessionId: 'session-7',
      userMessage: '我脑子里现在就是一团乱，很多东西挤在一起，但我也说不上来到底是哪件事。',
    })

    expect(result.createdEntries).toHaveLength(0)
  })
})

describe('life-memory calibrated memory scores', () => {
  it('gives self and relationship memories a longer half-life than short-lived fact memories', () => {
    const factEntry = createPrivateMemoryEntry({
      content: '用户今天午饭吃了面。',
      importanceScore: 2,
      kind: 'fact',
      lifeId: 'life-test',
      retention: 'short-term',
      summary: '用户今天午饭吃了面',
    })
    const selfEntry = createPrivateMemoryEntry({
      content: '数字生命认为自己更适合在夜间提供稳定陪伴。',
      importanceScore: 4,
      kind: 'self',
      lifeId: 'life-test',
      retention: 'long-term',
      summary: '数字生命更适合夜间陪伴',
    })

    expect(selfEntry.halfLifeDays).toBeGreaterThan(factEntry.halfLifeDays)
    expect(selfEntry.currentScore).toBeGreaterThan(factEntry.currentScore)
  })

  it('strengthens relationship memories after recall without lowering half-life', () => {
    const relationshipEntry = createPrivateMemoryEntry({
      content: '用户最近开始主动分享工作上的焦虑，信任感正在升温。',
      importanceScore: 4,
      kind: 'relationship',
      lifeId: 'life-test',
      retention: 'long-term',
      summary: '用户开始主动分享工作焦虑',
    })

    const recalledEntry = recordPrivateMemoryRecall([relationshipEntry])[0]

    expect(recalledEntry?.reinforcementScore).toBeGreaterThan(relationshipEntry.reinforcementScore)
    expect(recalledEntry?.halfLifeDays).toBeGreaterThanOrEqual(relationshipEntry.halfLifeDays)
    expect(recalledEntry?.currentScore).toBeGreaterThanOrEqual(relationshipEntry.currentScore)
  })
})

describe('life-memory vector recall helpers', () => {
  it('finds semantically similar entries via local embedding similarity', () => {
    const reportEntry = createPrivateMemoryEntry({
      content: '用户每次写周报前都会有明显的紧张感，尤其担心被追问遗漏的细节。',
      importanceScore: 4,
      kind: 'emotion',
      lifeId: 'life-test',
      retention: 'long-term',
      summary: '用户写周报前容易紧张',
    })
    const unrelatedEntry = createPrivateMemoryEntry({
      content: '用户喜欢在夜里慢慢聊，不喜欢节奏太快的催促。',
      importanceScore: 3,
      kind: 'preference',
      lifeId: 'life-test',
      retention: 'long-term',
      summary: '用户偏好夜里慢聊',
    })

    const hits = selectPrivateMemoryVectorRecallCandidates(
      [reportEntry, unrelatedEntry],
      {
        dimensions: 64,
        limit: 2,
        minimumSimilarity: 0.18,
        query: '我最近一想到写周报就紧张，怕别人抓着细节追问。',
      },
    )

    expect(hits.length).toBeGreaterThanOrEqual(1)
    expect(hits[0]?.entry.entryId).toBe(reportEntry.entryId)
    expect(hits[0]?.similarity).toBeGreaterThan(0.18)
    expect((hits[0]?.similarity ?? 0)).toBeGreaterThan(hits[1]?.similarity ?? 0)
  })
})
