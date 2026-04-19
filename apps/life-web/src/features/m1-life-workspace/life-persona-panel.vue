<script setup lang="ts">
import type {
  LifeBoundaryStrength,
  LifeEmotionalBaseline,
  LifePersonaMode,
  LifePersonaStability,
  LifeProactiveSettings,
  LifeProactivity,
  LifeRecord,
  LifeResponseRhythm,
  ProactiveInteractionTaskTrigger,
  UpdateLifeRecordInput,
} from '@digital-life-capsule/life-core'
import type {
  LifeVoicePack,
  SpeechProviderCapabilitySummary,
  SpeechVoiceOption,
} from '../../../../../packages/life-speech/src/index'
import type { SelectedLifeVoiceAssetPackageDetail } from './use-m1-life-workspace-store'

import {
  buildLifePersonaRegressionSnapshot,
  resolveLifeProactiveSettings,
  resolveLifeSpeechSettings,
} from '@digital-life-capsule/life-core'
import { computed, reactive, ref, watch } from 'vue'

interface Props {
  activeVoicePackId?: null | string
  availableVoiceOptions?: SpeechVoiceOption[]
  disabled?: boolean
  isRefreshingVoiceOptions?: boolean
  selectedLife: LifeRecord | null
  speechPlaybackAvailable?: boolean
  speechPlaybackStatus?: 'failed' | 'idle' | 'playing' | 'synthesizing'
  speechPlaybackTargetId?: null | string
  speechVoiceDiscoveryCapability?: null | SpeechProviderCapabilitySummary
  speechVoiceOptionError?: null | string
  voiceAssetPackages?: SelectedLifeVoiceAssetPackageDetail[]
  voicePacks?: LifeVoicePack[]
}

interface PersonaFormState {
  autoPlayAssistant: boolean
  allowedProactiveTriggers: ProactiveInteractionTaskTrigger[]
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
  proactiveEnabled: boolean
  proactivity: LifeProactivity
  pronouns: string
  responseRhythm: LifeResponseRhythm
  roleToUser: string
  selfName: string
  speciesExpression: string
  speechEnabled: boolean
  userName: string
  valueAnchorsText: string
}

const props = withDefaults(defineProps<Props>(), {
  activeVoicePackId: null,
  availableVoiceOptions: () => [],
  disabled: false,
  isRefreshingVoiceOptions: false,
  speechPlaybackAvailable: false,
  speechPlaybackStatus: 'idle',
  speechPlaybackTargetId: null,
  speechVoiceDiscoveryCapability: null,
  speechVoiceOptionError: null,
  voiceAssetPackages: () => [],
  voicePacks: () => [],
})

const emit = defineEmits<{
  activateVoicePack: [voicePackId: string]
  createSampleVoicePack: [payload: {
    audioData: ArrayBuffer
    description?: string
    fileName: string
    language?: string
    mimeType: string
    model: string
    name: string
    previewText?: string
    rate: number
    sizeBytes: number
    voiceId: string
  }]
  createLocalAssetVoicePack: [payload: {
    assets: Array<{
      audioData: ArrayBuffer
      fileName: string
      mimeType: string
      sizeBytes: number
    }>
    description?: string
    language?: string
    model: string
    name: string
    previewText?: string
    rate: number
    voiceId: string
  }]
  importFinishedVoicePack: [payload: {
    fileName: string
    rawText: string
  }]
  exportVoicePack: [voicePackId: string]
  createVoicePack: [payload: {
    description?: string
    language?: string
    model: string
    name: string
    previewText?: string
    rate: number
    sourceType: 'provider-reference'
    voiceId: string
  }]
  previewVoicePack: [voicePackId: string]
  previewVoiceAssetPackage: [assetPackageId: string]
  previewVoiceReference: [payload: {
    model: string
    previewText: string
    rate: number
    targetId: string
    voiceId: string
  }]
  refreshVoiceOptions: []
  moveVoicePack: [payload: {
    direction: 'down' | 'up'
    voicePackId: string
  }]
  previewVoiceSample: [sampleId: string]
  removeVoicePack: [voicePackId: string]
  removeVoiceSample: [sampleId: string]
  setVoicePackPrimarySample: [payload: {
    sampleId: string
    voicePackId: string
  }]
  stopVoicePreview: []
  submit: [payload: UpdateLifeRecordInput]
  updateVoiceAssetPackage: [payload: {
    assetPackageId: string
    description?: string
    name?: string
  }]
  updateVoiceSample: [payload: {
    fileName?: string
    sampleId: string
  }]
  updateVoicePack: [payload: {
    description?: string
    name?: string
    previewText?: string
    voicePackId: string
  }]
}>()

const emotionalBaselineOptions: Array<{ label: string, value: LifeEmotionalBaseline }> = [
  { label: '温和', value: 'warm' },
  { label: '平静', value: 'calm' },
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
  engaging: '投入交流',
  observing: '观察中',
  reflecting: '反思整理',
  supporting: '支持陪伴',
}

const personaStabilityLabels: Record<LifePersonaStability, string> = {
  steady: '稳定',
  strained: '紧张',
  warming: '升温',
}

const proactiveTriggerOptions: Array<{
  description: string
  label: string
  value: ProactiveInteractionTaskTrigger
}> = [
  { label: '冷启动破冰', value: 'cold-start', description: '空会话静置一段时间后发送最轻量的破冰问候。' },
  { label: '摘要续接', value: 'digest-follow-up', description: '承接上次摘要里的未完问题或活跃话题。' },
  { label: '记忆跟进', value: 'memory-follow-up', description: '基于长期记忆做低压跟进。' },
  { label: '时间节点', value: 'timeline-check-in', description: '在重要记忆节点做克制触达。' },
  { label: '会话重开', value: 'session-reopen', description: '在较长时间未互动后轻量续接会话。' },
  { label: '固定时段', value: 'scheduled-check-in', description: '在固定时段做普通问候，不制造紧迫感。' },
]

const form = reactive<PersonaFormState>({
  autoPlayAssistant: false,
  allowedProactiveTriggers: [],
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
  proactiveEnabled: true,
  proactivity: 'balanced',
  pronouns: '',
  responseRhythm: 'balanced',
  roleToUser: '',
  selfName: '',
  speciesExpression: '',
  speechEnabled: false,
  userName: '',
  valueAnchorsText: '',
})

const samplePackDescription = ref('')
const samplePackName = ref('')
const samplePackPreviewText = ref('')
const samplePackVoiceId = ref('')
const sampleAudioFile = ref<File | null>(null)
const sampleAudioInputKey = ref(0)
const localAssetFiles = ref<File[]>([])
const localAssetInputKey = ref(0)
const localPackDescription = ref('')
const localPackName = ref('')
const localPackPreviewText = ref('')
const localPackVoiceId = ref('')
const finishedPackFile = ref<File | null>(null)
const finishedPackInputKey = ref(0)
const expandedAssetPackageIds = ref<string[]>([])
const editingAssetPackageDescription = ref('')
const editingAssetPackageId = ref<null | string>(null)
const editingAssetPackageName = ref('')
const editingSampleFileName = ref('')
const editingSampleId = ref<null | string>(null)
const editingVoicePackDescription = ref('')
const editingVoicePackId = ref<null | string>(null)
const editingVoicePackName = ref('')
const editingVoicePackPreviewText = ref('')

function normalizeMultilineText(input: string): string[] {
  return input
    .split(/[\n,，。、；;]/g)
    .map(part => part.trim())
    .filter(Boolean)
}

function syncFormFromLife(life: LifeRecord | null) {
  if (!life) {
    form.autoPlayAssistant = false
    form.allowedProactiveTriggers = [...proactiveTriggerOptions.map(option => option.value)]
    form.boundaryStrength = 'balanced'
    form.communicationStyle = ''
    form.coreTraitsText = ''
    form.emotionalBaseline = 'warm'
    form.existenceStatement = ''
    form.expressionGuidelines = ''
    form.genderExpression = ''
    form.identityTagsText = ''
    form.nonNegotiablesText = ''
    form.preferredTopicsText = ''
    form.proactiveEnabled = true
    form.proactivity = 'balanced'
    form.pronouns = ''
    form.responseRhythm = 'balanced'
    form.roleToUser = ''
    form.selfName = ''
    form.speciesExpression = ''
    form.speechEnabled = false
    form.userName = ''
    form.valueAnchorsText = ''
    return
  }

  const proactiveSettings = resolveLifeProactiveSettings(life)
  const speechSettings = resolveLifeSpeechSettings(life)

  form.autoPlayAssistant = speechSettings.autoPlayAssistant
  form.allowedProactiveTriggers = [...proactiveSettings.allowedTriggers]
  form.boundaryStrength = life.persona.boundaryStrength
  form.communicationStyle = life.persona.communicationStyle
  form.coreTraitsText = life.persona.coreTraits.join('\n')
  form.emotionalBaseline = life.persona.emotionalBaseline
  form.existenceStatement = life.selfModel.existenceStatement
  form.expressionGuidelines = life.persona.expressionGuidelines
  form.genderExpression = life.identity.genderExpression
  form.identityTagsText = life.identity.identityTags.join('\n')
  form.nonNegotiablesText = life.selfModel.nonNegotiables.join('\n')
  form.preferredTopicsText = life.selfModel.preferredTopics.join('\n')
  form.proactiveEnabled = proactiveSettings.enabled
  form.proactivity = life.persona.proactivity
  form.pronouns = life.identity.pronouns
  form.responseRhythm = life.persona.responseRhythm
  form.roleToUser = life.selfModel.roleToUser
  form.selfName = life.identity.selfName
  form.speciesExpression = life.identity.speciesExpression
  form.speechEnabled = speechSettings.enabled
  form.userName = life.identity.userName
  form.valueAnchorsText = life.persona.valueAnchors.join('\n')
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

const currentSpeechSettings = computed(() =>
  props.selectedLife ? resolveLifeSpeechSettings(props.selectedLife) : null,
)

function isVoicePackPlaying(voicePackId: string): boolean {
  return props.speechPlaybackTargetId === `voice-pack:${voicePackId}`
    && (props.speechPlaybackStatus === 'playing' || props.speechPlaybackStatus === 'synthesizing')
}

function isVoiceReferencePlaying(voiceId: string): boolean {
  return props.speechPlaybackTargetId === `voice-option:${voiceId}`
    && (props.speechPlaybackStatus === 'playing' || props.speechPlaybackStatus === 'synthesizing')
}

function isVoiceSamplePlaying(sampleId: string): boolean {
  return props.speechPlaybackTargetId === `voice-sample:${sampleId}`
    && (props.speechPlaybackStatus === 'playing' || props.speechPlaybackStatus === 'synthesizing')
}

function isVoiceAssetPackagePlaying(assetPackageId: string): boolean {
  return (props.speechPlaybackTargetId?.startsWith(`voice-asset-package:${assetPackageId}:`) ?? false)
    && (props.speechPlaybackStatus === 'playing' || props.speechPlaybackStatus === 'synthesizing')
}

function handlePreviewVoicePack(voicePackId: string) {
  if (isVoicePackPlaying(voicePackId)) {
    emit('stopVoicePreview')
    return
  }

  emit('previewVoicePack', voicePackId)
}

function handlePreviewVoiceAssetPackage(assetPackageId: string) {
  if (isVoiceAssetPackagePlaying(assetPackageId)) {
    emit('stopVoicePreview')
    return
  }

  emit('previewVoiceAssetPackage', assetPackageId)
}

function handlePreviewVoiceSample(sampleId: string) {
  if (isVoiceSamplePlaying(sampleId)) {
    emit('stopVoicePreview')
    return
  }

  emit('previewVoiceSample', sampleId)
}

function handlePreviewVoiceReference(option: SpeechVoiceOption) {
  if (isVoiceReferencePlaying(option.id)) {
    emit('stopVoicePreview')
    return
  }

  emit('previewVoiceReference', {
    model: currentSpeechSettings.value?.model ?? '',
    previewText: option.previewText,
    rate: currentSpeechSettings.value?.rate ?? 1,
    targetId: `voice-option:${option.id}`,
    voiceId: option.id,
  })
}

function handleCreateVoicePackFromOption(option: SpeechVoiceOption) {
  emit('createVoicePack', {
    description: option.description,
    language: option.language,
    model: currentSpeechSettings.value?.model ?? '',
    name: `${option.name} 引用`,
    previewText: option.previewText,
    rate: currentSpeechSettings.value?.rate ?? 1,
    sourceType: 'provider-reference',
    voiceId: option.id,
  })
}

function startEditVoicePack(voicePack: LifeVoicePack) {
  editingVoicePackDescription.value = voicePack.description
  editingVoicePackId.value = voicePack.voicePackId
  editingVoicePackName.value = voicePack.name
  editingVoicePackPreviewText.value = voicePack.previewText
}

function cancelEditVoicePack() {
  editingVoicePackDescription.value = ''
  editingVoicePackId.value = null
  editingVoicePackName.value = ''
  editingVoicePackPreviewText.value = ''
}

function toggleAssetPackageExpanded(assetPackageId: string) {
  if (expandedAssetPackageIds.value.includes(assetPackageId)) {
    expandedAssetPackageIds.value = expandedAssetPackageIds.value.filter(id => id !== assetPackageId)
    return
  }

  expandedAssetPackageIds.value = [...expandedAssetPackageIds.value, assetPackageId]
}

function startEditAssetPackage(detail: SelectedLifeVoiceAssetPackageDetail) {
  editingAssetPackageDescription.value = detail.assetPackage.description
  editingAssetPackageId.value = detail.assetPackage.assetPackageId
  editingAssetPackageName.value = detail.assetPackage.name
}

function cancelEditAssetPackage() {
  editingAssetPackageDescription.value = ''
  editingAssetPackageId.value = null
  editingAssetPackageName.value = ''
}

function submitAssetPackageEdit() {
  if (!editingAssetPackageId.value) {
    return
  }

  emit('updateVoiceAssetPackage', {
    assetPackageId: editingAssetPackageId.value,
    description: editingAssetPackageDescription.value.trim() || undefined,
    name: editingAssetPackageName.value.trim() || undefined,
  })
  cancelEditAssetPackage()
}

function startEditSample(sampleId: string, fileName: string) {
  editingSampleFileName.value = fileName
  editingSampleId.value = sampleId
}

function cancelEditSample() {
  editingSampleFileName.value = ''
  editingSampleId.value = null
}

function submitSampleEdit() {
  if (!editingSampleId.value) {
    return
  }

  emit('updateVoiceSample', {
    fileName: editingSampleFileName.value.trim() || undefined,
    sampleId: editingSampleId.value,
  })
  cancelEditSample()
}

function submitVoicePackEdit() {
  if (!editingVoicePackId.value) {
    return
  }

  emit('updateVoicePack', {
    description: editingVoicePackDescription.value.trim() || undefined,
    name: editingVoicePackName.value.trim() || undefined,
    previewText: editingVoicePackPreviewText.value.trim() || undefined,
    voicePackId: editingVoicePackId.value,
  })
  cancelEditVoicePack()
}

function handleSampleAudioChange(event: Event) {
  const target = event.target as HTMLInputElement | null
  sampleAudioFile.value = target?.files?.[0] ?? null
}

function handleLocalAssetFilesChange(event: Event) {
  const target = event.target as HTMLInputElement | null
  localAssetFiles.value = target?.files ? [...target.files] : []
}

function handleFinishedPackFileChange(event: Event) {
  const target = event.target as HTMLInputElement | null
  finishedPackFile.value = target?.files?.[0] ?? null
}

async function handleCreateSampleVoicePack() {
  const sampleFile = sampleAudioFile.value
  const voiceId = samplePackVoiceId.value.trim()

  if (!sampleFile || !voiceId) {
    return
  }

  const audioData = await sampleFile.arrayBuffer()
  const referenceOption = props.availableVoiceOptions.find(option => option.id === voiceId)

  emit('createSampleVoicePack', {
    audioData,
    description: samplePackDescription.value.trim() || undefined,
    fileName: sampleFile.name,
    language: referenceOption?.language,
    mimeType: sampleFile.type || 'audio/mpeg',
    model: currentSpeechSettings.value?.model ?? '',
    name: samplePackName.value.trim() || `${sampleFile.name} 样本`,
    previewText: samplePackPreviewText.value.trim() || undefined,
    rate: currentSpeechSettings.value?.rate ?? 1,
    sizeBytes: sampleFile.size,
    voiceId,
  })

  samplePackDescription.value = ''
  samplePackName.value = ''
  samplePackPreviewText.value = ''
  samplePackVoiceId.value = ''
  sampleAudioFile.value = null
  sampleAudioInputKey.value += 1
}

async function handleCreateLocalAssetVoicePack() {
  const voiceId = localPackVoiceId.value.trim()

  if (localAssetFiles.value.length === 0 || !voiceId) {
    return
  }

  const referenceOption = props.availableVoiceOptions.find(option => option.id === voiceId)
  const assets = await Promise.all(localAssetFiles.value.map(async file => ({
    audioData: await file.arrayBuffer(),
    fileName: file.name,
    mimeType: file.type || 'audio/mpeg',
    sizeBytes: file.size,
  })))

  emit('createLocalAssetVoicePack', {
    assets,
    description: localPackDescription.value.trim() || undefined,
    language: referenceOption?.language,
    model: currentSpeechSettings.value?.model ?? '',
    name: localPackName.value.trim() || '本地资产语音包',
    previewText: localPackPreviewText.value.trim() || undefined,
    rate: currentSpeechSettings.value?.rate ?? 1,
    voiceId,
  })

  localAssetFiles.value = []
  localAssetInputKey.value += 1
  localPackDescription.value = ''
  localPackName.value = ''
  localPackPreviewText.value = ''
  localPackVoiceId.value = ''
}

async function handleImportFinishedVoicePack() {
  const targetFile = finishedPackFile.value

  if (!targetFile) {
    return
  }

  emit('importFinishedVoicePack', {
    fileName: targetFile.name,
    rawText: await targetFile.text(),
  })

  finishedPackFile.value = null
  finishedPackInputKey.value += 1
}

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
    proactiveSettings: {
      allowedTriggers: form.proactiveEnabled ? form.allowedProactiveTriggers : [],
      enabled: form.proactiveEnabled,
    } satisfies Partial<LifeProactiveSettings>,
    selfModel: {
      existenceStatement: form.existenceStatement.trim(),
      nonNegotiables: normalizeMultilineText(form.nonNegotiablesText),
      preferredTopics: normalizeMultilineText(form.preferredTopicsText),
      roleToUser: form.roleToUser.trim(),
    },
    speechSettings: {
      autoPlayAssistant: form.autoPlayAssistant,
      enabled: form.speechEnabled,
    },
  })
}

function toggleProactiveTrigger(trigger: ProactiveInteractionTaskTrigger) {
  if (form.allowedProactiveTriggers.includes(trigger)) {
    form.allowedProactiveTriggers = form.allowedProactiveTriggers.filter(value => value !== trigger)
    return
  }

  form.allowedProactiveTriggers = [...form.allowedProactiveTriggers, trigger]
}
</script>

<template>
  <section :class="['rounded-6 border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/80']">
    <div :class="['mb-4 flex flex-col gap-1']">
      <h2 :class="['text-lg font-semibold text-slate-900 dark:text-slate-100']">
        人格档案
      </h2>
      <p :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']">
        用固定人格参数、价值锚点和自我模型约束当前生命的持续表达。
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
                placeholder="每行一条"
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
                placeholder="每行一条"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>沟通风格</span>
              <textarea
                v-model="form.communicationStyle"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="描述整体说话方式"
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
                placeholder="每行一条"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>表达约束</span>
              <textarea
                v-model="form.expressionGuidelines"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="描述说话时要坚持或避免的习惯"
              />
            </label>
          </div>
        </section>
      </div>

      <section :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <div :class="['flex items-start justify-between gap-3']">
          <div>
            <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
              主动触达
            </h3>
            <p :class="['mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300']">
              用最小设置控制哪些主动触发源可以进入调度。
            </p>
          </div>
          <label :class="['inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200']">
            <input
              v-model="form.proactiveEnabled"
              :class="['h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 dark:border-slate-700']"
              :disabled="props.disabled"
              type="checkbox"
            >
            <span>{{ form.proactiveEnabled ? '已启用' : '已关闭' }}</span>
          </label>
        </div>

        <div
          :class="[
            'mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3',
            !form.proactiveEnabled ? 'opacity-60' : '',
          ]"
        >
          <label
            v-for="option in proactiveTriggerOptions"
            :key="option.value"
            :class="['rounded-4 border border-slate-200 bg-white px-3 py-3 text-sm transition dark:border-slate-700 dark:bg-slate-950']"
          >
            <div :class="['flex items-start gap-3']">
              <input
                :checked="form.allowedProactiveTriggers.includes(option.value)"
                :class="['mt-1 h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 dark:border-slate-700']"
                :disabled="props.disabled || !form.proactiveEnabled"
                type="checkbox"
                @change="toggleProactiveTrigger(option.value)"
              >
              <div :class="['grid gap-1']">
                <span :class="['font-medium text-slate-800 dark:text-slate-100']">
                  {{ option.label }}
                </span>
                <span :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']">
                  {{ option.description }}
                </span>
              </div>
            </div>
          </label>
        </div>
      </section>

      <section :class="['rounded-5 bg-slate-50 p-4 dark:bg-slate-900']">
        <div :class="['flex items-start justify-between gap-3']">
          <div>
            <h3 :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
              语音表达
            </h3>
            <p :class="['mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300']">
              每个数字生命都可以绑定自己的语音包。消息自动播报默认关闭，只有主动开启后才会生效。
            </p>
          </div>
          <div :class="['grid gap-2 text-right']">
            <label :class="['inline-flex items-center justify-end gap-2 text-sm font-medium text-slate-700 dark:text-slate-200']">
              <input
                v-model="form.speechEnabled"
                :class="['h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 dark:border-slate-700']"
                :disabled="props.disabled"
                type="checkbox"
              >
              <span>{{ form.speechEnabled ? '语音已启用' : '语音已关闭' }}</span>
            </label>
            <label :class="['inline-flex items-center justify-end gap-2 text-sm font-medium text-slate-700 dark:text-slate-200']">
              <input
                v-model="form.autoPlayAssistant"
                :class="['h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 dark:border-slate-700']"
                :disabled="props.disabled || !form.speechEnabled"
                type="checkbox"
              >
              <span>{{ form.autoPlayAssistant ? '回复后自动播报' : '仅手动播报' }}</span>
            </label>
          </div>
        </div>

        <div :class="['mt-4 grid gap-4 xl:grid-cols-[1.05fr_0.95fr]']">
          <section :class="['rounded-4 border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950']">
            <div :class="['flex items-center justify-between gap-3']">
              <div>
                <p :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
                  当前生命语音包
                </p>
                <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                  激活后会把这套语音参数回写到当前生命的语音设置里。
                </p>
              </div>
              <span :class="['rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300']">
                {{ props.voicePacks.length }} 个
              </span>
            </div>

            <div
              v-if="props.voicePacks.length > 0"
              :class="['mt-3 grid gap-3']"
            >
              <article
                v-for="voicePack in props.voicePacks"
                :key="voicePack.voicePackId"
                :class="['rounded-4 border border-slate-200 px-3 py-3 dark:border-slate-800']"
              >
                <div :class="['flex items-start justify-between gap-3']">
                  <div :class="['min-w-0']">
                    <p :class="['truncate text-sm font-semibold text-slate-900 dark:text-slate-100']">
                      {{ voicePack.name }}
                    </p>
                    <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                      {{ voicePack.description }}
                    </p>
                    <p :class="['mt-2 text-[11px] leading-5 text-slate-400 dark:text-slate-500']">
                      voice={{ voicePack.voiceId }} | model={{ voicePack.model || '跟随当前 provider 默认模型' }} | rate={{ voicePack.rate.toFixed(2) }}
                    </p>
                    <p
                      v-if="voicePack.sample"
                      :class="['mt-2 text-[11px] leading-5 text-slate-400 dark:text-slate-500']"
                    >
                      样本={{ voicePack.sample.fileName }} | {{ voicePack.sample.mimeType }} | {{ voicePack.sample.sizeBytes }} bytes
                    </p>
                    <p
                      v-if="voicePack.primarySampleId"
                      :class="['mt-1 text-[11px] leading-5 text-slate-400 dark:text-slate-500']"
                    >
                      主预览资产={{ voicePack.primarySampleId }}
                    </p>
                  </div>
                  <span
                    :class="[
                      'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium',
                      props.activeVoicePackId === voicePack.voicePackId
                        ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-200'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
                    ]"
                  >
                    {{ props.activeVoicePackId === voicePack.voicePackId ? '当前' : voicePack.sourceType }}
                  </span>
                </div>

                <div :class="['mt-3 flex flex-wrap gap-2']">
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled || voicePack.sortOrder <= 0"
                    type="button"
                    @click="emit('moveVoicePack', { direction: 'up', voicePackId: voicePack.voicePackId })"
                  >
                    上移
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled || voicePack.sortOrder >= props.voicePacks.length - 1"
                    type="button"
                    @click="emit('moveVoicePack', { direction: 'down', voicePackId: voicePack.voicePackId })"
                  >
                    下移
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled || props.activeVoicePackId === voicePack.voicePackId"
                    type="button"
                    @click="emit('activateVoicePack', voicePack.voicePackId)"
                  >
                    设为当前
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled || !props.speechPlaybackAvailable"
                    type="button"
                    @click="handlePreviewVoicePack(voicePack.voicePackId)"
                  >
                    {{ isVoicePackPlaying(voicePack.voicePackId) ? '停止试听' : '试听' }}
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled"
                    type="button"
                    @click="startEditVoicePack(voicePack)"
                  >
                    编辑
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled"
                    type="button"
                    @click="emit('exportVoicePack', voicePack.voicePackId)"
                  >
                    导出 v1
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:border-rose-400 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/70 dark:text-rose-200 dark:hover:text-rose-100']"
                    :disabled="props.disabled"
                    type="button"
                    @click="emit('removeVoicePack', voicePack.voicePackId)"
                  >
                    删除
                  </button>
                </div>
              </article>
            </div>

            <p
              v-else
              :class="['mt-3 rounded-4 border border-dashed border-slate-300 px-3 py-4 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
            >
              当前生命还没有可用语音包。完成一次初始化后，会自动补入默认语音包。
            </p>

            <div
              v-if="editingVoicePackId"
              :class="['mt-4 rounded-4 border border-cyan-200 bg-cyan-50/70 p-3 dark:border-cyan-900/60 dark:bg-cyan-950/20']"
            >
              <div :class="['flex items-center justify-between gap-3']">
                <div>
                  <p :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
                    编辑语音包
                  </p>
                  <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                    可调整显示名称、摘要描述和试听文案，不改底层 provider voiceId。
                  </p>
                </div>
                <button
                  :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-500 hover:text-slate-900 dark:border-slate-700 dark:text-slate-200 dark:hover:text-slate-100']"
                  type="button"
                  @click="cancelEditVoicePack"
                >
                  取消
                </button>
              </div>

              <div :class="['mt-3 grid gap-3']">
                <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                  <span>语音包名称</span>
                  <input
                    v-model="editingVoicePackName"
                    :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                    :disabled="props.disabled"
                    maxlength="40"
                    type="text"
                  >
                </label>
                <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                  <span>简介</span>
                  <textarea
                    v-model="editingVoicePackDescription"
                    :class="['min-h-18 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                    :disabled="props.disabled"
                  />
                </label>
                <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                  <span>试听文案</span>
                  <textarea
                    v-model="editingVoicePackPreviewText"
                    :class="['min-h-18 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                    :disabled="props.disabled"
                  />
                </label>
              </div>

              <div :class="['mt-3 flex flex-wrap justify-end gap-2']">
                <button
                  :class="['inline-flex items-center justify-center rounded-3 border border-cyan-500 bg-cyan-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50']"
                  :disabled="props.disabled"
                  type="button"
                  @click="submitVoicePackEdit"
                >
                  保存语音包
                </button>
              </div>
            </div>
          </section>

          <section :class="['rounded-4 border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950']">
            <div :class="['flex items-center justify-between gap-3']">
              <div>
                <p :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
                  Provider 默认声音
                </p>
                <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                  当前优先读取动态发现结果；发现失败时回退到内置 voice 列表。
                </p>
              </div>
              <div :class="['flex items-center gap-2']">
                <span :class="['rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300']">
                  {{ props.availableVoiceOptions.length }} 个
                </span>
                <span
                  :class="[
                    'rounded-full px-2.5 py-1 text-[11px] font-medium',
                    props.speechVoiceDiscoveryCapability?.discoveryMode === 'dynamic'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                  ]"
                >
                  {{ props.speechVoiceDiscoveryCapability?.statusLabel ?? '当前未配置独立语音模型' }}
                </span>
                <button
                  :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                  :disabled="props.disabled || props.isRefreshingVoiceOptions"
                  type="button"
                  @click="emit('refreshVoiceOptions')"
                >
                  {{ props.isRefreshingVoiceOptions ? '刷新中' : '刷新列表' }}
                </button>
              </div>
            </div>

            <p
              v-if="props.speechVoiceOptionError"
              :class="['mt-3 rounded-4 border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200']"
            >
              {{ props.speechVoiceOptionError }}
            </p>

            <p
              v-if="props.speechVoiceDiscoveryCapability?.statusReason"
              :class="['mt-3 rounded-4 border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300']"
            >
              {{ props.speechVoiceDiscoveryCapability.statusReason }}
            </p>

            <div :class="['mt-3 grid gap-3']">
              <article
                v-for="option in props.availableVoiceOptions"
                :key="option.id"
                :class="['rounded-4 border border-slate-200 px-3 py-3 dark:border-slate-800']"
              >
                <div :class="['flex items-start justify-between gap-3']">
                  <div :class="['min-w-0']">
                    <p :class="['truncate text-sm font-semibold text-slate-900 dark:text-slate-100']">
                      {{ option.name }}
                    </p>
                    <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                      {{ option.description }}
                    </p>
                    <p :class="['mt-2 text-[11px] leading-5 text-slate-400 dark:text-slate-500']">
                      voice={{ option.id }} | {{ option.language }}
                    </p>
                  </div>
                </div>

                <div :class="['mt-3 flex flex-wrap gap-2']">
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled || !props.speechPlaybackAvailable"
                    type="button"
                    @click="handlePreviewVoiceReference(option)"
                  >
                    {{ isVoiceReferencePlaying(option.id) ? '停止试听' : '试听' }}
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled"
                    type="button"
                    @click="handleCreateVoicePackFromOption(option)"
                  >
                    引用到当前生命
                  </button>
                </div>
              </article>
            </div>
          </section>

          <section :class="['rounded-4 border border-slate-200 bg-white p-3 xl:col-span-2 dark:border-slate-700 dark:bg-slate-950']">
            <div>
              <p :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
                成品语音包导入
              </p>
              <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                导入一个已封装好的 JSON 语音包，不做训练，直接把其中的元数据和音频资产挂到当前生命。
              </p>
            </div>

            <div :class="['mt-3 flex flex-wrap items-center gap-3']">
              <input
                :key="finishedPackInputKey"
                :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                accept=".json,application/json"
                type="file"
                @change="handleFinishedPackFileChange"
              >
              <button
                :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                :disabled="props.disabled || !finishedPackFile"
                type="button"
                @click="handleImportFinishedVoicePack"
              >
                导入成品语音包
              </button>
              <p
                v-if="finishedPackFile"
                :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']"
              >
                已选择 {{ finishedPackFile.name }}
              </p>
            </div>
          </section>

          <section :class="['rounded-4 border border-slate-200 bg-white p-3 xl:col-span-2 dark:border-slate-700 dark:bg-slate-950']">
            <div>
              <p :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
                样本式导入
              </p>
              <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                先导入参考音频，再绑定一个 provider voice 作为当前生命的 user-imported 语音包。
              </p>
            </div>

            <div :class="['mt-3 grid gap-3 lg:grid-cols-2']">
              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>样本音频</span>
                <input
                  :key="sampleAudioInputKey"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                  accept="audio/*"
                  type="file"
                  @change="handleSampleAudioChange"
                >
              </label>

              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>绑定 provider voice</span>
                <select
                  v-model="samplePackVoiceId"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                >
                  <option value="">
                    请选择一个 voice
                  </option>
                  <option
                    v-for="option in props.availableVoiceOptions"
                    :key="option.id"
                    :value="option.id"
                  >
                    {{ option.name }} / {{ option.id }}
                  </option>
                </select>
              </label>

              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>语音包名称</span>
                <input
                  v-model="samplePackName"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                  maxlength="60"
                  type="text"
                >
              </label>

              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>描述</span>
                <input
                  v-model="samplePackDescription"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                  maxlength="120"
                  type="text"
                >
              </label>
            </div>

            <label :class="['mt-3 flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>试听文案</span>
              <textarea
                v-model="samplePackPreviewText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="留空时沿用 provider 默认试听文案"
              />
            </label>

            <div :class="['mt-3 flex flex-wrap items-center gap-3']">
              <p
                v-if="sampleAudioFile"
                :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']"
              >
                已选择 {{ sampleAudioFile.name }} / {{ sampleAudioFile.type || 'audio/*' }} / {{ sampleAudioFile.size }} bytes
              </p>
              <button
                :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                :disabled="props.disabled || !sampleAudioFile || !samplePackVoiceId"
                type="button"
                @click="handleCreateSampleVoicePack"
              >
                导入为样本语音包
              </button>
            </div>
          </section>

          <section :class="['rounded-4 border border-slate-200 bg-white p-3 xl:col-span-2 dark:border-slate-700 dark:bg-slate-950']">
            <div>
              <p :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
                本地资产包
              </p>
              <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                把多个本地音频文件托管到当前生命的资产包，再绑定一个 provider voice 作为实际播报声线。
              </p>
            </div>

            <div :class="['mt-3 grid gap-3 lg:grid-cols-2']">
              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>本地音频文件</span>
                <input
                  :key="localAssetInputKey"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                  accept="audio/*"
                  multiple
                  type="file"
                  @change="handleLocalAssetFilesChange"
                >
              </label>

              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>绑定 provider voice</span>
                <select
                  v-model="localPackVoiceId"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                >
                  <option value="">
                    请选择一个 voice
                  </option>
                  <option
                    v-for="option in props.availableVoiceOptions"
                    :key="`local-${option.id}`"
                    :value="option.id"
                  >
                    {{ option.name }} / {{ option.id }}
                  </option>
                </select>
              </label>

              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>语音包名称</span>
                <input
                  v-model="localPackName"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                  maxlength="60"
                  type="text"
                >
              </label>

              <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                <span>描述</span>
                <input
                  v-model="localPackDescription"
                  :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                  :disabled="props.disabled"
                  maxlength="120"
                  type="text"
                >
              </label>
            </div>

            <label :class="['mt-3 flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>试听文案</span>
              <textarea
                v-model="localPackPreviewText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="留空时沿用 provider 默认试听文案"
              />
            </label>

            <div :class="['mt-3 flex flex-wrap items-center gap-3']">
              <p
                v-if="localAssetFiles.length > 0"
                :class="['text-xs leading-5 text-slate-500 dark:text-slate-400']"
              >
                已托管 {{ localAssetFiles.length }} 个本地文件，共 {{ localAssetFiles.reduce((total, file) => total + file.size, 0) }} bytes
              </p>
              <button
                :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                :disabled="props.disabled || localAssetFiles.length === 0 || !localPackVoiceId"
                type="button"
                @click="handleCreateLocalAssetVoicePack"
              >
                导入为本地资产包
              </button>
            </div>
          </section>

          <section :class="['rounded-4 border border-slate-200 bg-white p-3 xl:col-span-2 dark:border-slate-700 dark:bg-slate-950']">
            <div :class="['flex items-start justify-between gap-3']">
              <div>
                <p :class="['text-sm font-semibold text-slate-900 dark:text-slate-100']">
                  已托管语音资产包
                </p>
                <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                  默认只展示资产包摘要。展开后可以逐个试听、重命名、删除，并指定主预览资产。
                </p>
              </div>
              <span :class="['rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300']">
                格式 v1
              </span>
            </div>

            <div
              v-if="props.voiceAssetPackages.length > 0"
              :class="['mt-3 grid gap-3']"
            >
              <article
                v-for="detail in props.voiceAssetPackages"
                :key="detail.assetPackage.assetPackageId"
                :class="['rounded-4 border border-slate-200 px-3 py-3 dark:border-slate-800']"
              >
                <div :class="['flex items-start justify-between gap-3']">
                  <div :class="['min-w-0']">
                    <p :class="['truncate text-sm font-semibold text-slate-900 dark:text-slate-100']">
                      {{ detail.assetPackage.name }}
                    </p>
                    <p :class="['mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400']">
                      {{ detail.assetPackage.description }}
                    </p>
                    <p :class="['mt-2 text-[11px] leading-5 text-slate-400 dark:text-slate-500']">
                      source={{ detail.assetPackage.sourceType }} | assets={{ detail.samples.length }} | updatedAt={{ detail.assetPackage.updatedAt }}
                    </p>
                    <p
                      v-if="detail.linkedVoicePacks[0]"
                      :class="['mt-1 text-[11px] leading-5 text-slate-400 dark:text-slate-500']"
                    >
                      关联语音包={{ detail.linkedVoicePacks[0].name }} | 主预览={{ detail.linkedVoicePacks[0].sample?.fileName || '未设置' }}
                    </p>
                  </div>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    type="button"
                    @click="toggleAssetPackageExpanded(detail.assetPackage.assetPackageId)"
                  >
                    {{ expandedAssetPackageIds.includes(detail.assetPackage.assetPackageId) ? '收起' : '展开' }}
                  </button>
                </div>

                <div :class="['mt-3 flex flex-wrap gap-2']">
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled || !props.speechPlaybackAvailable || detail.samples.length === 0"
                    type="button"
                    @click="handlePreviewVoiceAssetPackage(detail.assetPackage.assetPackageId)"
                  >
                    {{ isVoiceAssetPackagePlaying(detail.assetPackage.assetPackageId) ? '停止整包试听' : '顺序试听' }}
                  </button>
                  <button
                    :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                    :disabled="props.disabled"
                    type="button"
                    @click="startEditAssetPackage(detail)"
                  >
                    编辑资产包
                  </button>
                </div>

                <div
                  v-if="editingAssetPackageId === detail.assetPackage.assetPackageId"
                  :class="['mt-3 grid gap-3 rounded-4 border border-cyan-200 bg-cyan-50/70 p-3 dark:border-cyan-900/60 dark:bg-cyan-950/20']"
                >
                  <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                    <span>资产包名称</span>
                    <input
                      v-model="editingAssetPackageName"
                      :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                      :disabled="props.disabled"
                      type="text"
                    >
                  </label>
                  <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                    <span>资产包描述</span>
                    <textarea
                      v-model="editingAssetPackageDescription"
                      :class="['min-h-18 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                      :disabled="props.disabled"
                    />
                  </label>
                  <div :class="['flex flex-wrap justify-end gap-2']">
                    <button
                      :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-500 hover:text-slate-900 dark:border-slate-700 dark:text-slate-200 dark:hover:text-slate-100']"
                      type="button"
                      @click="cancelEditAssetPackage"
                    >
                      取消
                    </button>
                    <button
                      :class="['inline-flex items-center justify-center rounded-3 border border-cyan-500 bg-cyan-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50']"
                      :disabled="props.disabled"
                      type="button"
                      @click="submitAssetPackageEdit"
                    >
                      保存资产包
                    </button>
                  </div>
                </div>

                <div
                  v-if="expandedAssetPackageIds.includes(detail.assetPackage.assetPackageId)"
                  :class="['mt-3 grid gap-2']"
                >
                  <article
                    v-for="sample in detail.samples"
                    :key="sample.sampleId"
                    :class="['rounded-4 border border-dashed border-slate-200 px-3 py-3 dark:border-slate-800']"
                  >
                    <div :class="['flex items-start justify-between gap-3']">
                      <div :class="['min-w-0']">
                        <p :class="['truncate text-sm font-medium text-slate-900 dark:text-slate-100']">
                          {{ sample.fileName }}
                        </p>
                        <p :class="['mt-1 text-[11px] leading-5 text-slate-400 dark:text-slate-500']">
                          {{ sample.mimeType }} | {{ sample.sizeBytes }} bytes
                        </p>
                        <p
                          v-if="detail.linkedVoicePacks[0]?.primarySampleId === sample.sampleId"
                          :class="['mt-1 text-[11px] leading-5 text-cyan-600 dark:text-cyan-300']"
                        >
                          当前主预览资产
                        </p>
                      </div>
                    </div>

                    <div :class="['mt-3 flex flex-wrap gap-2']">
                      <button
                        :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                        :disabled="props.disabled || !props.speechPlaybackAvailable"
                        type="button"
                        @click="handlePreviewVoiceSample(sample.sampleId)"
                      >
                        {{ isVoiceSamplePlaying(sample.sampleId) ? '停止试听' : '试听' }}
                      </button>
                      <button
                        v-if="detail.linkedVoicePacks[0]"
                        :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                        :disabled="props.disabled || detail.linkedVoicePacks[0].primarySampleId === sample.sampleId"
                        type="button"
                        @click="emit('setVoicePackPrimarySample', { sampleId: sample.sampleId, voicePackId: detail.linkedVoicePacks[0].voicePackId })"
                      >
                        设为主预览
                      </button>
                      <button
                        :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-500 hover:text-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:text-cyan-300']"
                        :disabled="props.disabled"
                        type="button"
                        @click="startEditSample(sample.sampleId, sample.fileName)"
                      >
                        重命名
                      </button>
                      <button
                        :class="['inline-flex items-center justify-center rounded-3 border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:border-rose-400 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/70 dark:text-rose-200 dark:hover:text-rose-100']"
                        :disabled="props.disabled"
                        type="button"
                        @click="emit('removeVoiceSample', sample.sampleId)"
                      >
                        删除资产
                      </button>
                    </div>

                    <div
                      v-if="editingSampleId === sample.sampleId"
                      :class="['mt-3 grid gap-3 rounded-4 border border-cyan-200 bg-cyan-50/70 p-3 dark:border-cyan-900/60 dark:bg-cyan-950/20']"
                    >
                      <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
                        <span>文件名</span>
                        <input
                          v-model="editingSampleFileName"
                          :class="['rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                          :disabled="props.disabled"
                          type="text"
                        >
                      </label>
                      <div :class="['flex flex-wrap justify-end gap-2']">
                        <button
                          :class="['inline-flex items-center justify-center rounded-3 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-500 hover:text-slate-900 dark:border-slate-700 dark:text-slate-200 dark:hover:text-slate-100']"
                          type="button"
                          @click="cancelEditSample"
                        >
                          取消
                        </button>
                        <button
                          :class="['inline-flex items-center justify-center rounded-3 border border-cyan-500 bg-cyan-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50']"
                          :disabled="props.disabled"
                          type="button"
                          @click="submitSampleEdit"
                        >
                          保存文件名
                        </button>
                      </div>
                    </div>
                  </article>

                  <p
                    v-if="detail.samples.length === 0"
                    :class="['rounded-4 border border-dashed border-slate-300 px-3 py-4 text-xs leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
                  >
                    当前资产包还没有托管本地音频。它仍然可以作为纯 provider 引用包保留和导出。
                  </p>
                </div>
              </article>
            </div>

            <p
              v-else
              :class="['mt-3 rounded-4 border border-dashed border-slate-300 px-3 py-4 text-sm leading-6 text-slate-500 dark:border-slate-700 dark:text-slate-400']"
            >
              当前还没有可管理的语音资产包。导入样本、本地资产包或成品语音包后，会在这里统一维护。
            </p>
          </section>
        </div>
      </section>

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
                placeholder="回答我是谁、为何存在于这里"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>不可妥协项</span>
              <textarea
                v-model="form.nonNegotiablesText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="每行一条"
              />
            </label>
            <label :class="['flex flex-col gap-2 text-sm text-slate-700 dark:text-slate-200']">
              <span>偏好话题</span>
              <textarea
                v-model="form.preferredTopicsText"
                :class="['min-h-20 rounded-4 border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100']"
                :disabled="props.disabled"
                placeholder="每行一条"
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
      先从左侧选择一个生命，才能开始配置它的身份、人格参数和语音表达。
    </p>
  </section>
</template>
