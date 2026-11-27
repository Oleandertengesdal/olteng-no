<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import WidgetState from '@/components/WidgetState.vue'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import type { WidgetProps } from '../types.ts'
import {
  distribution,
  formatAverage,
  formatCredits,
  requiredForTarget,
  summarise,
} from '@/data/study/grades.ts'
import { DEFAULT_GRADES_SETTINGS, isGradesSettings, type GradesSettings } from './settings.ts'

const props = defineProps<WidgetProps>()
const emit = defineEmits<{ openSettings: [] }>()

const { t, locale } = useI18n()
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

const settings = useWidgetSettings<GradesSettings>(
  props.instanceId,
  DEFAULT_GRADES_SETTINGS,
  isGradesSettings,
)

const summary = computed(() => summarise(settings.value.courses, settings.value.includeFailed))

const spread = computed(() => distribution(settings.value.courses).filter((d) => d.credits > 0))

const target = computed(() =>
  requiredForTarget(summary.value, settings.value.remainingCredits, settings.value.target),
)

const roomy = computed(() => props.size.h >= 3)
</script>

<template>
  <div class="flex h-full flex-col">
    <WidgetState
      v-if="settings.courses.length === 0"
      kind="empty"
      :title="t('grades.empty')"
      :message="t('grades.emptyNote')"
      :action-label="t('grades.add')"
      @action="emit('openSettings')"
    />

    <template v-else>
      <div class="min-h-0 flex-1 overflow-auto p-3">
        <div class="flex items-baseline gap-3">
          <p class="tnum font-display text-4xl leading-none text-ink">
            <template v-if="summary.average !== null">
              {{ formatAverage(summary.average, intlLocale) }}
            </template>
            <template v-else>&ndash;</template>
          </p>
          <p v-if="summary.letter" class="font-display text-2xl leading-none text-accent">
            {{ summary.letter }}
          </p>
        </div>

        <!-- Bokstaven er en pekepinn, ikke en fasit. Lærestedene har ingen
             offisiell omregning fra snitt til bokstav. -->
        <p class="mt-1 text-[0.7rem] leading-relaxed text-faint">{{ t('grades.letterNote') }}</p>

        <dl class="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-2">
          <div class="flex items-baseline gap-1.5">
            <dt class="eyebrow">{{ t('grades.credits') }}</dt>
            <dd class="tnum font-mono text-sm text-ink">
              {{ formatCredits(summary.passedCredits, intlLocale) }}
            </dd>
          </div>
          <div class="flex items-baseline gap-1.5">
            <dt class="eyebrow">{{ t('grades.counted') }}</dt>
            <dd class="tnum font-mono text-sm text-ink">
              {{ formatCredits(summary.weightedCredits, intlLocale) }}
            </dd>
          </div>
        </dl>

        <!-- Fordelingen som tall, ikke som søyler. Studiepoeng bak hver
             bokstav er informasjon; en søyle av det er den samme
             informasjonen med mindre presisjon. -->
        <div v-if="roomy && spread.length > 0" class="mt-3 border-t border-line pt-2">
          <p class="eyebrow mb-1">{{ t('grades.spread') }}</p>
          <ul class="flex flex-wrap gap-x-4 gap-y-1">
            <li v-for="item in spread" :key="item.grade" class="flex items-baseline gap-1">
              <span class="font-display text-base leading-none text-ink">{{ item.grade }}</span>
              <span class="tnum font-mono text-[0.7rem] text-muted">
                {{ formatCredits(item.credits, intlLocale) }}
              </span>
            </li>
          </ul>
        </div>

        <div v-if="roomy && target" class="mt-3 border-t border-line pt-2">
          <p class="eyebrow mb-1">
            {{
              t('grades.targetHeading', {
                target: formatAverage(settings.target, intlLocale),
                credits: formatCredits(settings.remainingCredits, intlLocale),
              })
            }}
          </p>
          <p v-if="target.alreadyReached" class="text-sm text-positive">
            {{ t('grades.targetReached') }}
          </p>
          <p v-else-if="!target.achievable" class="text-sm text-warning">
            {{
              t('grades.targetImpossible', {
                required: formatAverage(target.requiredAverage, intlLocale),
              })
            }}
          </p>
          <p v-else class="text-sm text-ink">
            {{
              t('grades.targetNeeded', {
                required: formatAverage(target.requiredAverage, intlLocale),
                letter: target.requiredLetter,
              })
            }}
          </p>
        </div>
      </div>
    </template>
  </div>
</template>
