<script setup lang="ts">
interface Props {
  title: string
  subtitle: string
}

defineProps<Props>()
</script>

<template>
  <header :class="['flex flex-col gap-3']">
    <p :class="['text-sm tracking-[0.24em] text-slate-500 uppercase dark:text-slate-400']">
      DigitalLifeCapsule
    </p>
    <div :class="['flex flex-col gap-2']">
      <h1 :class="['text-4xl text-balance font-semibold text-slate-950 dark:text-slate-50']">
        {{ title }}
      </h1>
      <p :class="['max-w-3xl text-base leading-7 text-slate-600 dark:text-slate-300']">
        {{ subtitle }}
      </p>
    </div>
  </header>
</template>
