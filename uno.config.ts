import { defineConfig, presetMini } from 'unocss'

export default defineConfig({
  presets: [
    presetMini(),
  ],
  shortcuts: {
    'dlc-panel': 'rounded-6 bg-white/80 p-6 shadow-sm ring-1 ring-slate-200/70 backdrop-blur dark:bg-slate-900/80 dark:ring-slate-800',
  },
})
