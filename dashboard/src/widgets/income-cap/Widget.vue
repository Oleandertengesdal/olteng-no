<script setup lang="ts">
/**
 * Fribeløp-telleren.
 *
 * Dette svaret er sikrere enn selve stipendberegningen, og det er verdt å vite
 * hvorfor: her brukes bare inntektsgrensen, som er en publisert sats vi har
 * verifisert. Reduksjonssatsen — hva overskridelsen faktisk koster — er et
 * anslag, og står merket som det.
 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import type { WidgetProps } from '../types.ts'
import { defaultRates, formatKr, headroom, ratesForYear } from '@/data/money/lanekassen.ts'

const props = defineProps<WidgetProps>()
const { t, locale } = useI18n()
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

interface Settings {
  earnedSoFar: number
  monthlyIncome: number
  fullYearSupport: boolean
}

const DEFAULTS: Settings = { earnedSoFar: 0, monthlyIncome: 0, fullYearSupport: true }

const isSettings = (value: unknown): value is Settings => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  return (
    typeof s.earnedSoFar === 'number' &&
    typeof s.monthlyIncome === 'number' &&
    typeof s.fullYearSupport === 'boolean'
  )
}

const settings = useWidgetSettings<Settings>(props.instanceId, DEFAULTS, isSettings)

const rates = computed(() => ratesForYear(defaultRates().year))

/** Måneder igjen av kalenderåret, inkludert den vi står i. */
const monthsLeft = computed(() => 12 - new Date().getMonth())

const result = computed(() =>
  headroom({
    rates: rates.value,
    fullYearSupport: settings.value.fullYearSupport,
    earnedSoFar: settings.value.earnedSoFar,
    monthlyIncome: settings.value.monthlyIncome,
    monthsLeft: monthsLeft.value,
  }),
)

const kr = (value: number) => formatKr(value, intlLocale.value)

/** Andel av fribeløpet som er brukt. Vises som én hårfin strek. */
const used = computed(() =>
  Math.min(1, Math.max(0, settings.value.earnedSoFar / Math.max(1, result.value.limit))),
)
</script>

<template>
  <div class="flex h-full flex-col overflow-auto p-3">
    <p class="eyebrow">{{ t('incomeCap.heading', { year: rates.incomeYear }) }}</p>

    <p
      class="tnum mt-1 font-display text-4xl leading-none"
      :class="result.remaining < 0 ? 'text-warning' : 'text-ink'"
    >
      {{ kr(Math.abs(result.remaining)) }}
    </p>
    <p class="mt-0.5 text-xs text-muted">
      {{ result.remaining < 0 ? t('incomeCap.over') : t('incomeCap.left') }}
    </p>

    <div class="mt-2 h-px w-full bg-line" aria-hidden="true">
      <div
        class="h-px transition-[width] duration-500 ease-editorial"
        :class="result.remaining < 0 ? 'bg-warning' : 'bg-accent'"
        :style="{ width: `${used * 100}%` }"
      ></div>
    </div>

    <p v-if="result.monthsUntilLimit !== null && result.remaining > 0" class="mt-2 text-xs text-muted">
      {{ t('incomeCap.monthsLeft', { months: result.monthsUntilLimit }) }}
    </p>
    <p v-if="result.projectedExcess > 0" class="mt-1 text-xs leading-relaxed text-warning">
      {{ t('incomeCap.projected', { excess: kr(result.projectedExcess), cost: kr(result.projectedCost) }) }}
    </p>

    <div class="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
      <label class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t('incomeCap.earned') }}
        </span>
        <input
          v-model.number="settings.earnedSoFar"
          type="number"
          min="0"
          max="2000000"
          step="5000"
          class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        />
      </label>

      <label class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t('incomeCap.monthly') }}
        </span>
        <input
          v-model.number="settings.monthlyIncome"
          type="number"
          min="0"
          max="200000"
          step="1000"
          class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        />
      </label>

      <label class="flex items-center gap-2 text-sm text-ink sm:col-span-2">
        <input v-model="settings.fullYearSupport" type="checkbox" class="h-4 w-4 accent-accent" />
        {{ t('incomeCap.fullYear') }}
      </label>
    </div>

    <p class="mt-2 border-t border-line pt-2 text-[0.7rem] leading-relaxed text-muted">
      {{ t('incomeCap.note', { limit: kr(result.limit), year: rates.incomeYear }) }}
    </p>
  </div>
</template>
