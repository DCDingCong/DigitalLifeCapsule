import { fileURLToPath, URL } from 'node:url'

import Unocss from '@unocss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('@duckdb/duckdb-wasm')
            || id.includes('@digital-life-capsule/life-memory-duckdb')
            || id.includes('/packages/life-memory-duckdb/')
          ) {
            return 'duckdb-memory'
          }

          if (id.includes('/node_modules/vue/') || id.includes('/node_modules/@vue/')) {
            return 'vue-core'
          }

          if (id.includes('/node_modules/pinia/') || id.includes('/node_modules/vue-router/') || id.includes('/node_modules/@vueuse/')) {
            return 'app-runtime'
          }

          if (id.includes('/node_modules/localforage/') || id.includes('/node_modules/valibot/')) {
            return 'data-runtime'
          }
        },
      },
    },
  },
  plugins: [
    vue(),
    Unocss(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/coding/v3': {
        changeOrigin: true,
        secure: true,
        target: 'https://ark.cn-beijing.volces.com',
      },
    },
  },
  preview: {
    host: 'localhost',
    port: 4173,
    strictPort: true,
  },
})
