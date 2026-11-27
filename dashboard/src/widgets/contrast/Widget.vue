<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatRatio } from '@/design/contrast.ts'
import { judge, nearestPassing, parseColor, toHex, type TextSize } from '@/data/tools/color.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const { t } = useI18n()

const foregroundText = ref('#746b61')
const backgroundText = ref('#faf7f2')
const size = ref<TextSize>('normal')

const foreground = computed(() => parseColor(foregroundText.value))
const background = computed(() => parseColor(backgroundText.value))

const verdict = computed(() =>
  foreground.value && background.value ? judge(foreground.value, background.value, size.value) : null,
)

const suggestion = computed(() => {
  if (!foreground.value || !background.value || !verdict.value || verdict.value.aa) return null
  return nearestPassing(foreground.value, background.value, verdict.value.requiredAA)
})

const style = computed(() => ({
  color: foreground.value ? toHex(foreground.value) : 'inherit',
  backgroundColor: background.value ? toHex(background.value) : 'transparent',
}))

const useSuggestion = () => {
  if (suggestion.value) foregroundText.value = toHex(suggestion.value)
}
</script>

<template>
  <div class="flex h-full flex-col gap-2 overflow-auto p-3">
    <div class="grid grid-cols-2 gap-2">
      <label class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t('contrast.foreground') }}
        </span>
        <input
          v-model="foregroundText"
          type="text"
          spellcheck="false"
          class="w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        />
      </label>
      <label class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t('contrast.background') }}
        </span>
        <input
          v-model="backgroundText"
          type="text"
          spellcheck="false"
          class="w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        />
      </label>
    </div>

    <p v-if="!foreground || !background" class="text-xs text-critical">{{ t('contrast.badColor') }}</p>

    <template v-else-if="verdict">
      <!-- Prøven. En tallverdi er lettere å tro på når man ser den. -->
      <div class="border border-line p-3" :style="style">
        <p class="text-base">{{ t('contrast.sample') }}</p>
        <p class="text-[0.688rem]">{{ t('contrast.sampleSmall') }}</p>
      </div>

      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p class="tnum font-display text-3xl leading-none text-ink">{{ formatRatio(verdict.ratio) }}</p>
        <p class="font-mono text-[0.7rem] uppercase tracking-[0.1em]">
          <span :class="verdict.aa ? 'text-positive' : 'text-critical'">
            AA {{ verdict.aa ? t('contrast.pass') : t('contrast.fail') }}
          </span>
          <span class="text-faint"> · </span>
          <span :class="verdict.aaa ? 'text-positive' : 'text-faint'">
            AAA {{ verdict.aaa ? t('contrast.pass') : t('contrast.fail') }}
          </span>
        </p>
      </div>

      <label class="flex items-center gap-2 text-sm text-ink">
        <input v-model="size" type="checkbox" true-value="large" false-value="normal" class="h-4 w-4 accent-accent" />
        {{ t('contrast.largeText') }}
      </label>
      <!-- Grensen er 24 px, eller 19 px i halvfet. Ikke «litt større». -->
      <p class="text-[0.7rem] leading-relaxed text-muted">{{ t('contrast.largeNote') }}</p>

      <div v-if="suggestion" class="border-t border-line pt-2">
        <p class="text-xs text-muted">
          {{ t('contrast.suggestion', { hex: toHex(suggestion) }) }}
        </p>
        <button type="button" class="btn mt-1.5" @click="useSuggestion">
          {{ t('contrast.useSuggestion') }}
        </button>
      </div>
      <p v-else-if="!verdict.aa" class="border-t border-line pt-2 text-xs text-warning">
        {{ t('contrast.noSuggestion') }}
      </p>
    </template>
  </div>
</template>
