import type {
  LifeRepo,
  ProactiveInteractionTaskRepo,
  TemporarySessionRepo,
  WorkspaceRepo,
} from '@digital-life-capsule/life-core'
import type {
  PrivateMemoryRepo,
} from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRepo,
  RelationshipStateRepo,
} from '@digital-life-capsule/life-relationship'
import type { M1MemoryRecallAuditRecord } from './m1-recall-audit'

import {
  parseLifeRecord,
  parseProactiveInteractionTaskRecord,
  parseTemporarySessionRecord,
  parseWorkspaceRecord,
} from '@digital-life-capsule/life-core'
import {
  parsePrivateMemoryEntry,
} from '@digital-life-capsule/life-memory'
import {
  parseRelationshipEventRecord,
  parseRelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'
import localforage from 'localforage'

import { parseM1MemoryRecallAuditRecord } from './m1-recall-audit'

type LocalForageInstance = ReturnType<typeof localforage.createInstance>

const appStorageName = 'digital-life-capsule'

const lifeRecordStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'life-records',
})

const workspaceRecordStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'workspace-records',
})

const temporarySessionStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'temporary-session-records',
})

const privateMemoryStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'private-memory-records',
})

const relationshipStateStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'relationship-state-records',
})

const relationshipEventStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'relationship-event-records',
})

const proactiveInteractionTaskStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'proactive-interaction-task-records',
})

const recallAuditStorage = localforage.createInstance({
  name: appStorageName,
  storeName: 'memory-recall-audit-records',
})

/**
 * 召回审计仓储接口。
 *
 * Use when:
 * - 需要把正式 RAG / rerank 的结果稳定写入本地审计层
 * - 需要在刷新后继续恢复最近召回日志
 *
 * Returns:
 * - 召回审计记录仓储接口
 */
export interface M1MemoryRecallAuditRepo {
  append: (record: M1MemoryRecallAuditRecord) => Promise<void>
  getAll: () => Promise<M1MemoryRecallAuditRecord[]>
  listByLifeId: (lifeId: string) => Promise<M1MemoryRecallAuditRecord[]>
}

/**
 * 从 localforage 实例中读取并校验全部记录。
 *
 * 使用场景：
 * - 页面初始化时恢复本地持久化记录
 * - 在仓储边界统一完成运行时校验
 *
 * 约束：
 * - 所有存储值都需要通过对应 parser 校验
 *
 * 返回：
 * - 通过校验的记录数组
 */
async function collectValidatedRecords<T>(
  storage: LocalForageInstance,
  parser: (input: unknown) => T,
): Promise<T[]> {
  const records: T[] = []

  await storage.iterate<unknown, void>((value: unknown) => {
    records.push(parser(value))
  })

  return records
}

/**
 * M1 本地仓储集合。
 *
 * 使用场景：
 * - 为单生命工作台提供最小可运行的本地持久化能力
 *
 * 返回：
 * - 已按领域对象拆分的仓储接口
 */
export interface M1LocalRepos {
  lifeRepo: LifeRepo
  proactiveTaskRepo: ProactiveInteractionTaskRepo
  recallAuditRepo: M1MemoryRecallAuditRepo
  workspaceRepo: WorkspaceRepo
  sessionRepo: TemporarySessionRepo
  privateMemoryRepo: PrivateMemoryRepo
  relationshipStateRepo: RelationshipStateRepo
  relationshipEventRepo: RelationshipEventRepo
}

/**
 * 创建 M1 阶段使用的 localforage 仓储实现。
 *
 * 使用场景：
 * - 在 `life-web` 中快速落地单生命闭环
 * - 保持页面层与具体存储实现解耦
 *
 * 返回：
 * - `M1LocalRepos`
 */
export function createM1LocalRepos(): M1LocalRepos {
  return {
    lifeRepo: {
      async getAll() {
        return collectValidatedRecords(lifeRecordStorage, parseLifeRecord)
      },
      async getById(lifeId) {
        const record = await lifeRecordStorage.getItem<unknown>(lifeId)
        return record ? parseLifeRecord(record) : null
      },
      async upsert(record) {
        await lifeRecordStorage.setItem(record.lifeId, record)
      },
    },
    proactiveTaskRepo: {
      async getAll() {
        return collectValidatedRecords(
          proactiveInteractionTaskStorage,
          parseProactiveInteractionTaskRecord,
        )
      },
      async getById(taskId) {
        const record = await proactiveInteractionTaskStorage.getItem<unknown>(taskId)
        return record ? parseProactiveInteractionTaskRecord(record) : null
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(
          proactiveInteractionTaskStorage,
          parseProactiveInteractionTaskRecord,
        )
        return records.filter(record => record.lifeId === lifeId)
      },
      async remove(taskId) {
        await proactiveInteractionTaskStorage.removeItem(taskId)
      },
      async upsert(record) {
        await proactiveInteractionTaskStorage.setItem(record.taskId, record)
      },
    },
    recallAuditRepo: {
      async append(record) {
        await recallAuditStorage.setItem(record.auditId, record)
      },
      async getAll() {
        return collectValidatedRecords(recallAuditStorage, parseM1MemoryRecallAuditRecord)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(recallAuditStorage, parseM1MemoryRecallAuditRecord)
        return records.filter(record => record.lifeId === lifeId)
      },
    },
    workspaceRepo: {
      async getAll() {
        return collectValidatedRecords(workspaceRecordStorage, parseWorkspaceRecord)
      },
      async getById(workspaceId) {
        const record = await workspaceRecordStorage.getItem<unknown>(workspaceId)
        return record ? parseWorkspaceRecord(record) : null
      },
      async getByLifeId(lifeId) {
        const records = await collectValidatedRecords(workspaceRecordStorage, parseWorkspaceRecord)
        return records.find(record => record.lifeId === lifeId) ?? null
      },
      async upsert(record) {
        await workspaceRecordStorage.setItem(record.workspaceId, record)
      },
    },
    sessionRepo: {
      async getAll() {
        return collectValidatedRecords(temporarySessionStorage, parseTemporarySessionRecord)
      },
      async getById(sessionId) {
        const record = await temporarySessionStorage.getItem<unknown>(sessionId)
        return record ? parseTemporarySessionRecord(record) : null
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(temporarySessionStorage, parseTemporarySessionRecord)
        return records.filter(record => record.lifeId === lifeId)
      },
      async remove(sessionId) {
        await temporarySessionStorage.removeItem(sessionId)
      },
      async upsert(record) {
        await temporarySessionStorage.setItem(record.sessionId, record)
      },
    },
    privateMemoryRepo: {
      async getAll() {
        return collectValidatedRecords(privateMemoryStorage, parsePrivateMemoryEntry)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(privateMemoryStorage, parsePrivateMemoryEntry)
        return records.filter(record => record.lifeId === lifeId)
      },
      async append(entry) {
        await privateMemoryStorage.setItem(entry.entryId, entry)
      },
      async upsert(entry) {
        await privateMemoryStorage.setItem(entry.entryId, entry)
      },
    },
    relationshipStateRepo: {
      async getAll() {
        return collectValidatedRecords(relationshipStateStorage, parseRelationshipStateRecord)
      },
      async getByLifeId(lifeId) {
        const records = await collectValidatedRecords(relationshipStateStorage, parseRelationshipStateRecord)
        return records.find(record => record.lifeId === lifeId) ?? null
      },
      async upsert(record) {
        await relationshipStateStorage.setItem(record.relationshipStateId, record)
      },
    },
    relationshipEventRepo: {
      async append(record) {
        await relationshipEventStorage.setItem(record.eventId, record)
      },
      async getAll() {
        return collectValidatedRecords(relationshipEventStorage, parseRelationshipEventRecord)
      },
      async listByLifeId(lifeId) {
        const records = await collectValidatedRecords(relationshipEventStorage, parseRelationshipEventRecord)
        return records.filter(record => record.lifeId === lifeId)
      },
    },
  }
}
