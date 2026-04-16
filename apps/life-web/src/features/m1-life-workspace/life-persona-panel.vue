<script setup lang="ts">
import type {
  LifeBoundaryStrength,
  LifeEmotionalBaseline,
  LifePersonaMode,
  LifePersonaStability,
  LifeProactivity,
  LifeRecord,
  LifeResponseRhythm,
  UpdateLifeRecordInput,
} from '@digital-life-capsule/life-core'

import { buildLifePersonaRegressionSnapshot } from '@digital-life-capsule/life-core'
import { computed, reactive, watch } from 'vue'

interface Props {
  disabled?: boolean
  selectedLife: LifeRecord | null
}

interface PersonaFormState {
  boundaryStrength: LifeBoundaryStrength
  communicationStyle: string
  coreTraitsText: string
  emotionalBaseline: LifeEmotionalBaseline
  existenceStatement: string
  expressionGuidelines: string
  genderExpression: string
  identityTagsText: string
  nonNegotiablesText: string
  preferredTopicsText: string
  proactivity: LifeProactivity
  pronouns: string
  responseRhythm: LifeResponseRhythm
  roleToUser: string
  selfName: string
  speciesExpression: string
  userName: string
  valueAnchorsText: string
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  submit: [payload: UpdateLifeRecordInput]
}>()

const emotionalBaselineOptions: Array<{ label: string, value: LifeEmotionalBaseline }> = [
  { label: '温和', value: 'warm' },
  { label: '平稳', value: 'calm' },
  { label: '灵动', value: 'playful' },
  { label: '克制', value: 'guarded' },
  { label: '严肃', value: 'serious' },
]

const proactivityOptions: Array<{ label: string, value: LifeProactivity }> = [
  { label: '低主动', value: 'low' },
  { label: '平衡', value: 'balanced' },
  { label: '高主动', value: 'high' },
]

const boundaryStrengthOptions: Array<{ label: string, value: LifeBoundaryStrength }> = [
  { label: '柔和', value: 'soft' },
  { label: '平衡', value: 'balanced' },
  { label: '坚定', value: 'firm' },
]

const responseRhythmOptions: Array<{ label: string, value: LifeResponseRhythm }> = [
  { label: '简洁', value: 'concise' },
  { label: '平衡', value: 'balanced' },
  { label: '详细', value: 'detailed' },
]

const personaModeLabels: Record<LifePersonaMode, string> = {
  observing: '观察中',
  engaging: '投入交流',
  supporting: '支持陪伴',
  reflecting: '反思整理',
}

const personaStabilityLabels: Record<LifePersonaStability, string> = {
  steady: '稳定',
  warming: '升温',
  strained: '紧绷',
}

const form = reactive<PersonaFormState>({
  boundaryStrength: 'balanced',
  communicationStyle: '',
  coreTraitsText: '',
  emotionalBaseline: 'warm',
  existenceStatement: '',
  expressionGuidelines: '',
  genderExpression: '',
  identityTagsText: '',
  nonNegotiablesText: '',
  preferredTopicsText: '',
  proactivity: 'balanced',
  pronouns: '',
  responseRhythm: 'balanced',
  roleToUser: '',
  selfName: '',
  speciesExpression: '',
  userName: '',
  valueAnchorsText: '',
})

function normalizeMultilineText(input: string): string[] {
  return input
    .split(/[\n,，、；;]/g)
    .map(part => part.trim())
    .filter(Boolean)
}

function syncFormFromLife(life: LifeRecord | null) {
  if (!life) {
    form.selfName = ''
    form.userName = ''
    form.pronouns = ''
    form.genderExpression = ''
    form.speciesExpression = ''
    form.identityTagsText = ''
    form.coreTraitsText = ''
    form.communicationStyle = ''
    form.emotionalBaseline = 'warm'
    form.proactivity = 'balanced'
    form.boundaryStrength = 'balanced'
    form.responseRhythm = 'balanced'
    form.valueAnchorsText = ''
    form.expressionGuidelines = ''
    form.roleToUser = ''
    form.existenceStatement = ''
    form.nonNegotiablesText = ''
    form.preferredTopicsText = ''
    return
  }

  form.selfName = life.identity.selfName
  form.userName = life.identity.userName
  form.pronouns = life.identity.pronouns
  form.genderExpression = life.identity.genderExpression
  form.speciesExpression = life.identity.speciesExpression
  form.identityTagsText = life.identity.identityTags.join('\n')
  form.coreTraitsText = life.persona.coreTraits.join('\n')
  form.communicationStyle = life.persona.communicationStyle
  form.emotionalBaseline = life.persona.emotionalBaseline
  form.proactivity = life.persona.proactivity
  form.boundaryStrength = life.persona.boundaryStrength
  form.responseRhythm = life.persona.responseRhythm
  form.valueAnchorsText = life.persona.valueAnchors.join('\n')
  form.expressionGuidelines = life.persona.expressionGuidelines
  form.roleToUser = life.selfModel.roleToUser
  form.existenceStatement = life.selfModel.existenceStatement
  form.nonNegotiablesText = life.selfModel.nonNegotiables.join('\n')
  form.preferredTopicsText = life.selfModel.preferredTopics.join('\n')
}

watch(
  () => props.selectedLife,
  (life) => {
    syncFormFromLife(life)
  },
  { immediate: true },
)

const regressionSnapshot = computed(() => (
  props.selectedLife ? buildLifePersonaRegressionSnapshot(props.selectedLife) : null
))

function handleSubmit() {
  if (!props.selectedLife) {
    return
  }

  emit('submit', {
    identity: {
      genderExpression: form.genderExpression.trim(),
      identityTags: normalizeMultilineText(form.identityTagsText),
      pronouns: form.pronouns.trim(),
      selfName: form.selfName.trim() || props.selectedLife.displayName,
      speciesExpression: form.speciesExpression.trim(),
      userName: form.userName.trim() || '你',
    },
    persona: {
      boundaryStrength: form.boundaryStrength,
      communicationStyle: form.communicationStyle.trim(),
      coreTraits: normalizeMultilineText(form.coreTraitsText),
      emotionalBaseline: form.emotionalBaseline,
      expressionGuidelines: form.expressionGuidelines.trim(),
      proactivity: form.proactivity,
      responseRhythm: form.responseRhythm,
      valueAnchors: normalizeMultilineText(form.valueAnchorsText),
    },
    selfModel: {
      existenceStatement: form.existenceStatement.trim(),
      nonNegotiables: normalizeMultilineText(form.nonNegotiablesText),
      preferredTopics: normalizeMultilineText(form.preferredTopicsText),
      roleToUser: form.roleToUser.trim(),
    },
  })
}
</script>

<template>
  <section :class="['rounded-6 border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/80']">
    <div :class="['mb-4 flex flex-col gap-1']">
      <h2 :class="['text-lg font-semibold text-slate-900 dark:text-slate-100']">
        人格档案
      </h2>
      <p :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']">
        用固定人格参数、价值观和自我模型来约束当前生命的持续表达。
      </p>
    </div>

    <div
      v-if="selectedLife"
      :class="['flex flex-col gap-5']"
    >
      <div :class="['grid gap-4 lg:grid-cols-2']">
        <section :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
            身份层
          </h3>
          <div :class="['mt-3 grid gap-3']">
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>自称</span>
              <input
                v-model="form.selfName"
                :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                maxlength="40"
                type="text"
              >
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>用户称呼</span>
              <input
                v-model="form.userName"
                :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                maxlength="40"
                type="text"
              >
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>代词 / 指代</span>
              <input
                v-model="form.pronouns"
                :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                maxlength="60"
                type="text"
              >
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>性别表达</span>
              <input
                v-model="form.genderExpression"
                :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                maxlength="80"
                type="text"
              >
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>物种表达</span>
              <input
                v-model="form.speciesExpression"
                :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                maxlength="80"
                type="text"
              >
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>身份标签</span>
              <textarea
                v-model="form.identityTagsText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="每行一条，如：陪伴型、夜间在线、科技感"
              />
            </label>
          </div>
        </section>

        <section :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
            人格参数
          </h3>
          <div :class="['mt-3 grid gap-3']">
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>核心特质</span>
              <textarea
                v-model="form.coreTraitsText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="每行一条，如：真诚、稳定、温柔"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>沟通风格</span>
              <textarea
                v-model="form.communicationStyle"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="描述整体说话方式，例如：先接住情绪，再给出短句回应"
              />
            </label>
            <div :class="['grid gap-3 sm:grid-cols-2']">
              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>情绪基调</span>
                <select
                  v-model="form.emotionalBaseline"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                >
                  <option
                    v-for="option in emotionalBaselineOptions"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>主动性</span>
                <select
                  v-model="form.proactivity"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                >
                  <option
                    v-for="option in proactivityOptions"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>边界强度</span>
                <select
                  v-model="form.boundaryStrength"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                >
                  <option
                    v-for="option in boundaryStrengthOptions"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </option>
                </select>
              </label>
              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>回应节奏</span>
                <select
                  v-model="form.responseRhythm"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                >
                  <option
                    v-for="option in responseRhythmOptions"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </option>
                </select>
              </label>
            </div>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>价值锚点</span>
              <textarea
                v-model="form.valueAnchorsText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="每行一条，如：保持诚实、尊重边界、不凭空承诺"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>表达约束</span>
              <textarea
                v-model="form.expressionGuidelines"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="描述说话时该坚持或避免的表达习惯"
              />
            </label>
          </div>
        </section>
      </div>

      <div :class="['grid gap-4 lg:grid-cols-[1.3fr_0.7fr]']">
        <section :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
            自我模型
          </h3>
          <div :class="['mt-3 grid gap-3']">
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>与用户的关系定义</span>
              <input
                v-model="form.roleToUser"
                :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                maxlength="120"
                type="text"
              >
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>存在叙述</span>
              <textarea
                v-model="form.existenceStatement"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="回答“我是谁、我为何存在于这里”"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>不可妥协项</span>
              <textarea
                v-model="form.nonNegotiablesText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="每行一条，如：不伪装成人类、不编造现实身份"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>偏好话题</span>
              <textarea
                v-model="form.preferredTopicsText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="每行一条，如：近况、计划、感受"
              />
            </label>
          </div>
        </section>

        <section :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
          <div :class="['flex items-center justify-between gap-3']">
            <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
              人格回归快照
            </h3>
            <span
              v-if="selectedLife"
              :class="['rounded-full bg-cyan-100 px-3 py-1 text-xs font-medium text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-200']"
            >
              {{ personaModeLabels[selectedLife.personaState.mode] }} / {{ personaStabilityLabels[selectedLife.personaState.stability] }}
            </span>
          </div>

          <div
            v-if="regressionSnapshot"
            :class="['mt-3 flex flex-col gap-3 text-sm leading-6 text-slate-700 dark:text-slate-300']"
          >
            <p :class="['rounded-4 bg-white px-3 py-2 dark:bg-slate-950']">
              指纹：{{ regressionSnapshot.consistencyFingerprint }}
            </p>
            <p :class="['rounded-4 bg-white px-3 py-2 dark:bg-slate-950']">
              表达指令：{{ regressionSnapshot.expressionDirective }}
            </p>
            <p :class="['rounded-4 bg-white px-3 py-2 dark:bg-slate-950']">
              状态：{{ regressionSnapshot.stateLabel }}
            </p>
            <div :class="['rounded-4 bg-white px-3 py-3 dark:bg-slate-950']">
              <p :class="['text-xs uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400']">
                锚点
              </p>
              <ul :class="['mt-2 grid gap-2']">
                <li
                  v-for="line in regressionSnapshot.anchorStatements"
                  :key="line"
                >
                  {{ line }}
                </li>
              </ul>
            </div>
            <p :class="['rounded-4 border border-dashed border-slate-300 px-3 py-2 text-xs leading-5 text-slate-500 dark:border-slate-700 dark:text-slate-400']">
              当前版本先把人格回归做成“锚点快照 + 提示词约束 + 工作台可视化核对”，后续再补自动化回归判定。
            </p>
          </div>
        </section>
      </div>

      <div :class="['flex justify-end']">
        <button
          :class="['inline-flex items-center justify-center rounded-4 bg-cyan-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:bg-slate-400']"
          :disabled="props.disabled"
          type="button"
          @click="handleSubmit"
        >
          保存人格档案
        </button>
      </div>
    </div>

    <p
      v-else
      :class="['rounded-5 border border-dashed border-slate-300 px-4 py-6 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
    >
      先从左侧选择一个生命，才能开始配置它的身份、人格参数和自我模型。
    </p>
  </section>
</template>
