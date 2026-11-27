<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import type { WidgetProps } from '../types.ts'
import {
  DEFAULT_PASSWORD_OPTIONS,
  alphabetFor,
  entropyBits,
  generate,
  secondsToGuess,
  strengthOf,
  type PasswordOptions,
} from '@/data/tools/password.ts'

const props = defineProps<WidgetProps>()
const { t, locale } = useI18n()
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

const isOptions = (value: unknown): value is PasswordOptions => {
  if (typeof value !== 'object' || value === null) return false
  const o = value as Record<string, unknown>
  return (
    Number.isInteger(o.length) &&
    (o.length as number) >= 4 &&
    (o.length as number) <= 128 &&
    typeof o.lower === 'boolean' &&
    typeof o.upper === 'boolean' &&
    typeof o.digits === 'boolean' &&
    typeof o.symbols === 'boolean'
  )
}

/* Selve passordet lagres aldri. Innstillingene gjør det — de er ikke en
   hemmelighet, og det er irriterende å stille dem hver gang. */
const options = useWidgetSettings<PasswordOptions>(
  props.instanceId,
  DEFAULT_PASSWORD_OPTIONS,
  isOptions,
)

const password = ref('')
const copied = ref(false)

const roll = () => {
  password.value = generate(options.value)
  copied.value = false
}

onMounted(roll)

const bits = computed(() => entropyBits(options.value))
const strength = computed(() => strengthOf(bits.value))
const alphabetSize = computed(() => alphabetFor(options.value).length)

/**
 * Tid som størrelsesorden, ikke som anslag.
 *
 * «14 milliarder år» og «3,7 milliarder år» betyr det samme her: lenge nok.
 * Derfor ett siffer, og derfor år som eneste enhet over et år.
 */
const timeToGuess = computed(() => {
  const seconds = secondsToGuess(bits.value)
  if (seconds < 60) return t('password.timeSeconds')
  if (seconds < 3600) return t('password.timeMinutes', { value: Math.round(seconds / 60) })
  if (seconds < 86_400) return t('password.timeHours', { value: Math.round(seconds / 3600) })
  if (seconds < 31_557_600) return t('password.timeDays', { value: Math.round(seconds / 86_400) })

  const years = seconds / 31_557_600
  if (years < 1e6) {
    return t('password.timeYears', {
      value: new Intl.NumberFormat(intlLocale.value, { maximumSignificantDigits: 1 }).format(years),
    })
  }
  return t('password.timeForever', { exponent: Math.floor(Math.log10(years)) })
})

const copy = async () => {
  await navigator.clipboard.writeText(password.value)
  copied.value = true
  window.setTimeout(() => (copied.value = false), 1600)
}

const classes = [
  { key: 'lower', label: 'password.lower' },
  { key: 'upper', label: 'password.upper' },
  { key: 'digits', label: 'password.digits' },
  { key: 'symbols', label: 'password.symbols' },
] as const
</script>

<template>
  <div class="flex h-full flex-col gap-2 overflow-auto p-3">
    <div class="flex items-start gap-2">
      <p class="min-w-0 flex-1 break-all font-mono text-sm leading-relaxed text-ink">
        {{ password || t('password.none') }}
      </p>
      <button
        type="button"
        class="shrink-0 text-faint transition-colors duration-150 hover:text-accent"
        :aria-label="t('common.copy')"
        :disabled="!password"
        @click="copy"
      >
        <AppIcon :name="copied ? 'check' : 'file'" :size="15" />
      </button>
      <button
        type="button"
        class="shrink-0 text-faint transition-colors duration-150 hover:text-accent"
        :aria-label="t('password.regenerate')"
        @click="roll"
      >
        <AppIcon name="refresh" :size="15" />
      </button>
    </div>

    <div class="flex items-baseline gap-2 border-t border-line pt-2">
      <p class="tnum font-display text-2xl leading-none text-ink">{{ Math.round(bits) }}</p>
      <p class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
        {{ t('password.bits') }}
      </p>
      <p
        class="ml-auto font-mono text-[0.65rem] uppercase tracking-[0.1em]"
        :class="{
          'text-critical': strength === 'weak',
          'text-warning': strength === 'fair',
          'text-positive': strength === 'strong',
          'text-muted': strength === 'excessive',
        }"
      >
        {{ t(`password.strength.${strength}`) }}
      </p>
    </div>

    <p class="text-[0.7rem] leading-relaxed text-muted">{{ timeToGuess }}</p>

    <label class="flex items-center gap-2 border-t border-line pt-2 text-sm text-ink">
      {{ t('password.length') }}
      <input
        v-model.number="options.length"
        type="range"
        min="8"
        max="64"
        step="1"
        class="min-w-0 flex-1 accent-accent"
        @input="roll"
      />
      <span class="tnum w-6 text-right font-mono text-sm">{{ options.length }}</span>
    </label>

    <div class="flex flex-wrap gap-1">
      <button
        v-for="item in classes"
        :key="item.key"
        type="button"
        class="border border-line px-1.5 py-0.5 font-mono text-[0.65rem] transition-colors duration-150"
        :class="options[item.key] ? 'border-accent text-accent' : 'text-faint hover:text-ink'"
        :aria-pressed="options[item.key]"
        @click="options[item.key] = !options[item.key]; roll()"
      >
        {{ t(item.label) }}
      </button>
    </div>

    <!-- Hva tallet faktisk betyr. Uten dette er entropi bare et tall som ser
         teknisk ut, og de fleste «passordstyrke»-målere viser et høyere. -->
    <p class="mt-auto border-t border-line pt-2 text-[0.65rem] leading-relaxed text-faint">
      {{ t('password.entropyNote', { size: alphabetSize }) }}
    </p>
    <p class="text-[0.65rem] leading-relaxed text-faint">{{ t('password.excludedNote') }}</p>
  </div>
</template>
