import type {
  LifeRecord,
  ProactiveInteractionTaskRecord,
  TemporarySessionRecord,
} from '@digital-life-capsule/life-core'
import type { RelationshipStateRecord } from '@digital-life-capsule/life-relationship'

import {
  createTemporarySessionMessage,
  createTemporarySessionRecord,
  updateLifeRecord,
} from '@digital-life-capsule/life-core'

export interface LongWindowSampleMessageInput {
  content: string
  createdAt: string
  role: 'assistant' | 'system' | 'user'
}

export interface LongWindowCalibrationSampleInput {
  governanceSummary?: null | string
  interpretationSummary?: null | string
  lifeId: string
  messages: LongWindowSampleMessageInput[]
  personaState?: LifeRecord['personaState'] | null
  presentationPolicy?: null | string
  proactiveTasks?: ProactiveInteractionTaskRecord[]
  relationshipState?: null | RelationshipStateRecord
  sessionCreatedAt?: string
  sessionDigest?: TemporarySessionRecord['sessionDigest']
  sessionId?: null | string
  timelineLabel: string
}

export interface LongWindowCalibrationSample {
  governanceSummary: null | string
  interpretationSummary: null | string
  lifeId: string
  messages: LongWindowSampleMessageInput[]
  personaState: LifeRecord['personaState'] | null
  presentationPolicy: null | string
  proactiveTasks: ProactiveInteractionTaskRecord[]
  relationshipState: null | RelationshipStateRecord
  session: TemporarySessionRecord
  timelineLabel: string
}

export function attachLongWindowPersonaState(
  life: LifeRecord,
  sample: LongWindowCalibrationSampleInput,
): LifeRecord {
  return sample.personaState
    ? updateLifeRecord(life, {
        personaState: sample.personaState,
      })
    : life
}

export function createLongWindowCalibrationSample(
  input: LongWindowCalibrationSampleInput,
): LongWindowCalibrationSample {
  const session = createTemporarySessionRecord({
    lifeId: input.lifeId,
    workspaceId: `${input.lifeId}-workspace`,
  })

  session.messages = input.messages.map(message => ({
    ...createTemporarySessionMessage({
      content: message.content,
      role: message.role,
    }),
    createdAt: message.createdAt,
  }))

  session.createdAt = input.sessionCreatedAt ?? input.messages[0]?.createdAt ?? session.createdAt
  session.updatedAt = input.messages.at(-1)?.createdAt ?? session.updatedAt
  session.sessionDigest = input.sessionDigest ?? null

  if (input.sessionId) {
    session.sessionId = input.sessionId
  }

  return {
    governanceSummary: input.governanceSummary ?? null,
    interpretationSummary: input.interpretationSummary ?? null,
    lifeId: input.lifeId,
    messages: input.messages,
    personaState: input.personaState ?? null,
    presentationPolicy: input.presentationPolicy ?? null,
    proactiveTasks: input.proactiveTasks ?? [],
    relationshipState: input.relationshipState ?? null,
    session,
    timelineLabel: input.timelineLabel,
  }
}
