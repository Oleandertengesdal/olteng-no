<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import type { WidgetProps } from '../types.ts'
import {
  RATES,
  calculate,
  defaultRates,
  formatKr,
  formatPercent,
  homeVersusAway,
  ratesForYear,
} from '@/data/money/lanekassen.ts'

const props = defineProps<WidgetProps>()
const { t, locale } = useI18n()
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

interface Settings {
  year: string
  livesAtHome: boolean
  creditsPassed: number
  completedDegree: boolean
  income: number
  fullYearSupport: boolean
}

const DEFAULTS: Settings = {
  year: defaultRates().year,
  livesAtHome: false,
  creditsPassed: 60,
  completedDegree: false,
  income: 0,
  fullYearSupport: true,
}

const isSettings = (value: unknown): value is Settings => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  return (
    typeof s.year === 'string' &&
    typeof s.livesAtHome === 'boolean' &&
    typeof s.creditsPassed === 'number' &&
    typeof s.completedDegree === 'boolean' &&
    typeof s.income === 'number' &&
    typeof s.fullYearSupport === 'boolean'
  )
}

const settings = useWidgetSettings<Settings>(props.instanceId, DEFAULTS, isSettings)

const rates = computed(() => ratesForYear(settings.value.year))

const input = computed(() => ({
  rates: rates.value,
  livesAtHome: settings.value.livesAtHome,
  creditsPassed: settings.value.creditsPassed,
  completedDegree: settings.value.completedDegree,
  income: settings.value.income,
  fullYearSupport: settings.value.fullYearSupport,
}))

const result = computed(() => calculate(input.value))
const homeCost = computed(() => homeVersusAway(input.value))

const kr = (value: number) => formatKr(value, intlLocale.value)
</script>

<template>
  <div class="flex h-full flex-col overflow-auto p-3">
    <!-- Svaret først. Det er det man kommer for. -->
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <p class="tnum font-display text-4xl leading-none text-ink">{{ kr(result.grant) }}</p>
      <p class="font-mono text-xs uppercase tracking-[0.1em] text-faint">
        {{ t('lanekassen.grantOf', { share: formatPercent(result.grantShare, intlLocale) }) }}
      </p>
    </div>

    <dl class="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-2">
      <div class="flex items-baseline gap-1.5">
        <dt class="eyebrow">{{ t('lanekassen.perMonth') }}</dt>
        <dd class="tnum font-mono text-sm text-ink">{{ kr(result.perMonth) }}</dd>
      </div>
      <div class="flex items-baseline gap-1.5">
        <dt class="eyebrow">{{ t('lanekassen.debt') }}</dt>
        <dd class="tnum font-mono text-sm text-ink">{{ kr(result.remainingLoan) }}</dd>
      </div>
      <div v-if="result.incomeCut > 0" class="flex items-baseline gap-1.5">
        <dt class="eyebrow">{{ t('lanekassen.incomeCut') }}</dt>
        <dd class="tnum font-mono text-sm text-warning">&minus;{{ kr(result.incomeCut) }}</dd>
      </div>
    </dl>

    <p v-if="settings.livesAtHome" class="mt-2 text-xs leading-relaxed text-warning">
      {{ t('lanekassen.atHomeCost', { amount: kr(homeCost) }) }}
    </p>

    <!-- Inndataene. I en kalkulator er de innholdet, ikke en innstilling. -->
    <div class="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
      <label class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t('lanekassen.credits') }}
        </span>
        <input
          v-model.number="settings.creditsPassed"
          type="number"
          min="0"
          max="90"
          step="7.5"
          class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        />
      </label>

      <label class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t('lanekassen.income') }}
        </span>
        <input
          v-model.number="settings.income"
          type="number"
          min="0"
          max="2000000"
          step="10000"
          class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        />
      </label>

      <label class="flex items-center gap-2 text-sm text-ink">
        <input v-model="settings.completedDegree" type="checkbox" class="h-4 w-4 accent-accent" />
        {{ t('lanekassen.degree') }}
      </label>

      <label class="flex items-center gap-2 text-sm text-ink">
        <input v-model="settings.livesAtHome" type="checkbox" class="h-4 w-4 accent-accent" />
        {{ t('lanekassen.atHome') }}
      </label>

      <label class="flex items-center gap-2 text-sm text-ink">
        <input v-model="settings.fullYearSupport" type="checkbox" class="h-4 w-4 accent-accent" />
        {{ t('lanekassen.fullYear') }}
      </label>

      <label class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t('lanekassen.year') }}
        </span>
        <select
          v-model="settings.year"
          class="w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        >
          <option v-for="set in RATES" :key="set.year" :value="set.year">{{ set.year }}</option>
        </select>
      </label>
    </div>

    <!-- Ærlighet om hva tallet er verdt. Kalkulatoren dekker basislånet og
         ingenting annet, og én av satsene er ikke publisert av Lånekassen. -->
    <footer class="mt-3 border-t border-line pt-2">
      <p class="text-[0.7rem] leading-relaxed text-muted">
        {{ t('lanekassen.disclaimer', { year: rates.year, limit: kr(result.incomeLimit) }) }}
      </p>
      <p class="mt-1 text-[0.7rem] leading-relaxed text-muted">
        {{ t('lanekassen.reductionNote', { percent: formatPercent(rates.incomeReduction, intlLocale) }) }}
      </p>
      <a
        :href="rates.source"
        rel="noreferrer"
        class="mt-1.5 inline-block font-mono text-[0.65rem] uppercase tracking-[0.08em] text-faint transition-colors duration-150 hover:text-accent"
      >
        {{ t('lanekassen.source', { year: rates.year }) }}
      </a>
    </footer>
  </div>
</template>
