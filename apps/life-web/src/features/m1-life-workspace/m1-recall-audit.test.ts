import { describe, expect, it } from 'vitest'

import {
  createM1MemoryRecallAuditRecord,
  parseM1MemoryRecallAuditRecord,
} from './m1-recall-audit'

describe('m1-recall-audit', () => {
  it('creates and parses persistent recall audit records', () => {
    const record = createM1MemoryRecallAuditRecord({
      lifeId: 'life-a',
      report: {
        embeddingModel: 'doubao-embedding',
        embeddingSource: 'external',
        fallbackUsed: false,
        finalCandidateCount: 2,
        generatedAt: '2026-04-17T08:00:00.000Z',
        mergedPoolSize: 4,
        notes: ['正式向量召回已启用。'],
        query: '我最近又开始担心周会了。',
        rerankLimit: 8,
        retrievedSource: 'hybrid',
        retrievedTerms: ['周会', '担心'],
        scalarPoolSize: 2,
        topEntries: [
          {
            currentScore: 6.4,
            entryId: 'entry-1',
            finalScore: 7.8,
            kindBoost: 0.5,
            keywordBoost: 0.8,
            matchedKeywords: ['周会'],
            rerankScore: 7.2,
            retrievalCount: 3,
            retrievalSource: 'hybrid',
            summary: '用户最近对周会持续焦虑',
            temporalRelevance: 0.7,
            vectorSimilarity: 0.41,
          },
        ],
        vectorEnabled: true,
        vectorPoolSize: 3,
      },
      sessionId: 'session-a',
      trigger: 'reply',
    })

    const reparsed = parseM1MemoryRecallAuditRecord(record)

    expect(reparsed.lifeId).toBe('life-a')
    expect(reparsed.trigger).toBe('reply')
    expect(reparsed.report.embeddingSource).toBe('external')
    expect(reparsed.report.topEntries[0]?.retrievalSource).toBe('hybrid')
  })
})
