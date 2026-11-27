<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { useFocusTimer } from '@/study/useFocusTimer.ts'
import { formatFocusTotal } from '@/data/study/timer.ts'
import type { WidgetProps } from '../types.ts'

const props = defineProps<WidgetProps>()

const { t, locale } = useI18n()
const lang = computed(() => locale.value as 'nb' | 'en')

const timer = useFocusTimer()

// Fanetittelen skrives på det språket grensesnittet står på.
watch(lang, (value) => timer.setLocale(value), { immediate: true })

onMounted(() => {
  timer.setOnFinished((finished) => {
    timer.notify(
      finished === 'focus' ? t('focusTimer.notifyBreak') : t('focusTimer.notifyFocus'),
      finished === 'focus' ? t('focusTimer.notifyBreakBody') : t('focusTimer.notifyFocusBody'),
    )
  })
})

const phaseLabel = computed(() => {
  if (timer.phase.value === 'focus') return t('focusTimer.focus')
  if (timer.phase.value === 'break') return t('focusTimer.break')
  return t('focusTimer.longBreak')
})

const large = computed(() => props.size.w >= 4 && props.size.h >= 3)
</script>

<template>
  <div class="flex h-full flex-col justify-between p-3">
    <div>
      <div class="flex items-baseline gap-2">
        <p class="eyebrow">{{ phaseLabel }}</p>
        <p v-if="timer.subject.value" class="truncate text-xs text-muted">
          {{ timer.subject.value }}
        </p>
      </div>

      <p
        class="tnum mt-1 font-display leading-none"
        :class="[large ? 'text-6xl' : 'text-4xl', timer.phase.value === 'focus' ? 'text-ink' : 'text-accent']"
        role="timer"
        :aria-live="timer.running.value ? 'off' : 'polite'"
      >
        {{ timer.display.value }}
      </p>

      <!-- Framdrift som én hårfin strek. Det er data — hvor langt ut i fasen
           man er — og ikke pynt. -->
      <div class="mt-2 h-px w-full bg-line" aria-hidden="true">
        <div
          class="h-px bg-accent transition-[width] duration-500 ease-linear"
          :style="{ width: `${Math.min(100, timer.progress.value * 100)}%` }"
        ></div>
      </div>
    </div>

    <div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" class="btn btn-primary" @click="timer.toggle()">
          {{ timer.running.value ? t('focusTimer.pause') : t('focusTimer.start') }}
        </button>
        <button type="button" class="btn" @click="timer.skip()">
          {{ t('focusTimer.skip') }}
        </button>
        <button
          type="button"
          class="ml-auto text-faint transition-colors duration-150 hover:text-ink"
          :aria-label="timer.soundOn.value ? t('focusTimer.soundOff') : t('focusTimer.soundOn')"
          :aria-pressed="timer.soundOn.value"
          @click="timer.soundOn.value = !timer.soundOn.value"
        >
          <AppIcon :name="timer.soundOn.value ? 'check' : 'close'" :size="14" />
        </button>
      </div>

      <p class="mt-2 border-t border-line pt-1.5 font-mono text-[0.65rem] text-faint">
        {{
          t('focusTimer.todayTotal', {
            blocks: timer.completedBlocks.value,
            time: formatFocusTotal(timer.focusedMinutes.value, lang),
          })
        }}
      </p>
    </div>
  </div>
</template>
