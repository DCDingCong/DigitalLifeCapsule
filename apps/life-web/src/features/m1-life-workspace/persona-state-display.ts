import type { LifePersonaState } from '@digital-life-capsule/life-core'

const modeLabelMap: Record<LifePersonaState['mode'], string> = {
  engaging: '交流中',
  observing: '观察中',
  reflecting: '自省中',
  supporting: '支持中',
}

const stabilityLabelMap: Record<LifePersonaState['stability'], string> = {
  steady: '稳定',
  strained: '紧绷',
  warming: '升温',
}

/**
 * 将人格状态机的英文枚举转成中文显示文案。
 *
 * Use when:
 * - 需要在生命列表、角色概览、状态标签里展示当前人格状态
 * - 希望保持底层状态枚举不变，只在 UI 层做本地化映射
 *
 * Expects:
 * - 传入的 `state` 来自合法的 `LifePersonaState`
 *
 * Returns:
 * - 形如“交流中 / 稳定”的中文状态文案
 */
export function formatPersonaStateLabel(state: LifePersonaState): string {
  return `${modeLabelMap[state.mode]} / ${stabilityLabelMap[state.stability]}`
}
