<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFocusTimer } from '@/study/useFocusTimer.ts'
import { DEFAULT_TIMER } from '@/data/study/timer.ts'

const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const timer = useFocusTimer()

const fields = [
  { key: 'focusMinutes', label: 'focusTimer.focusLength', max: 240 },
  { key: 'breakMinutes', label: 'focusTimer.breakLength', max: 60 },
  { key: 'longBreakMinutes', label: 'focusTimer.longBreakLength', max: 120 },
  { key: 'blocksBeforeLongBreak', label: 'focusTimer.blocksBefore', max: 12 },
] as const

const notificationState = ref<'unknown' | 'granted' | 'denied'>('unknown')

const askNotifications = async () => {
  notificationState.value = (await timer.requestNotifications()) ? 'granted' : 'denied'
}
</script>

<template>
  <div class="flex h-full flex-col gap-3 overflow-auto p-3">
    <!-- Standardverdiene presenteres som et utgangspunkt, ikke som en fasit.
         Det er hele poenget med å ikke bruke 25/5. -->
    <p class="text-[0.7rem] leading-relaxed text-muted">{{ t('focusTimer.lengthsNote') }}</p>

    <div class="grid grid-cols-2 gap-x-3 gap-y-2">
      <label v-for="field in fields" :key="field.key" class="flex flex-col gap-1">
        <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
          {{ t(field.label) }}
        </span>
        <input
          v-model.number="timer.settings.value[field.key]"
          type="number"
          min="0"
          :max="field.max"
          step="1"
          class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
        />
      </label>
    </div>

    <button
      type="button"
      class="btn self-start"
      @click="timer.settings.value = { ...DEFAULT_TIMER }"
    >
      {{ t('focusTimer.resetLengths') }}
    </button>

    <div class="border-t border-line pt-3">
      <label class="flex items-center gap-2 text-sm text-ink">
        <input v-model="timer.soundOn.value" type="checkbox" class="h-4 w-4 accent-accent" />
        {{ t('focusTimer.sound') }}
      </label>
      <p class="mt-1 text-[0.7rem] leading-relaxed text-muted">{{ t('focusTimer.soundNote') }}</p>
    </div>

    <div class="border-t border-line pt-3">
      <button type="button" class="btn" @click="askNotifications">
        {{ t('focusTimer.allowNotifications') }}
      </button>
      <p class="mt-1.5 text-[0.7rem] leading-relaxed text-muted">
        {{ t('focusTimer.notificationsNote') }}
      </p>
      <p
        v-if="notificationState !== 'unknown'"
        class="mt-1 text-[0.7rem]"
        :class="notificationState === 'granted' ? 'text-positive' : 'text-muted'"
      >
        {{
          notificationState === 'granted'
            ? t('focusTimer.notificationsOn')
            : t('focusTimer.notificationsOff')
        }}
      </p>
    </div>

    <div class="border-t border-line pt-3">
      <button type="button" class="btn" @click="timer.resetDay()">
        {{ t('focusTimer.resetDay') }}
      </button>
    </div>

    <button type="button" class="btn btn-primary mt-auto self-start" @click="emit('close')">
      {{ t('common.done') }}
    </button>
  </div>
</template>
