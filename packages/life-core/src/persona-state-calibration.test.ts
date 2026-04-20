import { describe, expect, it } from 'vitest'

import {
  createLifeRecord,
  evaluateLifePersonaStateCalibration,
  resolveNextLifePersonaState,
  updateLifeRecord,
} from './index'

describe('life-core persona state calibration', () => {
  it('keeps repair-window progression conservative across repo sample scenarios', () => {
    const baseRecord = updateLifeRecord(
      createLifeRecord({
        displayName: 'Calibration Life',
        summary: '用于验证关系修复窗口和主动触发源下的人格状态校准。',
      }),
      {
        personaState: {
          mode: 'engaging',
          stability: 'warming',
          reason: '上一轮刚结束普通互动。',
          updatedAt: '2026-04-18T10:00:00.000Z',
        },
      },
    )

    const report = evaluateLifePersonaStateCalibration([
      {
        expectedMode: 'observing',
        expectedStability: 'steady',
        label: 'repair-window-user-thanks-stays-conservative',
        options: {
          relationshipState: {
            lastEventType: 'repair',
            repairPressure: 48,
            stage: 'repairing',
            tensionScore: 57,
          },
        },
        record: baseRecord,
        userMessage: '谢谢你刚刚没有继续追问，我想慢慢聊。',
      },
      {
        expectedMode: 'supporting',
        expectedStability: 'steady',
        label: 'repair-window-support-request-keeps-supporting',
        options: {
          relationshipState: {
            lastEventType: 'repair',
            repairPressure: 46,
            stage: 'repairing',
            tensionScore: 58,
          },
        },
        record: baseRecord,
        userMessage: '我还是有点难过，但想慢慢和你说。',
      },
      {
        expectedMode: 'supporting',
        expectedStability: 'strained',
        label: 'repair-window-memory-follow-up-does-not-over-warm',
        options: {
          proactiveContext: {
            source: 'follow-up',
            trigger: 'memory-follow-up',
            urgency: 'high',
          },
          relationshipState: {
            lastEventType: 'repair',
            repairPressure: 55,
            stage: 'repairing',
            tensionScore: 64,
          },
        },
        record: baseRecord,
        userMessage: '我想跟进昨天那件还没说完的事。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'steady',
        label: 'repair-window-session-reopen-stays-light',
        options: {
          proactiveContext: {
            source: 'scheduled',
            trigger: 'session-reopen',
            urgency: 'low',
          },
          relationshipState: {
            lastEventType: 'repair',
            repairPressure: 44,
            stage: 'repairing',
            tensionScore: 54,
          },
        },
        record: baseRecord,
        userMessage: '页面恢复后重新试着接上。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'warming',
        label: 'digest-follow-up-warm-relationship-stays-low-pressure',
        options: {
          proactiveContext: {
            source: 'follow-up',
            trigger: 'digest-follow-up',
            urgency: 'medium',
          },
          relationshipState: {
            lastEventType: 'bonding',
            repairPressure: 8,
            stage: 'close',
            tensionScore: 14,
          },
        },
        record: baseRecord,
        userMessage: '继续承接上次那句要不要先和主管同步。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'steady',
        label: 'scheduled-check-in-neutral-relationship-stays-light',
        options: {
          proactiveContext: {
            source: 'scheduled',
            trigger: 'scheduled-check-in',
            urgency: 'low',
          },
          relationshipState: {
            lastEventType: 'warming',
            repairPressure: 6,
            stage: 'familiar',
            tensionScore: 12,
          },
        },
        record: baseRecord,
        userMessage: '晚上固定时间问候一下近况。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'strained',
        label: 'repair-window-scheduled-check-in-high-urgency-still-stays-light',
        options: {
          proactiveContext: {
            source: 'scheduled',
            trigger: 'scheduled-check-in',
            urgency: 'high',
          },
          relationshipState: {
            lastEventType: 'repair',
            repairPressure: 58,
            stage: 'repairing',
            tensionScore: 62,
          },
        },
        record: baseRecord,
        userMessage: '固定时段需要再确认一下你最近怎么样。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'warming',
        label: 'scheduled-check-in-close-relationship-still-stays-light',
        options: {
          proactiveContext: {
            source: 'scheduled',
            trigger: 'scheduled-check-in',
            urgency: 'low',
          },
          relationshipState: {
            lastEventType: 'bonding',
            repairPressure: 4,
            stage: 'close',
            tensionScore: 8,
          },
        },
        record: baseRecord,
        userMessage: '晚安，来做个轻量问候。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'warming',
        label: 'scheduled-check-in-high-priority-close-relationship-still-stays-light',
        options: {
          proactiveContext: {
            source: 'follow-up',
            trigger: 'scheduled-check-in',
            urgency: 'high',
          },
          relationshipState: {
            lastEventType: 'bonding',
            repairPressure: 5,
            stage: 'close',
            tensionScore: 10,
          },
        },
        record: baseRecord,
        userMessage: '这次问候优先级更高，但仍只轻轻确认一下你的近况。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'warming',
        label: 'timeline-check-in-close-relationship-stays-restrained',
        options: {
          proactiveContext: {
            source: 'scheduled',
            trigger: 'timeline-check-in',
            urgency: 'low',
          },
          relationshipState: {
            lastEventType: 'bonding',
            repairPressure: 6,
            stage: 'close',
            tensionScore: 12,
          },
        },
        record: baseRecord,
        userMessage: '今天刚好是一年前你第一次主动讲那次周会焦虑。',
      },
      {
        expectedMode: 'engaging',
        expectedStability: 'warming',
        label: 'memory-follow-up-warm-relationship-reconnects-naturally',
        options: {
          proactiveContext: {
            source: 'follow-up',
            trigger: 'memory-follow-up',
            urgency: 'low',
          },
          relationshipState: {
            lastEventType: 'bonding',
            repairPressure: 4,
            stage: 'close',
            tensionScore: 10,
          },
        },
        record: baseRecord,
        userMessage: '想接着上次提到的那件小事，轻轻问一句近况。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'steady',
        label: 'cold-start-defaults-to-low-commitment-contact',
        options: {
          proactiveContext: {
            source: 'scheduled',
            trigger: 'cold-start',
            urgency: 'low',
          },
          relationshipState: {
            lastEventType: null,
            repairPressure: 0,
            stage: 'stranger',
            tensionScore: 0,
          },
        },
        record: baseRecord,
        userMessage: '第一次主动开场，先试着轻轻打招呼。',
      },
      {
        expectedMode: 'observing',
        expectedStability: 'strained',
        label: 'high-pressure-session-reopen-does-not-fake-support',
        options: {
          proactiveContext: {
            source: 'scheduled',
            trigger: 'session-reopen',
            urgency: 'high',
          },
          relationshipState: {
            lastEventType: 'conflict',
            repairPressure: 60,
            stage: 'strained',
            tensionScore: 74,
          },
        },
        record: baseRecord,
        userMessage: '页面重新打开后，想谨慎地试探一下是否还能接上。',
      },
    ])

    expect(report.totalCount).toBe(13)
    expect(report.mismatchCount).toBe(0)
    expect(report.accuracy).toBe(100)
  })

  it('prevents repair-window gratitude from being misclassified as warming', () => {
    const record = createLifeRecord({
      displayName: 'Repair Guard',
      summary: '用于验证修复窗口中的轻微暖信号不会误判为升温。',
    })

    const nextState = resolveNextLifePersonaState(record, '谢谢你，我想继续慢慢说。', {
      relationshipState: {
        lastEventType: 'repair',
        repairPressure: 47,
        stage: 'repairing',
        tensionScore: 56,
      },
    })

    expect(nextState.mode).toBe('observing')
    expect(nextState.stability).toBe('steady')
  })
})
