<script setup lang="ts">
import type {
  LifePersonaLongTermReport,
  LifePersonaRegressionTrendReport,
  LifePersonaReplyRegressionRecord,
  LifeRecord,
  ProactiveInteractionTaskRecord,
  WorkspaceRecord,
} from '@digital-life-capsule/life-core'
import type { InteractionGovernanceLongTermReport } from '@digital-life-capsule/life-interaction-governance'
import type { UserInteractionBaseline } from '@digital-life-capsule/life-interpretation'
import type { LifeMemoryProfile, MemoryRecallCandidate } from '@digital-life-capsule/life-memory'
import type {
  RelationshipEventRecord,
  RelationshipReplyGuidance,
  RelationshipStageExplanation,
  RelationshipStateRecord,
} from '@digital-life-capsule/life-relationship'
import type { M1ArkAssistantStreamResult } from './m1-ark-client'
import type { M1MemoryRagReport } from './m1-memory-rag'

import { resolveLifeProactiveSettings } from '@digital-life-capsule/life-core'
import {
  describeRelationshipEventImpact,
  explainRelationshipStage,
  resolveRelationshipReplyGuidance,
} from '@digital-life-capsule/life-relationship'
import { computed, shallowRef } from 'vue'

import {
  resolveProactiveTaskStatusLabel,
  resolveProactiveTriggerLabel,
} from './m1-proactive-scheduler'
import { formatPersonaStateLabel } from './persona-state-display'
import { resolveLifePresentationPolicy } from './presentation-policy'
import {
  countPendingWorkspaceProactiveTasks,
  resolveWorkspaceRelationshipStageLabel,
  summarizeWorkspaceLifeOverview,
  summarizeWorkspacePolicyOverview,
  summarizeWorkspaceProactiveDecisionOverview,
  summarizeWorkspaceUserOverview,
} from './workspace-presentation'

type ContextTab = 'memory' | 'overview' | 'persona'
type OverviewDetailPanel = 'capability' | 'life' | 'user'

interface Props {
  errorMessage?: null | string
  interactionGovernanceLongTermReport?: InteractionGovernanceLongTermReport | null
  lastAssistantStreamResult?: M1ArkAssistantStreamResult | null
  latestPersonaRegression?: LifePersonaReplyRegressionRecord | null
  memoryProfile: LifeMemoryProfile | null
  personaLongTermReport?: LifePersonaLongTermReport | null
  personaRegressionTrend?: LifePersonaRegressionTrendReport | null
  proactiveSchedulerLastTickAt?: null | string
  proactiveTasks?: ProactiveInteractionTaskRecord[]
  recallCandidates?: MemoryRecallCandidate[]
  recallQuery?: string
  recallReport?: M1MemoryRagReport | null
  recallReports?: M1MemoryRagReport[]
  relationshipEvents?: RelationshipEventRecord[]
  relationshipState?: RelationshipStateRecord | null
  selectedLife: LifeRecord | null
  selectedLifeUserInteractionBaseline?: UserInteractionBaseline | null
  selectedWorkspace: WorkspaceRecord | null
  statusMessage?: string
}

const props = withDefaults(defineProps<Props>(), {
  errorMessage: null,
  interactionGovernanceLongTermReport: null,
  lastAssistantStreamResult: null,
  latestPersonaRegression: null,
  personaLongTermReport: null,
  proactiveSchedulerLastTickAt: null,
  personaRegressionTrend: null,
  proactiveTasks: () => [],
  recallCandidates: () => [],
  recallQuery: '',
  recallReport: null,
  recallReports: () => [],
  relationshipEvents: () => [],
  relationshipState: null,
  selectedLifeUserInteractionBaseline: null,
  statusMessage: '',
})

const emit = defineEmits<{
  applyPersonaCorrection: []
  openMemory: []
  openPersona: []
}>()

const activeTab = shallowRef<ContextTab>('overview')
const activeOverviewDetail = shallowRef<null | OverviewDetailPanel>(null)
const showCapabilityDiagnostics = shallowRef(false)

const tabs: Array<{ label: string, value: ContextTab }> = [
  { label: '概览', value: 'overview' },
  { label: '人格', value: 'persona' },
  { label: '记忆', value: 'memory' },
]

const currentTraits = computed(() => props.selectedLife?.persona.coreTraits.slice(0, 3) ?? [])
const currentAnchors = computed(() => props.selectedLife?.persona.valueAnchors.slice(0, 3) ?? [])
const visibleRecallCandidates = computed(() => props.recallCandidates.slice(0, 3))
const visibleRecallReports = computed(() => props.recallReports.slice(0, 4))
const visibleProactiveTasks = computed(() => props.proactiveTasks.slice(0, 3))
const recentRelationshipEvents = computed(() => props.relationshipEvents.slice(0, 3))
const primaryProactiveTask = computed(() => (
  props.proactiveTasks.find(task =>
    task.status === 'queued' || task.status === 'ready' || task.status === 'running',
  ) ?? null
))
const pendingProactiveTaskCount = computed(() => countPendingWorkspaceProactiveTasks(props.proactiveTasks))
const proactiveDecisionSummary = computed(() => summarizeWorkspaceProactiveDecisionOverview(props.proactiveTasks))
const proactiveSettings = computed(() => (
  props.selectedLife ? resolveLifeProactiveSettings(props.selectedLife) : null
))
const proactiveTriggerSummary = computed(() => {
  if (!proactiveSettings.value) {
    return '暂无'
  }

  return proactiveSettings.value.allowedTriggers
    .map(resolveProactiveTriggerLabel)
    .join('、')
})
const interactionGovernanceSummary = computed(() => props.selectedLife?.interactionGovernance ?? null)
const interpretationSummary = computed(() => props.selectedLife?.interpretationSummary ?? null)
const presentationPolicy = computed(() => (
  props.selectedLife
    ? resolveLifePresentationPolicy({
        interactionGovernance: props.selectedLife.interactionGovernance,
        interpretationSummary: props.selectedLife.interpretationSummary,
        life: props.selectedLife,
        relationshipState: props.relationshipState,
      })
    : null
))
const relationshipStageExplanation = computed<RelationshipStageExplanation>(() =>
  explainRelationshipStage(props.relationshipState, props.relationshipEvents),
)
const relationshipReplyGuidance = computed<RelationshipReplyGuidance>(() =>
  resolveRelationshipReplyGuidance(props.relationshipState, props.relationshipEvents),
)
const relationshipStageLabel = computed(() => {
  return resolveWorkspaceRelationshipStageLabel(props.relationshipState?.stage)
})
const lifeOverviewSummary = computed(() => summarizeWorkspaceLifeOverview({
  lifeSummary: props.selectedLife?.summary,
  personaStateLabel: props.selectedLife
    ? formatPersonaStateLabel(props.selectedLife.personaState)
    : '待建立',
  workspaceName: props.selectedWorkspace?.displayName,
}))
const userOverviewSummary = computed(() => summarizeWorkspaceUserOverview({
  eventCount: props.relationshipState?.eventCount ?? 0,
  relationshipStageLabel: relationshipStageLabel.value,
  relationshipSummary: relationshipStageExplanation.value.summary,
}))
const policyOverviewSummary = computed(() => summarizeWorkspacePolicyOverview({
  governanceSummary: interactionGovernanceSummary.value?.summary,
  pendingTaskCount: pendingProactiveTaskCount.value,
  proactiveEnabled: proactiveSettings.value?.enabled ?? null,
  recallCandidateCount: props.recallCandidates.length,
}))
const lifeOverviewTags = computed(() => {
  const tags = [props.selectedLife ? formatPersonaStateLabel(props.selectedLife.personaState) : '待建立']

  if (props.selectedWorkspace?.displayName) {
    tags.push(props.selectedWorkspace.displayName)
  }

  return [...tags, ...currentTraits.value].slice(0, 4)
})
const userOverviewStats = computed(() => {
  if (!props.relationshipState) {
    return [
      { label: '关系阶段', value: relationshipStageLabel.value },
      { label: '当前重点', value: relationshipReplyGuidance.value.focus },
    ]
  }

  return [
    { label: '关系阶段', value: relationshipStageLabel.value },
    { label: '信任', value: String(props.relationshipState.trustScore) },
    { label: '亲近', value: String(props.relationshipState.intimacyScore) },
    { label: '紧张', value: String(props.relationshipState.tensionScore) },
  ]
})
const policyOverviewStats = computed(() => {
  const stats = [
    { label: '主动策略', value: resolveProactiveSwitchLabel(proactiveSettings.value?.enabled ?? null) },
    { label: '待处理任务', value: `${pendingProactiveTaskCount.value} 条` },
    { label: '本轮召回', value: `${props.recallCandidates.length} 条` },
  ]

  if (interactionGovernanceSummary.value) {
    stats.push({
      label: '治理风险',
      value: resolveInteractionGovernanceRiskLabel(interactionGovernanceSummary.value.riskLevel),
    })
  }

  return stats
})
const activeOverviewDetailTitle = computed(() => {
  if (activeOverviewDetail.value === 'life') {
    return '数字生命详情'
  }

  if (activeOverviewDetail.value === 'user') {
    return '与用户相关'
  }

  return '能力与策略'
})

function openOverviewDetail(panel: OverviewDetailPanel): void {
  activeOverviewDetail.value = panel
  showCapabilityDiagnostics.value = false
}

function closeOverviewDetail(): void {
  activeOverviewDetail.value = null
  showCapabilityDiagnostics.value = false
}

function formatTimestamp(value: null | string | undefined): string {
  if (!value) {
    return '暂无'
  }

  return new Date(value).toLocaleString('zh-CN', {
    hour12: false,
  })
}

function resolveStreamStatusLabel(result: M1ArkAssistantStreamResult | null): string {
  if (!result) {
    return '暂无'
  }

  return result.status === 'completed' ? '已完成' : '已中断'
}

function resolvePersonaRegressionScoreTone(score: number): string {
  if (score >= 85) {
    return '稳定'
  }

  if (score >= 65) {
    return '轻微偏移'
  }

  return '需复核'
}

function resolvePersonaRegressionBoundaryLabel(
  value: LifePersonaReplyRegressionRecord['boundaryRisk'],
): string {
  return value === 'safe'
    ? '边界安全'
    : value === 'warning'
      ? '边界预警'
      : '边界高风险'
}

function resolvePersonaRegressionRhythmLabel(
  value: LifePersonaReplyRegressionRecord['rhythmFit'],
): string {
  return value === 'aligned'
    ? '节奏一致'
    : value === 'too-long'
      ? '回复偏长'
      : '回复偏短'
}
function resolvePersonaTrendLevelLabel(
  value: LifePersonaRegressionTrendReport['driftLevel'],
): string {
  return value === 'stable'
    ? '整体稳定'
    : value === 'watch'
      ? '持续观察'
      : '需要纠偏'
}

function resolvePersonaTrendPatternLabel(
  value: LifePersonaRegressionTrendReport['driftPattern'],
): string {
  return value === 'stable'
    ? '稳定'
    : value === 'short-fluctuation'
      ? '短期波动'
      : '持续漂移'
}

function resolvePersonaTrendSeverityLabel(
  value: LifePersonaRegressionTrendReport['driftSeverity'],
): string {
  return value === 'critical'
    ? 'Critical'
    : value === 'high'
      ? 'High'
      : value === 'medium'
        ? 'Medium'
        : 'Low'
}

function resolvePersonaDriftKindLabel(
  value: LifePersonaRegressionTrendReport['driftKinds'][number],
): string {
  return value === 'promise'
    ? '过度承诺'
    : value === 'boundary-reality'
      ? '现实在场漂移'
      : value === 'boundary-rescue'
        ? '替代性拯救漂移'
        : value === 'boundary-attachment'
          ? '绑定式陪伴漂移'
          : value === 'containment'
            ? '承接不足'
            : value === 'self-positioning'
              ? '自我定位漂移'
              : value === 'boundary'
                ? '边界漂移'
                : value === 'rhythm'
                  ? '节奏漂移'
                  : value === 'support'
                    ? '支持缺口'
                    : value === 'reflection'
                      ? '自我叙述缺口'
                      : '一般性漂移'
}

function resolvePersonaWindowLabel(
  value: LifePersonaLongTermReport['windows'][number]['label'],
): string {
  return value === 'recent-7d'
    ? '近 7 天'
    : value === 'recent-30d'
      ? '近 30 天'
      : '全量'
}

function resolvePersonaConfidenceLabel(
  value: LifePersonaLongTermReport['stabilityConfidence'],
): string {
  return value === 'high'
    ? '高信心'
    : value === 'medium'
      ? '中信心'
      : '低信心'
}

function resolveProactiveSwitchLabel(value: boolean | null): string {
  if (value === null) {
    return '未配置'
  }

  return value ? '已启用' : '已关闭'
}

function resolveRecallSourceLabel(value: M1MemoryRagReport['retrievedSource']): string {
  return value === 'duckdb'
    ? 'DuckDB 标量召回'
    : value === 'vector'
      ? '向量召回'
      : value === 'hybrid'
        ? '混合召回'
        : '内存回退'
}

function resolveEmbeddingSourceLabel(value: M1MemoryRagReport['embeddingSource']): string {
  return value === 'external' ? '真实 embedding' : '本地 fallback'
}

function resolveRecallQuerySpecificityLabel(value: M1MemoryRagReport['querySpecificity']): string {
  return value === 'focused' ? 'focused' : 'broad'
}

function resolveInteractionGovernanceRiskLabel(value: 'high' | 'low' | 'medium'): string {
  return value === 'high' ? '高风险' : value === 'medium' ? '中风险' : '低风险'
}

function resolveInteractionGovernanceBufferLabel(value: 'boundary' | 'cooldown' | 'none' | 'repair'): string {
  return value === 'boundary'
    ? '边界缓冲'
    : value === 'cooldown'
      ? '冷却'
      : value === 'repair'
        ? '修复'
        : '无'
}

function resolveInteractionGovernanceIntimacyCapLabel(value: 'hold' | 'normal' | 'slow'): string {
  return value === 'hold' ? '冻结升温' : value === 'slow' ? '缓慢推进' : '正常'
}
</script>

<template>
  <section :class="['relative flex h-full max-h-full min-h-[30rem] flex-col overflow-hidden rounded-7 border border-slate-200 bg-white/92 shadow-sm xl:min-h-0 dark:border-slate-800 dark:bg-slate-950/85']">
    <header :class="['border-b border-slate-200 px-4 py-3 dark:border-slate-800']">
      <div :class="['flex flex-col gap-1']">
        <p :class="['text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400']">
          Context
        </p>
        <h2 :class="['text-base font-semibold text-slate-950 dark:text-slate-50']">
          {{ selectedLife?.displayName || '当前上下文' }}
        </h2>
        <p :class="['text-xs leading-5 text-slate-600 dark:text-slate-300']">
          {{ statusMessage || '这里用来确认当前生命、人格、记忆和关系状态。' }}
        </p>
      </div>
    </header>

    <div :class="['grid grid-cols-3 gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800']">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        :class="[
          'rounded-4 border px-2.5 py-1.5 text-sm font-medium transition focus-visible:outline-none',
          activeTab === tab.value
            ? 'border-cyan-300 bg-cyan-600 text-white shadow-sm shadow-cyan-900/10'
            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800',
        ]"
        type="button"
        @click="activeTab = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <div :class="['min-h-0 flex-1 overflow-y-auto px-4 py-3']">
      <div
        v-if="activeTab === 'overview'"
        :class="['grid gap-3 min-w-0']"
      >
        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <div :class="['flex items-start justify-between gap-3']">
            <div :class="['min-w-0 flex-1']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                数字生命
              </p>
              <p :class="['mt-1 text-sm font-medium text-slate-900 dark:text-slate-100']">
                {{ selectedLife?.displayName || '当前尚未选中生命' }}
              </p>
            </div>
            <button
              :class="['shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
              type="button"
              @click="openOverviewDetail('life')"
            >
              查看详情
            </button>
          </div>
          <p :class="['mt-2 break-words text-sm leading-6 text-slate-700 dark:text-slate-200']">
            {{ lifeOverviewSummary }}
          </p>
          <div
            v-if="lifeOverviewTags.length > 0"
            :class="['mt-3 flex flex-wrap gap-2']"
          >
            <span
              v-for="tag in lifeOverviewTags"
              :key="tag"
              :class="['rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-300']"
            >
              {{ tag }}
            </span>
          </div>
        </article>

        <article :class="['rounded-5 border border-cyan-200 bg-cyan-50/80 px-4 py-3 dark:border-cyan-900/70 dark:bg-cyan-950/20']">
          <div :class="['flex items-start justify-between gap-3']">
            <div :class="['min-w-0 flex-1']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300']">
                与用户相关
              </p>
              <p :class="['mt-1 text-sm font-medium text-cyan-950 dark:text-cyan-100']">
                {{ relationshipStageLabel }}
              </p>
            </div>
            <button
              :class="['shrink-0 rounded-full border border-cyan-200 bg-white px-3 py-1.5 text-xs font-medium text-cyan-700 transition hover:border-cyan-300 hover:text-cyan-800 dark:border-cyan-800 dark:bg-slate-950 dark:text-cyan-200']"
              type="button"
              @click="openOverviewDetail('user')"
            >
              查看详情
            </button>
          </div>
          <p :class="['mt-2 break-words text-sm leading-6 text-cyan-900 dark:text-cyan-100']">
            {{ userOverviewSummary }}
          </p>
          <div :class="['mt-3 grid gap-2']">
            <div
              v-for="stat in userOverviewStats"
              :key="stat.label"
              :class="['flex items-center justify-between gap-3 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-cyan-950 dark:bg-slate-950/40 dark:text-cyan-50']"
            >
              <span>{{ stat.label }}</span>
              <span :class="['text-right font-medium']">{{ stat.value }}</span>
            </div>
          </div>
        </article>

        <article :class="['rounded-5 border border-violet-200 bg-violet-50 px-4 py-3 dark:border-violet-900/70 dark:bg-violet-950/25']">
          <div :class="['flex items-start justify-between gap-3']">
            <div :class="['min-w-0 flex-1']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-violet-700 dark:text-violet-300']">
                能力与策略
              </p>
              <p :class="['mt-1 text-sm font-medium text-violet-950 dark:text-violet-100']">
                只外露关键运行信号，细节收进策略面板
              </p>
            </div>
            <button
              :class="['shrink-0 rounded-full border border-violet-200 bg-white px-3 py-1.5 text-xs font-medium text-violet-700 transition hover:border-violet-300 hover:text-violet-800 dark:border-violet-800 dark:bg-slate-950 dark:text-violet-200']"
              type="button"
              @click="openOverviewDetail('capability')"
            >
              查看详情
            </button>
          </div>
          <p :class="['mt-2 break-words text-sm leading-6 text-violet-900 dark:text-violet-100']">
            {{ policyOverviewSummary }}
          </p>
          <div :class="['mt-3 grid gap-2']">
            <div
              v-for="stat in policyOverviewStats"
              :key="stat.label"
              :class="['flex items-center justify-between gap-3 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-violet-950 dark:bg-slate-950/40 dark:text-violet-50']"
            >
              <span>{{ stat.label }}</span>
              <span :class="['text-right font-medium']">{{ stat.value }}</span>
            </div>
          </div>
        </article>
      </div>

      <div
        v-else-if="activeTab === 'persona'"
        :class="['grid gap-3']"
      >
        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <div :class="['flex items-center justify-between gap-3']">
            <div>
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                核心特征
              </p>
              <p :class="['mt-1 text-sm text-slate-800 dark:text-slate-200']">
                {{ selectedLife?.displayName || '当前生命' }} 的基础人格锚点
              </p>
            </div>
            <button
              :class="['rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-300 hover:text-cyan-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
              type="button"
              @click="emit('openPersona')"
            >
              编辑人格
            </button>
          </div>

          <div
            v-if="currentTraits.length > 0"
            :class="['mt-3 flex flex-wrap gap-2']"
          >
            <span
              v-for="trait in currentTraits"
              :key="trait"
              :class="['rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-300']"
            >
              {{ trait }}
            </span>
          </div>
          <p
            v-else
            :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']"
          >
            当前还没有填写核心人格特征。
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
            价值锚点
          </p>
          <div
            v-if="currentAnchors.length > 0"
            :class="['mt-3 grid gap-2']"
          >
            <p
              v-for="anchor in currentAnchors"
              :key="anchor"
              :class="['rounded-4 bg-white px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-950 dark:text-slate-200']"
            >
              {{ anchor }}
            </p>
          </div>
          <p
            v-else
            :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']"
          >
            当前还没有写入价值锚点。
          </p>
        </article>

        <article :class="['rounded-5 border border-violet-200 bg-violet-50 px-4 py-3 dark:border-violet-900/70 dark:bg-violet-950/25']">
          <div :class="['flex items-start justify-between gap-3']">
            <div>
              <p :class="['text-xs uppercase tracking-[0.18em] text-violet-700 dark:text-violet-300']">
                最近一次人格回归
              </p>
              <p :class="['mt-1 text-sm text-violet-900 dark:text-violet-100']">
                {{ latestPersonaRegression ? latestPersonaRegression.summary : '当前还没有完成一轮可供分析的人格回归。' }}
              </p>
            </div>
            <div
              v-if="latestPersonaRegression"
              :class="['rounded-full bg-white px-3 py-1 text-xs font-medium text-violet-700 dark:bg-slate-950 dark:text-violet-200']"
            >
              {{ latestPersonaRegression.score }} 分 · {{ resolvePersonaRegressionScoreTone(latestPersonaRegression.score) }}
            </div>
          </div>

          <div
            v-if="latestPersonaRegression"
            :class="['mt-3 grid gap-2']"
          >
            <div :class="['grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-violet-950 dark:bg-slate-950/40 dark:text-violet-50']">
              <p>边界：{{ resolvePersonaRegressionBoundaryLabel(latestPersonaRegression.boundaryRisk) }}</p>
              <p>节奏：{{ resolvePersonaRegressionRhythmLabel(latestPersonaRegression.rhythmFit) }}</p>
              <p>评估时间：{{ formatTimestamp(latestPersonaRegression.evaluatedAt) }}</p>
              <p>回复片段：{{ latestPersonaRegression.replyExcerpt || '暂无' }}</p>
            </div>

            <div
              v-if="latestPersonaRegression.warnings.length > 0"
              :class="['grid gap-1 rounded-4 bg-violet-100/70 px-3 py-2 text-xs leading-5 text-violet-950 dark:bg-violet-950/35 dark:text-violet-50']"
            >
              <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                需要关注
              </p>
              <p
                v-for="warning in latestPersonaRegression.warnings.slice(0, 3)"
                :key="warning"
              >
                {{ warning }}
              </p>
            </div>

            <div
              v-if="latestPersonaRegression.matchedAnchors.length > 0"
              :class="['grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-violet-950 dark:bg-slate-950/40 dark:text-violet-50']"
            >
              <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                命中的人格锚点
              </p>
              <p
                v-for="anchor in latestPersonaRegression.matchedAnchors.slice(0, 3)"
                :key="anchor"
              >
                {{ anchor }}
              </p>
            </div>
          </div>

          <div
            v-if="personaRegressionTrend"
            :class="['mt-3 grid gap-2 rounded-4 bg-white/75 px-3 py-3 text-xs leading-5 text-violet-950 dark:bg-slate-950/40 dark:text-violet-50']"
          >
            <div :class="['flex items-center justify-between gap-3']">
              <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                跨会话趋势
              </p>
              <p :class="['rounded-full bg-violet-100 px-2.5 py-1 text-[11px] text-violet-800 dark:bg-violet-900/60 dark:text-violet-100']">
                {{ resolvePersonaTrendLevelLabel(personaRegressionTrend.driftLevel) }}
              </p>
            </div>
            <p>{{ personaRegressionTrend.summary }}</p>
            <div :class="['grid grid-cols-2 gap-2']">
              <p>样本：{{ personaRegressionTrend.sampleCount }} 场</p>
              <p>平均：{{ personaRegressionTrend.averageScore }} 分</p>
              <p>最近：{{ personaRegressionTrend.latestScore ?? '暂无' }}</p>
              <p>预警：{{ personaRegressionTrend.totalWarningCount }} 条</p>
              <p>形态：{{ resolvePersonaTrendPatternLabel(personaRegressionTrend.driftPattern) }}</p>
              <p>类型：{{ personaRegressionTrend.driftKinds.map(resolvePersonaDriftKindLabel).join('、') }}</p>
            </div>
            <p v-if="personaRegressionTrend.recentDelta !== null">
              趋势变化：{{ personaRegressionTrend.recentDelta > 0 ? '+' : '' }}{{ personaRegressionTrend.recentDelta }} 分
            </p>
            <div :class="['grid grid-cols-2 gap-2 rounded-4 bg-violet-100/50 px-3 py-2 dark:bg-violet-950/25']">
              <p>严重度：{{ resolvePersonaTrendSeverityLabel(personaRegressionTrend.driftSeverity) }}</p>
              <p>预警密度：{{ personaRegressionTrend.warningDensity }}</p>
              <p v-if="personaRegressionTrend.recentAverageScore !== null">
                近 4 场均分：{{ personaRegressionTrend.recentAverageScore }} 分
              </p>
              <p v-else>
                近 4 场均分：暂无
              </p>
              <p>
                自动纠偏：{{ selectedLife?.personaGovernance?.autoCorrectionEnabled === false ? '已关闭' : '已启用' }}
              </p>
            </div>
            <div
              v-if="personaRegressionTrend.topWarnings.length > 0"
              :class="['grid gap-1 rounded-4 bg-violet-100/70 px-3 py-2 dark:bg-violet-950/35']"
            >
              <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                高频预警
              </p>
              <p
                v-for="warning in personaRegressionTrend.topWarnings"
                :key="warning"
              >
                {{ warning }}
              </p>
            </div>
            <div
              v-if="personaRegressionTrend.correctionHint"
              :class="['grid gap-2 rounded-4 border border-violet-200 bg-violet-50/80 px-3 py-3 dark:border-violet-900/60 dark:bg-violet-950/30']"
            >
              <div :class="['flex items-start justify-between gap-3']">
                <div>
                  <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                    最小纠偏建议
                  </p>
                  <p>{{ personaRegressionTrend.correctionHint.focus }}</p>
                </div>
                <div :class="['flex flex-wrap items-center justify-end gap-2']">
                  <button
                    :class="['rounded-full border border-violet-200 bg-white px-3 py-1.5 text-[11px] font-medium text-violet-700 transition hover:border-violet-300 hover:text-violet-800 dark:border-violet-800 dark:bg-slate-950 dark:text-violet-200']"
                    type="button"
                    @click="emit('applyPersonaCorrection')"
                  >
                    应用纠偏
                  </button>
                  <button
                    :class="['rounded-full border border-violet-200 bg-white px-3 py-1.5 text-[11px] font-medium text-violet-700 transition hover:border-violet-300 hover:text-violet-800 dark:border-violet-800 dark:bg-slate-950 dark:text-violet-200']"
                    type="button"
                    @click="emit('openPersona')"
                  >
                    {{ personaRegressionTrend.correctionHint.entryLabel }}
                  </button>
                </div>
              </div>
              <p :class="['text-xs leading-5 text-violet-900 dark:text-violet-100']">
                {{ personaRegressionTrend.correctionHint.reason }}
              </p>
              <div
                v-if="personaRegressionTrend.correctionHint.fieldPatches.length > 0"
                :class="['grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-violet-950 dark:bg-slate-950/40 dark:text-violet-50']"
              >
                <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                  建议调整字段
                </p>
                <p
                  v-for="fieldPatch in personaRegressionTrend.correctionHint.fieldPatches"
                  :key="`${fieldPatch.fieldPath}:${fieldPatch.label}`"
                >
                  {{ fieldPatch.label }}：{{ fieldPatch.reason }}
                </p>
              </div>
              <div :class="['grid gap-1 text-xs leading-5 text-violet-950 dark:text-violet-50']">
                <p
                  v-for="action in personaRegressionTrend.correctionHint.suggestedActions"
                  :key="action"
                >
                  {{ action }}
                </p>
              </div>
            </div>
            <div
              v-if="personaLongTermReport"
              :class="['grid gap-2 rounded-4 border border-violet-200/80 bg-white/80 px-3 py-3 dark:border-violet-900/60 dark:bg-slate-950/30']"
            >
              <div :class="['flex items-center justify-between gap-3']">
                <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                  长期回归
                </p>
                <p :class="['rounded-full bg-violet-100 px-2.5 py-1 text-[11px] text-violet-800 dark:bg-violet-900/60 dark:text-violet-100']">
                  {{ resolvePersonaConfidenceLabel(personaLongTermReport.stabilityConfidence) }}
                </p>
              </div>
              <p>{{ personaLongTermReport.summary }}</p>
              <div :class="['grid grid-cols-2 gap-2']">
                <p>样本：{{ personaLongTermReport.sampleCount }}</p>
                <p>波动：{{ personaLongTermReport.scoreVolatility }}</p>
                <p>纠偏次数：{{ personaLongTermReport.autoCorrectionCount }}</p>
                <p>压力：{{ personaLongTermReport.correctionPressure === 'high' ? '高压力' : personaLongTermReport.correctionPressure === 'medium' ? '中压力' : '低压力' }}</p>
              </div>
              <p>
                上次自动纠偏：{{ formatTimestamp(personaLongTermReport.lastAutoCorrectionAt) }}
              </p>
              <div :class="['grid gap-1 rounded-4 bg-violet-100/60 px-3 py-2 text-xs leading-5 dark:bg-violet-950/35']">
                <p
                  v-for="windowReport in personaLongTermReport.windows"
                  :key="windowReport.label"
                >
                  {{ resolvePersonaWindowLabel(windowReport.label) }} ?
                  {{ windowReport.sampleCount }} 场 ?
                  {{ windowReport.averageScore ?? '暂无' }} 分 ?
                  {{ resolvePersonaTrendLevelLabel(windowReport.driftLevel) }}
                </p>
              </div>
            </div>
          </div>
        </article>
      </div>

      <div
        v-else
        :class="['grid gap-3']"
      >
        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <div :class="['flex items-center justify-between gap-3']">
            <div>
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                记忆概览
              </p>
              <p :class="['mt-1 text-sm text-slate-800 dark:text-slate-200']">
                长期记忆 {{ memoryProfile?.longTermCount ?? 0 }} 条，短期记忆 {{ memoryProfile?.shortTermCount ?? 0 }} 条
              </p>
            </div>
            <button
              :class="['rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-300 hover:text-cyan-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
              type="button"
              @click="emit('openMemory')"
            >
              管理记忆
            </button>
          </div>

          <p :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']">
            {{ memoryProfile ? `当前累计 ${memoryProfile.totalEntries} 条记忆，最近召回 ${memoryProfile.totalRecallCount} 次。` : '当前还没有形成稳定记忆画像。' }}
          </p>
        </article>

        <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
          <div :class="['flex items-start justify-between gap-3']">
            <div>
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                本轮召回
              </p>
              <p :class="['mt-1 text-sm text-slate-800 dark:text-slate-200']">
                {{ recallReport ? resolveRecallSourceLabel(recallReport.retrievedSource) : '当前还没有可用召回报告。' }}
              </p>
            </div>
            <div
              v-if="recallReport"
              :class="['rounded-full bg-white px-3 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-950 dark:text-slate-300']"
            >
              {{ recallReport.finalCandidateCount }} / {{ recallReport.rerankLimit }}
            </div>
          </div>

          <div
            v-if="recallReport"
            :class="['mt-3 grid gap-2']"
          >
            <div :class="['grid grid-cols-2 gap-2 rounded-4 border border-dashed border-slate-200 bg-white/70 px-3 py-2 text-xs leading-5 text-slate-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300']">
              <p>Query shape: {{ resolveRecallQuerySpecificityLabel(recallReport.querySpecificity) }}</p>
              <p>Keyword coverage: {{ (recallReport.keywordCoverage * 100).toFixed(0) }}%</p>
              <p>Top score gap: {{ recallReport.topScoreGap.toFixed(2) }}</p>
              <p>DuckDB / Hybrid / Memory / Vector: {{ recallReport.sourceBreakdown.duckdb }} / {{ recallReport.sourceBreakdown.hybrid }} / {{ recallReport.sourceBreakdown.memory }} / {{ recallReport.sourceBreakdown.vector }}</p>
            </div>
            <div :class="['grid grid-cols-2 gap-2 rounded-4 bg-white px-3 py-2 text-xs leading-5 text-slate-600 dark:bg-slate-950 dark:text-slate-300']">
              <p>标量池：{{ recallReport.scalarPoolSize }}</p>
              <p>向量池：{{ recallReport.vectorPoolSize }}</p>
              <p>锚点池：{{ recallReport.memoryAnchorPoolSize }}</p>
              <p>合并池：{{ recallReport.mergedPoolSize }}</p>
              <p>回退：{{ recallReport.fallbackUsed ? '是' : '否' }}</p>
              <p>向量阈值：{{ recallReport.vectorMinimumSimilarity.toFixed(2) }}</p>
              <p>向量源：{{ resolveEmbeddingSourceLabel(recallReport.embeddingSource) }}</p>
              <p>模型：{{ recallReport.embeddingModel ?? '未配置' }}</p>
            </div>

            <p
              v-if="recallReport.retrievedTerms.length > 0"
              :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']"
            >
              检索词：{{ recallReport.retrievedTerms.join('、') }}
            </p>

            <article
              v-for="entry in recallReport.topEntries.slice(0, 3)"
              :key="entry.entryId"
              :class="['rounded-4 bg-white px-3 py-2 dark:bg-slate-950']"
            >
              <div :class="['flex items-start justify-between gap-3']">
                <p :class="['text-sm font-medium text-slate-800 dark:text-slate-100']">
                  {{ entry.summary }}
                </p>
                <span :class="['rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300']">
                  {{ resolveRecallSourceLabel(entry.retrievalSource) }}
                </span>
              </div>
              <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                最终 {{ entry.finalScore.toFixed(1) }} / rerank {{ entry.rerankScore.toFixed(1) }} / 向量 {{ entry.vectorSimilarity.toFixed(2) }}
              </p>
              <p :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']">
                当前分 {{ entry.currentScore.toFixed(1) }} / 召回 {{ entry.retrievalCount }} 次 / 命中 {{ entry.matchedKeywords.join('、') || '无' }}
              </p>
            </article>

            <div
              v-if="visibleRecallReports.length > 1"
              :class="['grid gap-1 rounded-4 border border-dashed border-slate-200 bg-white/70 px-3 py-2 text-xs leading-5 text-slate-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300']"
            >
              <p :class="['font-medium text-slate-700 dark:text-slate-200']">
                最近召回日志
              </p>
              <p
                v-for="report in visibleRecallReports.slice(1)"
                :key="report.generatedAt"
              >
                {{ formatTimestamp(report.generatedAt) }} · {{ resolveRecallSourceLabel(report.retrievedSource) }} · {{ report.query }}
              </p>
            </div>
          </div>

          <p
            v-else-if="visibleRecallCandidates.length === 0"
            :class="['mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300']"
          >
            当前还没有召回记忆候选。
          </p>
        </article>

        <article
          v-if="errorMessage"
          :class="['rounded-5 border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/25 dark:text-rose-200']"
        >
          {{ errorMessage }}
        </article>
      </div>
    </div>

    <div
      v-if="activeOverviewDetail"
      :class="['absolute inset-0 z-20 flex min-h-0 flex-col bg-slate-950/35 p-3 backdrop-blur-sm']"
      @click.self="closeOverviewDetail"
    >
      <div :class="['flex min-h-0 flex-1 flex-col overflow-hidden rounded-6 border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-950']">
        <header :class="['flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800']">
          <div :class="['min-w-0']">
            <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
              Overview Detail
            </p>
            <h3 :class="['mt-1 text-sm font-semibold text-slate-950 dark:text-slate-50']">
              {{ activeOverviewDetailTitle }}
            </h3>
          </div>
          <button
            :class="['rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
            type="button"
            @click="closeOverviewDetail"
          >
            关闭
          </button>
        </header>

        <div :class="['min-h-0 flex-1 overflow-y-auto px-4 py-4']">
          <div
            v-if="activeOverviewDetail === 'life'"
            :class="['grid gap-3']"
          >
            <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                当前生命
              </p>
              <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
                {{ selectedLife?.summary || '当前还没有生命简介。' }}
              </p>
              <p
                v-if="selectedWorkspace"
                :class="['mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400']"
              >
                工作空间：{{ selectedWorkspace.displayName }}
              </p>
            </article>

            <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
              <div :class="['flex items-center justify-between gap-3']">
                <div>
                  <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                    当前人格状态
                  </p>
                  <p :class="['mt-2 text-sm leading-6 text-slate-800 dark:text-slate-200']">
                    {{ selectedLife ? formatPersonaStateLabel(selectedLife.personaState) : '尚未选择生命。' }}
                  </p>
                </div>
                <button
                  :class="['rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-300 hover:text-cyan-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
                  type="button"
                  @click="emit('openPersona')"
                >
                  编辑人格
                </button>
              </div>
              <div
                v-if="currentTraits.length > 0"
                :class="['mt-3 flex flex-wrap gap-2']"
              >
                <span
                  v-for="trait in currentTraits"
                  :key="trait"
                  :class="['rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-300']"
                >
                  {{ trait }}
                </span>
              </div>
            </article>
          </div>

          <div
            v-else-if="activeOverviewDetail === 'user'"
            :class="['grid gap-3']"
          >
            <article :class="['rounded-5 border border-cyan-200 bg-cyan-50/80 px-4 py-3 dark:border-cyan-900/70 dark:bg-cyan-950/20']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300']">
                当前关系状态
              </p>
              <div
                v-if="relationshipState"
                :class="['mt-2 grid gap-2']"
              >
                <div :class="['flex items-center justify-between gap-3']">
                  <p :class="['text-sm font-medium text-cyan-950 dark:text-cyan-100']">
                    {{ relationshipStageLabel }}
                  </p>
                  <p :class="['text-xs text-cyan-700 dark:text-cyan-300']">
                    事件 {{ relationshipState.eventCount }} 次
                  </p>
                </div>
                <div :class="['grid gap-2 text-xs text-cyan-900 dark:text-cyan-100']">
                  <p>信任度 {{ relationshipState.trustScore }}</p>
                  <p>亲近度 {{ relationshipState.intimacyScore }}</p>
                  <p>紧张度 {{ relationshipState.tensionScore }}</p>
                  <p>修复压力 {{ relationshipState.repairPressure }}</p>
                </div>
                <div
                  v-if="recentRelationshipEvents.length > 0"
                  :class="['grid gap-1 pt-1 text-xs leading-5 text-cyan-900/90 dark:text-cyan-100/90']"
                >
                  <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
                    最近关系事件
                  </p>
                  <p
                    v-for="event in recentRelationshipEvents"
                    :key="event.eventId"
                  >
                    {{ describeRelationshipEventImpact(event) }} · {{ event.summary }}
                  </p>
                </div>
                <div :class="['grid gap-1 rounded-4 bg-cyan-100/70 px-3 py-2 text-xs leading-5 text-cyan-950 dark:bg-cyan-950/35 dark:text-cyan-50']">
                  <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
                    当前阶段原因
                  </p>
                  <p>{{ relationshipStageExplanation.summary }}</p>
                  <p
                    v-for="driver in relationshipStageExplanation.drivers"
                    :key="driver"
                  >
                    {{ driver }}
                  </p>
                </div>
                <div :class="['grid gap-1 rounded-4 bg-white/70 px-3 py-2 text-xs leading-5 text-cyan-950 dark:bg-slate-950/40 dark:text-cyan-50']">
                  <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
                    当前回复策略
                  </p>
                  <p>重点：{{ relationshipReplyGuidance.focus }}</p>
                  <p>语气：{{ relationshipReplyGuidance.tone }}</p>
                  <p>节奏：{{ relationshipReplyGuidance.pacing }}</p>
                  <p>避免：{{ relationshipReplyGuidance.avoid.join('；') }}</p>
                </div>
              </div>
              <p
                v-else
                :class="['mt-2 text-sm leading-6 text-cyan-900 dark:text-cyan-100']"
              >
                当前关系状态仍在建立中，后续对话会逐步沉淀事件和阶段。
              </p>
              <div
                v-if="!relationshipState"
                :class="['mt-3 grid gap-1 rounded-4 bg-white/70 px-3 py-2 text-xs leading-5 text-cyan-950 dark:bg-slate-950/40 dark:text-cyan-50']"
              >
                <p :class="['font-medium text-cyan-800 dark:text-cyan-200']">
                  当前回复策略
                </p>
                <p>重点：{{ relationshipReplyGuidance.focus }}</p>
                <p>阶段原因：{{ relationshipStageExplanation.summary }}</p>
                <p>语气：{{ relationshipReplyGuidance.tone }}</p>
                <p>节奏：{{ relationshipReplyGuidance.pacing }}</p>
                <p>避免：{{ relationshipReplyGuidance.avoid.join('；') }}</p>
              </div>
            </article>
          </div>

          <div
            v-else
            :class="['grid gap-3']"
          >
            <article :class="['rounded-5 border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900/70 dark:bg-emerald-950/25']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300']">
                主动策略摘要
              </p>
              <p :class="['mt-2 text-sm leading-6 text-emerald-900 dark:text-emerald-100']">
                {{ pendingProactiveTaskCount > 0 ? `当前有 ${pendingProactiveTaskCount} 条待处理主动任务，系统会优先考虑更低压的下一步。` : '当前没有待处理主动任务，系统会保持安静，直到出现更合适的触发理由。' }}
              </p>
              <div :class="['mt-3 grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-emerald-950 dark:bg-slate-950/40 dark:text-emerald-50']">
                <p class="break-words">
                  未触发观察：{{ proactiveDecisionSummary }}
                </p>
                <p>主动触达：{{ resolveProactiveSwitchLabel(proactiveSettings?.enabled ?? null) }}</p>
                <p>放行触发源：{{ proactiveTriggerSummary || '暂无' }}</p>
              </div>
              <div
                v-if="primaryProactiveTask"
                :class="['mt-3 grid gap-1 rounded-4 bg-emerald-100/70 px-3 py-2 text-xs leading-5 text-emerald-950 dark:bg-emerald-950/35 dark:text-emerald-50']"
              >
                <p :class="['font-medium text-emerald-800 dark:text-emerald-200']">
                  下一步更可能发生什么
                </p>
                <p>{{ resolveProactiveTriggerLabel(primaryProactiveTask.trigger) }}</p>
                <p>{{ primaryProactiveTask.reason }}</p>
              </div>
              <div :class="['mt-3 flex justify-end']">
                <button
                  :class="['rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:border-emerald-300 hover:text-emerald-800 dark:border-emerald-800 dark:bg-slate-950 dark:text-emerald-200']"
                  type="button"
                  @click="emit('openPersona')"
                >
                  调整主动设置
                </button>
              </div>
            </article>

            <article :class="['rounded-5 border border-violet-200 bg-violet-50 px-4 py-3 dark:border-violet-900/70 dark:bg-violet-950/25']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-violet-700 dark:text-violet-300']">
                关系与互动策略
              </p>
              <div
                v-if="interactionGovernanceSummary"
                :class="['mt-2 grid gap-2 text-sm leading-6 text-violet-900 dark:text-violet-100']"
              >
                <p>{{ interactionGovernanceSummary.summary }}</p>
                <p :class="['rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-violet-950 dark:bg-slate-950/40 dark:text-violet-50']">
                  当前会以“{{ resolveInteractionGovernanceBufferLabel(interactionGovernanceSummary.bufferMode) }}”为主，关系推进保持“{{ resolveInteractionGovernanceIntimacyCapLabel(interactionGovernanceSummary.intimacyCap) }}”。
                </p>
              </div>
              <p
                v-else
                :class="['mt-2 text-sm leading-6 text-violet-900 dark:text-violet-100']"
              >
                当前还没有形成稳定的交互治理摘要。
              </p>
              <div
                v-if="interpretationSummary"
                :class="['mt-3 grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-violet-950 dark:bg-slate-950/40 dark:text-violet-50']"
              >
                <p :class="['font-medium text-violet-800 dark:text-violet-200']">
                  当前互动诠释
                </p>
                <p>{{ interpretationSummary.summary }}</p>
                <p v-if="interpretationSummary.topHypothesisKinds.length > 0">
                  当前更倾向按“{{ interpretationSummary.topHypothesisKinds.join('、') }}”理解这轮互动。
                </p>
              </div>
            </article>

            <article :class="['rounded-5 border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/70 dark:bg-amber-950/25']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300']">
                对当前这轮的帮助
              </p>
              <p :class="['mt-2 text-sm leading-6 text-amber-900 dark:text-amber-100']">
                {{ recallCandidates.length > 0 ? `当前消息命中了 ${recallCandidates.length} 条记忆。` : '当前这一轮还没有命中记忆提示。' }}
              </p>
              <p :class="['mt-2 text-xs leading-5 text-amber-800 dark:text-amber-200']">
                这些提示只用于帮助回复更连贯，不会直接铺到主界面上。
              </p>
            </article>

            <article :class="['rounded-5 border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900']">
              <div :class="['flex items-center justify-between gap-3']">
                <div>
                  <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                    次级运行细节
                  </p>
                  <p :class="['mt-1 text-sm text-slate-700 dark:text-slate-200']">
                    仅在需要排查策略和调试时展开。
                  </p>
                </div>
                <button
                  :class="['rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200']"
                  type="button"
                  @click="showCapabilityDiagnostics = !showCapabilityDiagnostics"
                >
                  {{ showCapabilityDiagnostics ? '收起细节' : '查看细节' }}
                </button>
              </div>

              <div
                v-if="showCapabilityDiagnostics"
                :class="['mt-3 grid gap-3']"
              >
                <div
                  v-if="visibleProactiveTasks.length > 0"
                  :class="['grid gap-2']"
                >
                  <article
                    v-for="task in visibleProactiveTasks"
                    :key="task.taskId"
                    :class="['rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-slate-800 dark:bg-slate-950/40 dark:text-slate-200']"
                  >
                    <p :class="['font-medium text-slate-900 dark:text-slate-50']">
                      {{ resolveProactiveTaskStatusLabel(task.status) }} / {{ resolveProactiveTriggerLabel(task.trigger) }}
                    </p>
                    <p>优先级：{{ task.urgency }}</p>
                    <p>下次检查：{{ formatTimestamp(task.nextRunAt) }}</p>
                    <p>原因：{{ task.reason }}</p>
                    <p v-if="task.lastPolicyDecision">
                      策略判断：{{ task.lastPolicyDecision }}
                    </p>
                  </article>
                </div>

                <div
                  v-if="selectedLifeUserInteractionBaseline || presentationPolicy || interactionGovernanceLongTermReport"
                  :class="['grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-slate-800 dark:bg-slate-950/40 dark:text-slate-200']"
                >
                  <p :class="['font-medium text-slate-900 dark:text-slate-50']">
                    调试信号
                  </p>
                  <p v-if="interactionGovernanceSummary">
                    风险：{{ resolveInteractionGovernanceRiskLabel(interactionGovernanceSummary.riskLevel) }}
                  </p>
                  <p v-if="selectedLifeUserInteractionBaseline">
                    平均回复延迟：{{ selectedLifeUserInteractionBaseline.averageReplyDelayHours.toFixed(1) }}h
                  </p>
                  <p v-if="selectedLifeUserInteractionBaseline">
                    修复敏感度：{{ selectedLifeUserInteractionBaseline.repairBidSensitivity.toFixed(2) }}
                  </p>
                  <p v-if="presentationPolicy">
                    表现节奏：{{ presentationPolicy.pacingMode }}
                  </p>
                  <p v-if="presentationPolicy">
                    历史回调：{{ presentationPolicy.callbackMode }}
                  </p>
                  <p v-if="presentationPolicy">
                    表达距离：{{ presentationPolicy.expressionDistance }}
                  </p>
                  <p v-if="interactionGovernanceLongTermReport">
                    长期趋势：{{ interactionGovernanceLongTermReport.summary }}
                  </p>
                </div>

                <div
                  v-if="lastAssistantStreamResult"
                  :class="['grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-slate-800 dark:bg-slate-950/40 dark:text-slate-200']"
                >
                  <p :class="['font-medium text-slate-900 dark:text-slate-50']">
                    最近一次流式结果
                  </p>
                  <p>状态：{{ resolveStreamStatusLabel(lastAssistantStreamResult) }}</p>
                  <p>完成信号：{{ lastAssistantStreamResult.receivedDoneSignal ? '已收到' : '未收到' }}</p>
                  <p>结束原因：{{ lastAssistantStreamResult.finishReason || lastAssistantStreamResult.interruptionReason || '暂无' }}</p>
                  <p>最后事件：{{ formatTimestamp(lastAssistantStreamResult.lastEventAt) }}</p>
                  <p>尾部快照：{{ lastAssistantStreamResult.tailSnapshot || '暂无' }}</p>
                </div>

                <div
                  v-if="recallQuery"
                  :class="['grid gap-1 rounded-4 bg-white/75 px-3 py-2 text-xs leading-5 text-slate-800 dark:bg-slate-950/40 dark:text-slate-200']"
                >
                  <p :class="['font-medium text-slate-900 dark:text-slate-50']">
                    召回查询
                  </p>
                  <p class="break-words">
                    {{ recallQuery }}
                  </p>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
