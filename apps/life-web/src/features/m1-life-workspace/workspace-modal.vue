<script setup lang="ts">
interface Props {
  subtitle?: string
  title: string
}

withDefaults(defineProps<Props>(), {
  subtitle: '',
})

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <div
    :class="['fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 py-6 backdrop-blur-sm']"
    @click.self="emit('close')"
  >
    <section :class="['flex max-h-[min(90vh,56rem)] w-full max-w-4xl flex-col overflow-hidden rounded-7 border border-white/10 bg-white shadow-2xl dark:bg-slate-950']">
      <header :class="['flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800']">
        <div :class="['flex min-w-0 flex-col gap-1']">
          <h2 :class="['text-xl font-semibold text-slate-950 dark:text-slate-50']">
            {{ title }}
          </h2>
          <p
            v-if="subtitle"
            :class="['text-sm leading-6 text-slate-600 dark:text-slate-300']"
          >
            {{ subtitle }}
          </p>
        </div>

        <button
          :class="['inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-100']"
          type="button"
          @click="emit('close')"
        >
          ×
        </button>
      </header>

      <div :class="['min-h-0 flex-1 overflow-y-auto px-5 py-5']">
        <slot />
      </div>
    </section>
  </div>
</template>
