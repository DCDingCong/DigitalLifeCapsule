import { defineConfig } from '@moeru/eslint-config'

export default defineConfig({
  masknet: false,
  preferArrow: false,
  perfectionist: false,
  sonarjs: false,
  sortPackageJsonScripts: false,
  typescript: true,
  unocss: true,
  vue: true,
}, {
  ignores: [
    '**/dist/**',
    '**/node_modules/**',
    '**/coverage/**',
    '.agents/**',
    '.github/**',
  ],
}, {
  ignores: [
    '**/*.md',
  ],
  rules: {
    'markdown/require-alt-text': 'off',
  },
}, {
  rules: {
    'antfu/import-dedupe': 'error',
    'import/order': 'off',
    'no-console': ['error', { allow: ['warn', 'error', 'info'] }],
    'style/padding-line-between-statements': 'error',
    'vue/prefer-separate-static-class': 'off',
  },
})
