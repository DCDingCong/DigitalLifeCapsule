<script setup lang="ts">
import type {
  LifePersonaMode,
  LifePersonaStability,
  LifeRecord,
  WorkspaceRecord,
} from '@digital-life-capsule/life-core'
import type {
  LifeMemoryProfile,
  RelationshipStage,
} from '@digital-life-capsule/life-memory'

interface Props {
  errorMessage: string | null
  isHydrating: boolean
  memoryCount: number
  memoryProfile: LifeMemoryProfile | null
  selectedLife: LifeRecord | null
  selectedWorkspace: WorkspaceRecord | null
  sessionCount: number
  statusMessage: string
  timelineCount: number
}

defineProps<Props>()

const relationshipStageLabels: Record<RelationshipStage, string> = {
  bonding: '建立连接',
  close: '亲密稳定',
  familiar: '熟悉',
  repairing: '修复中',
  strained: '紧张受损',
  stranger: '陌生',
}

const personaModeLabels: Record<LifePersonaMode, string> = {
  engaging: '投入交流',
  observing: '观察中',
  reflecting: '反思整理',
  supporting: '支持陪伴',
}

const personaStabilityLabels: Record<LifePersonaStability, string> = {
  steady: '稳定',
  strained: '紧绷',
  warming: '升温',
}
</script>

<template>
  <section :class="['grid gap-4 xl:grid-cols-[2fr_1fr]']">
    <article :class="['rounded-6 border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/80']">
      <div :class="['mb-4 flex flex-col gap-2']">
        <h2 :class="['text-lg font-semibold text-slate-900 dark:text-slate-100']">
          当前生命工作台
        </h2>
        <p :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']">
          {{ statusMessage }}
        </p>
      </div>

      <div
        v-if="selectedLife && selectedWorkspace"
        :class="['grid gap-4 sm:grid-cols-2']"
      >
        <div :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400']">
            生命
          </p>
          <h3 :class="['mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100']">
            {{ selectedLife.displayName }}
          </h3>
          <p :class="['mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300']">
            {{ selectedLife.summary || '当前还没有生命简介。' }}
          </p>
          <div :class="['mt-3 flex flex-wrap gap-2 text-xs']">
            <span :class="['rounded-full bg-cyan-100 px-3 py-1 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-200']">
              {{ personaModeLabels[selectedLife.personaState.mode] }}
            </span>
            <span :class="['rounded-full bg-slate-200 px-3 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-200']">
              {{ personaStabilityLabels[selectedLife.personaState.stability] }}
            </span>
            <span
              v-for="trait in selectedLife.persona.coreTraits.slice(0, 3)"
              :key="trait"
              :class="['rounded-full bg-emerald-100 px-3 py-1 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200']"
            >
              {{ trait }}
            </span>
          </div>
        </div>

        <div :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <p :class="['text-xs uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400']">
            工作空间
          </p>
          <h3 :class="['mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100']">
            {{ selectedWorkspace.displayName }}
          </h3>
          <p :class="['mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300']">
            生命来源：{{ selectedLife.source }}
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300']">
            自我定位：{{ selectedLife.selfModel.roleToUser }}
          </p>
          <p :class="['mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300']">
            回应风格：{{ selectedLife.persona.communicationStyle }}
          </p>
        </div>
      </div>

      <p
        v-else
        :class="['rounded-5 border border-dashed border-slate-300 px-4 py-6 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
      >
        请选择或创建一个生命，工作空间概览会在这里展开。
      </p>

      <div
        v-if="selectedLife && selectedWorkspace"
        :class="['mt-4 rounded-5 border border-dashed border-cyan-200 bg-cyan-50/70 px-4 py-3 text-sm leading-6 text-cyan-900 dark:border-cyan-900/80 dark:bg-cyan-950/30 dark:text-cyan-100']"
      >
        下一步建议：先在“人格档案”里补齐价值锚点和自我模型，再去“临时会话”发一条和情绪、关系或偏好相关的消息，观察人格状态与记忆召回是否一起进入模型回复。
      </div>
    </article>

    <article :class="['rounded-6 border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/80']">
      <h2 :class="['text-lg font-semibold text-slate-900 dark:text-slate-100']">
        阶段指标
      </h2>

      <div :class="['mt-4 grid grid-cols-2 gap-3']">
        <div :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <p :class="['text-xs text-slate-500 dark:text-slate-400']">
            结构化记忆
          </p>
          <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
            {{ memoryCount }}
          </p>
        </div>
        <div :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <p :class="['text-xs text-slate-500 dark:text-slate-400']">
            临时会话
          </p>
          <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
            {{ sessionCount }}
          </p>
        </div>
        <div :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <p :class="['text-xs text-slate-500 dark:text-slate-400']">
            长期记忆
          </p>
          <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
            {{ memoryProfile?.longTermCount ?? 0 }}
          </p>
        </div>
        <div :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <p :class="['text-xs text-slate-500 dark:text-slate-400']">
            时间线事件
          </p>
          <p :class="['mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100']">
            {{ timelineCount }}
          </p>
        </div>
      </div>

      <div
        v-if="selectedLife"
        :class="['mt-4 grid gap-3']"
      >
        <p :class="['rounded-4 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-900 dark:text-slate-300']">
          价值锚点：{{ selectedLife.persona.valueAnchors.join('、') || '尚未填写' }}
        </p>
        <p :class="['rounded-4 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-900 dark:text-slate-300']">
          不可妥协项：{{ selectedLife.selfModel.nonNegotiables.join('、') || '尚未填写' }}
        </p>
      </div>

      <div
        v-if="memoryProfile"
        :class="['mt-4 grid gap-3']"
      >
        <p :class="['rounded-4 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-900 dark:text-slate-300']">
          累计召回次数：{{ memoryProfile.totalRecallCount }}
        </p>
        <p
          v-if="memoryProfile.latestFacts[0]"
          :class="['rounded-4 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-900 dark:text-slate-300']"
        >
          最新事实：{{ memoryProfile.latestFacts[0].summary }}
        </p>
        <p
          v-if="memoryProfile.latestPreferences[0]"
          :class="['rounded-4 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-900 dark:text-slate-300']"
        >
          最新偏好：{{ memoryProfile.latestPreferences[0].summary }}
        </p>
        <p
          v-if="memoryProfile.relationshipState?.latestSummary"
          :class="['rounded-4 bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200']"
        >
          当前关系状态：{{ memoryProfile.relationshipState.latestSummary }}
        </p>
        <p
          v-if="memoryProfile.relationshipState"
          :class="['rounded-4 bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200']"
        >
          关系阶段：{{ relationshipStageLabels[memoryProfile.relationshipState.stage] }} · 信任 {{ memoryProfile.relationshipState.trustScore }} · 亲密 {{ memoryProfile.relationshipState.intimacyScore }} · 紧张 {{ memoryProfile.relationshipState.tensionScore }}
        </p>
        <p
          v-if="memoryProfile.latestRecalledAt"
          :class="['rounded-4 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-900 dark:text-slate-300']"
        >
          最近召回时间：{{ memoryProfile.latestRecalledAt }}
        </p>
      </div>

      <p
        v-if="isHydrating"
        :class="['mt-4 text-sm text-slate-500 dark:text-slate-400']"
      >
        正在恢复本地记录...
      </p>
      <p
        v-if="errorMessage"
        :class="['mt-4 rounded-4 bg-rose-50 px-3 py-2 text-sm leading-6 text-rose-700 dark:bg-rose-950/40 dark:text-rose-200']"
      >
        {{ errorMessage }}
      </p>
    </article>
  </section>
</template>
