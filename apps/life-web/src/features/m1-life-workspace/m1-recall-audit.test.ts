import { describe, expect, it } from 'vitest'

import {
  createM1MemoryRecallAuditRecord,
  parseM1MemoryRecallAuditRecord,
} from './m1-recall-audit'

describe('m1-recall-audit', () => {
  it('creates and parses persistent recall audit records with enhanced rag metrics', () => {
    const record = createM1MemoryRecallAuditRecord({
      lifeId: 'life-a',
      report: {
        embeddingModel: 'doubao-embedding',
        embeddingSource: 'external',
        fallbackUsed: false,
        finalCandidateCount: 2,
        generatedAt: '2026-04-17T08:00:00.000Z',
        keywordCoverage: 1,
        memoryAnchorPoolSize: 4,
        mergedPoolSize: 4,
        notes: ['external embedding enabled'],
        query: 'I am getting anxious about the weekly review again.',
        querySpecificity: 'focused',
        rerankLimit: 8,
        retrievedSource: 'hybrid',
        retrievedTerms: ['weekly review', 'anxious'],
        scalarPoolSize: 2,
        sourceBreakdown: {
          duckdb: 0,
          hybrid: 1,
          memory: 0,
          vector: 0,
        },
        topEntries: [
          {
            currentScore: 6.4,
            entryId: 'entry-1',
            finalScore: 7.8,
            kindBoost: 0.5,
            keywordBoost: 0.8,
            matchedKeywords: ['weekly review'],
            rerankScore: 7.2,
            retrievalCount: 3,
            retrievalSource: 'hybrid',
            summary: 'User keeps feeling anxious before the weekly review.',
            temporalRelevance: 0.7,
            vectorSimilarity: 0.41,
          },
        ],
        topScoreGap: 0.9,
        vectorEnabled: true,
        vectorMinimumSimilarity: 0.22,
        vectorPoolSize: 3,
      },
      sessionId: 'session-a',
      trigger: 'reply',
    })

    const reparsed = parseM1MemoryRecallAuditRecord(record)

    expect(reparsed.lifeId).toBe('life-a')
    expect(reparsed.trigger).toBe('reply')
    expect(reparsed.report.embeddingSource).toBe('external')
    expect(reparsed.report.querySpecificity).toBe('focused')
    expect(reparsed.report.keywordCoverage).toBe(1)
    expect(reparsed.report.sourceBreakdown.hybrid).toBe(1)
    expect(reparsed.report.topEntries[0]?.retrievalSource).toBe('hybrid')
  })
})
