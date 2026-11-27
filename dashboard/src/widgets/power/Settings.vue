<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import { ZONES, zoneById } from '@/data/money/power.ts'
import { DEFAULT_POWER_SETTINGS, isPowerSettings, type PowerSettings } from './settings.ts'

const props = defineProps<{ instanceId: string }>()
const emit = defineEmits<{ close: [] }>()

const { t, locale } = useI18n()
const lang = computed(() => locale.value as 'nb' | 'en')

const settings = useWidgetSettings<PowerSettings>(
  props.instanceId,
  DEFAULT_POWER_SETTINGS,
  isPowerSettings,
)

const chosen = computed(() => zoneById(settings.value.zone))
</script>

<template>
  <div class="flex h-full flex-col gap-3 overflow-auto p-3">
    <div>
      <h3 class="eyebrow mb-1.5">{{ t('power.zone') }}</h3>
      <!-- Listet nord til sør, som er slik folk tegner Norge — ikke NO1 til
           NO5, som er en nummerering uten geografisk logikk. -->
      <ul role="list" class="divide-y divide-line border border-line">
        <li v-for="zone in ZONES" :key="zone.id">
          <button
            type="button"
            class="flex w-full items-baseline gap-2 px-2.5 py-1.5 text-left transition-colors duration-150 hover:bg-raised"
            :aria-current="settings.zone === zone.id"
            @click="settings.zone = zone.id"
          >
            <span class="flex h-4 w-4 shrink-0 items-center justify-center text-accent">
              <AppIcon v-if="settings.zone === zone.id" name="check" :size="14" />
            </span>
            <span class="font-mono text-xs text-ink">{{ zone.id }}</span>
            <span class="truncate text-sm text-muted">{{ zone.region[lang] }}</span>
            <span class="ml-auto shrink-0 text-xs text-faint">{{ zone.city }}</span>
          </button>
        </li>
      </ul>
    </div>

    <label class="flex items-center gap-2 border-t border-line pt-3 text-sm text-ink">
      <input v-model="settings.withVat" type="checkbox" class="h-4 w-4 accent-accent" />
      {{ t('power.showWithVat') }}
    </label>
    <p class="text-[0.7rem] leading-relaxed text-muted">
      {{ chosen.vatExempt ? t('power.vatExemptNote', { zone: chosen.id }) : t('power.vatNote') }}
    </p>

    <label class="flex items-center gap-2 border-t border-line pt-3 text-sm text-ink">
      {{ t('power.cheapestCount') }}
      <input
        v-model.number="settings.cheapestCount"
        type="number"
        min="1"
        max="8"
        step="1"
        class="tnum w-16 border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
      />
    </label>

    <p class="border-t border-line pt-3 text-[0.7rem] leading-relaxed text-muted">
      {{ t('power.publishNote') }}
    </p>

    <button type="button" class="btn btn-primary mt-auto self-start" @click="emit('close')">
      {{ t('common.done') }}
    </button>
  </div>
</template>
