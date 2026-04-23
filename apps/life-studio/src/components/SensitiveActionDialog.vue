<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  confirmLabel?: string
  description: string
  isSubmitting?: boolean
  label?: string
  modelValue: boolean
  title: string
}>()

const emit = defineEmits<{
  'submit': [reason: string]
  'update:modelValue': [value: boolean]
}>()

const reason = ref('')

const canSubmit = computed(() => reason.value.trim().length > 0 && !props.isSubmitting)

watch(() => props.modelValue, (value) => {
  if (value)
    reason.value = ''
})

function closeDialog() {
  emit('update:modelValue', false)
}

function submitReason() {
  if (!canSubmit.value)
    return

  emit('submit', reason.value.trim())
}
</script>

<template>
  <Teleport to="body">
    <transition name="modal-fade">
      <div v-if="modelValue" class="modal-scrim" @click.self="closeDialog">
        <section class="modal-card">
          <header class="modal-card-header">
            <div>
              <p class="modal-eyebrow">
                敏感操作登记
              </p>
              <h2>{{ title }}</h2>
              <p>{{ description }}</p>
            </div>
          </header>

          <div class="modal-card-body">
            <label class="field-group">
              <span>{{ label ?? '复核原因' }}</span>
              <textarea
                v-model="reason"
                class="text-input text-input-area"
                rows="5"
                placeholder="请填写本次敏感操作的原因，提交后会进入审计。"
              />
            </label>
          </div>

          <div class="action-row modal-actions">
            <button class="ghost-button" type="button" @click="closeDialog">
              取消
            </button>
            <button class="primary-button" :disabled="!canSubmit" type="button" @click="submitReason">
              {{ isSubmitting ? '提交中…' : (confirmLabel ?? '提交并留痕') }}
            </button>
          </div>
        </section>
      </div>
    </transition>
  </Teleport>
</template>

<style scoped>
.modal-scrim {
  align-items: center;
  backdrop-filter: blur(14px);
  background:
    radial-gradient(circle at top, rgba(115, 131, 255, 0.12), transparent 36%),
    rgba(244, 247, 252, 0.48);
  display: flex;
  inset: 0;
  justify-content: center;
  padding: 1.5rem;
  position: fixed;
  z-index: 80;
}

.modal-card {
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.82);
  border-radius: 28px;
  box-shadow: 0 24px 64px rgba(49, 61, 109, 0.12);
  display: flex;
  flex-direction: column;
  max-height: min(680px, calc(100svh - 2rem));
  max-width: 560px;
  overflow: hidden;
  padding: 1.4rem;
  position: relative;
  width: min(560px, 100%);
}

.modal-card::before {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0.2));
  border-radius: inherit;
  content: '';
  inset: 0;
  pointer-events: none;
  position: absolute;
}

.modal-card > * {
  position: relative;
  z-index: 1;
}

.modal-card-header {
  margin-bottom: 1rem;
}

.modal-card-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.1rem;
}

.modal-eyebrow {
  color: var(--studio-danger);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  margin: 0 0 0.5rem;
  text-transform: uppercase;
}

.modal-card-header h2 {
  color: var(--studio-text);
  font-size: 1.5rem;
  letter-spacing: -0.04em;
  margin: 0 0 0.4rem;
}

.modal-card-header p {
  color: var(--studio-text-muted);
  line-height: 1.7;
  margin: 0;
}

.modal-actions {
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  justify-content: flex-end;
  margin-top: 1rem;
  padding-top: 1rem;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 220ms ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
