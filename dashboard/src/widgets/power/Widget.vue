<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import WidgetState from '@/components/WidgetState.vue'
import DataAge from '@/components/DataAge.vue'
import { useRemote } from '@/data/useRemote.ts'
import { useNow } from '@/data/useNow.ts'
import { fetchJson } from '@/data/remote.ts'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import type { WidgetProps } from '../types.ts'
import {
  ATTRIBUTION,
  bars,
  currentPrice,
  formatHour,
  formatOre,
  osloDate,
  osloHour,
  parsePrices,
  priceUrl,
  summarise,
  withVat,
  zoneById,
} from '@/data/money/power.ts'
import { DEFAULT_POWER_SETTINGS, isPowerSettings, type PowerSettings } from './settings.ts'

const props = defineProps<WidgetProps>()
const emit = defineEmits<{ openSettings: [] }>()

const { t, locale } = useI18n()
const lang = computed(() => locale.value as 'nb' | 'en')
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

const settings = useWidgetSettings<PowerSettings>(
  props.instanceId,
  DEFAULT_POWER_SETTINGS,
  isPowerSettings,
)

const zone = computed(() => zoneById(settings.value.zone))
const today = computed(() => osloDate())

/* Prisene for i dag er fastsatt og endrer seg ikke. Én henting i timen er
   rikelig, og cachen gjør at et sidebytte ikke koster en ny forespørsel. */
const { data, fetchedAt, loading, error, stale, refresh } = useRemote<unknown>({
  key: () => `power.${today.value}.${settings.value.zone}`,
  load: (signal) => fetchJson<unknown>(priceUrl(today.value, settings.value.zone), { signal }),
  maxAgeMs: 60 * 60 * 1000,
  refreshMs: 60 * 60 * 1000,
})

const nowMs = useNow(60_000)

const points = computed(() => (data.value ? parsePrices(data.value) : null))
const summary = computed(() =>
  points.value ? summarise(points.value, settings.value.cheapestCount) : null,
)

/** Prisen slik brukeren har valgt å se den: med eller uten mva. */
const shown = (oreExVat: number) =>
  settings.value.withVat ? withVat(oreExVat, zone.value) : oreExVat

const now = computed(() => (points.value ? currentPrice(points.value, new Date(nowMs.value)) : null))

const W = 240
const H = 60

const chart = computed(() =>
  points.value && summary.value
    ? bars(points.value, W, H, summary.value.cheapest, osloHour(new Date(nowMs.value)))
    : [],
)

const cheapHours = computed(() =>
  (summary.value?.cheapest ?? [])
    .slice()
    .sort((a, b) => a.hour - b.hour)
    .map((point) => formatHour(point.hour)),
)

/** Grafen er bare synlig informasjon. Dette er den samme i ord. */
const chartSummary = computed(() => {
  if (!summary.value) return ''
  return t('power.chartSummary', {
    hours: summary.value.hours,
    low: formatOre(shown(summary.value.min.oreExVat), intlLocale.value),
    lowHour: formatHour(summary.value.min.hour),
    high: formatOre(shown(summary.value.max.oreExVat), intlLocale.value),
    highHour: formatHour(summary.value.max.hour),
  })
})
</script>

<template>
  <div class="flex h-full flex-col">
    <WidgetState v-if="!points && loading" kind="loading" />

    <WidgetState
      v-else-if="!points"
      kind="error"
      :error="error"
      :action-label="t('remote.retry')"
      @action="refresh(true)"
    />

    <template v-else>
      <div class="flex min-h-0 flex-1 flex-col p-3">
        <div class="flex items-start gap-3">
          <div class="min-w-0 flex-1">
            <p class="flex items-baseline gap-2">
              <span class="tnum font-display text-4xl leading-none text-ink">
                <template v-if="now">{{ formatOre(shown(now.oreExVat), intlLocale) }}</template>
                <template v-else>&ndash;</template>
              </span>
              <span class="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-faint">
                {{ t('power.orePerKwh') }}
              </span>
            </p>
            <p class="mt-1 truncate text-xs text-muted">
              {{ zone.id }} {{ zone.region[lang] }}
              <span class="text-faint"> &middot; </span>
              {{ settings.withVat && !zone.vatExempt ? t('power.withVat') : t('power.exVat') }}
            </p>
          </div>

          <button
            type="button"
            class="shrink-0 font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint transition-colors duration-150 hover:text-accent"
            @click="emit('openSettings')"
          >
            {{ t('power.change') }}
          </button>
        </div>

        <figure class="mt-3 flex min-h-0 flex-1 flex-col">
          <figcaption class="sr-only">{{ chartSummary }}</figcaption>

          <svg
            class="min-h-[40px] w-full flex-1"
            :viewBox="`0 0 ${W} ${H}`"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <rect
              v-for="bar in chart"
              :key="bar.hour"
              :x="bar.x"
              :y="H - bar.height"
              :width="bar.width"
              :height="bar.height"
              fill="currentColor"
              :class="bar.now ? 'text-accent' : bar.cheap ? 'text-positive' : 'text-muted'"
              :opacity="bar.now ? 1 : bar.cheap ? 0.85 : 0.4"
            />
            <line
              :x1="0"
              :y1="H"
              :x2="W"
              :y2="H"
              stroke="currentColor"
              class="text-line"
              stroke-width="1"
              vector-effect="non-scaling-stroke"
            />
          </svg>

          <div class="mt-1 flex justify-between font-mono text-[0.6rem] text-faint">
            <span>00</span>
            <span>06</span>
            <span>12</span>
            <span>18</span>
            <span>23</span>
          </div>
        </figure>

        <p v-if="cheapHours.length > 0" class="mt-1.5 font-mono text-[0.65rem] text-muted">
          <span class="text-positive">{{ t('power.cheapest') }}</span>
          {{ cheapHours.join(', ') }}
        </p>
      </div>

      <!-- 23 eller 25 timer betyr sommertidsovergang. Det er verdt å si, både
           fordi det forklarer en rar graf og fordi det er sant. -->
      <p
        v-if="summary && summary.hours !== 24"
        class="shrink-0 border-t border-line px-3 py-1 font-mono text-[0.65rem] text-warning"
      >
        {{ t('power.dstDay', { hours: summary.hours }) }}
      </p>

      <DataAge
        :fetched-at="fetchedAt"
        :stale="stale"
        :loading="loading"
        :source="ATTRIBUTION"
        @refresh="refresh(true)"
      />
    </template>
  </div>
</template>
