<script setup lang="ts">
import { computed } from 'vue'

defineOptions({
  name: 'StudioTreeView',
})

const props = withDefaults(defineProps<{
  data: unknown
  depth?: number
}>(), {
  depth: 0,
})

const isArrayValue = computed(() => Array.isArray(props.data))
const isObjectValue = computed(() => {
  return Boolean(props.data) && typeof props.data === 'object' && !Array.isArray(props.data)
})

const entries = computed(() => {
  if (isArrayValue.value)
    return (props.data as unknown[]).map((value, index) => [String(index), value] as const)

  if (isObjectValue.value)
    return Object.entries(props.data as Record<string, unknown>)

  return []
})

function formatPrimitive(value: unknown) {
  if (value === null)
    return 'null'
  if (typeof value === 'string')
    return value || '""'
  if (typeof value === 'boolean')
    return value ? 'true' : 'false'
  if (typeof value === 'number')
    return String(value)
  if (value === undefined)
    return 'undefined'

  return JSON.stringify(value)
}

function valueKind(value: unknown) {
  if (Array.isArray(value))
    return 'array'
  if (value === null)
    return 'null'
  return typeof value
}
</script>

<template>
  <div class="tree-shell">
    <template v-if="isArrayValue || isObjectValue">
      <details class="tree-group" :open="depth < 2">
        <summary class="tree-summary">
          <span class="tree-summary-type">
            {{ isArrayValue ? `Array(${entries.length})` : `Object(${entries.length})` }}
          </span>
        </summary>

        <div class="tree-children">
          <div v-for="[key, value] in entries" :key="key" class="tree-row">
            <div class="tree-key">
              {{ key }}
            </div>
            <div class="tree-value">
              <StudioTreeView
                v-if="value !== null && typeof value === 'object'"
                :data="value"
                :depth="depth + 1"
              />
              <span v-else :class="['tree-primitive', `tree-primitive-${valueKind(value)}`]">
                {{ formatPrimitive(value) }}
              </span>
            </div>
          </div>
        </div>
      </details>
    </template>

    <span v-else :class="['tree-primitive', `tree-primitive-${valueKind(data)}`]">
      {{ formatPrimitive(data) }}
    </span>
  </div>
</template>

<style scoped>
.tree-shell {
  min-width: 0;
}

.tree-group {
  border-left: 1px solid rgba(255, 255, 255, 0.55);
  margin-left: 0.3rem;
  padding-left: 0.75rem;
}

.tree-summary {
  align-items: center;
  color: var(--studio-text-muted);
  cursor: pointer;
  display: inline-flex;
  font-size: 0.82rem;
  font-weight: 600;
  gap: 0.45rem;
  list-style: none;
  margin-bottom: 0.6rem;
}

.tree-summary::-webkit-details-marker {
  display: none;
}

.tree-summary::before {
  color: var(--studio-accent);
  content: '▸';
  font-size: 0.72rem;
  transition: transform 180ms ease;
}

.tree-group[open] > .tree-summary::before {
  transform: rotate(90deg);
}

.tree-summary-type {
  color: var(--studio-text-soft);
}

.tree-children {
  display: grid;
  gap: 0.7rem;
}

.tree-row {
  align-items: start;
  display: grid;
  gap: 0.9rem;
  grid-template-columns: minmax(120px, 0.42fr) minmax(0, 1fr);
}

.tree-key {
  color: rgba(94, 108, 132, 0.88);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  overflow-wrap: anywhere;
  text-transform: uppercase;
}

.tree-value {
  min-width: 0;
}

.tree-primitive {
  display: inline-flex;
  font-family: "SFMono-Regular", "SF Mono", Consolas, "Liberation Mono", monospace;
  font-size: 0.82rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.tree-primitive-string {
  color: #3b57c7;
}

.tree-primitive-number,
.tree-primitive-boolean {
  color: #8f3dc9;
}

.tree-primitive-null,
.tree-primitive-undefined {
  color: var(--studio-danger);
}

@media (max-width: 640px) {
  .tree-row {
    grid-template-columns: 1fr;
  }
}
</style>
