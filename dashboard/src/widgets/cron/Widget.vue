<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ALIASES, describeCron, nextRuns, parseCron } from '@/data/tools/cron.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const { t, locale } = useI18n()
const lang = computed(() => locale.value as 'nb' | 'en')
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

const expression = ref('0 8 * * 1-5')

const parsed = computed(() => parseCron(expression.value))

const explanation = computed(() =>
  parsed.value.ok ? describeCron(parsed.value.expression, lang.value) : '',
)

const runs = computed(() =>
  parsed.value.ok ? nextRuns(parsed.value.expression, new Date(), 5) : [],
)

const FIELD_LABELS = ['cron.minute', 'cron.hour', 'cron.dayOfMonth', 'cron.month', 'cron.dayOfWeek']

const fields = computed(() => expression.value.trim().split(/\s+/))

const formatRun = (date: Date) =>
  date.toLocaleString(intlLocale.value, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

const examples = Object.keys(ALIASES).slice(0, 4)
</script>

<template>
  <div class="flex h-full flex-col gap-2 overflow-auto p-3">
    <input
      v-model="expression"
      type="text"
      spellcheck="false"
      :aria-label="t('cron.expression')"
      placeholder="0 8 * * 1-5"
      class="shrink-0 border border-line bg-paper px-2 py-1.5 font-mono text-sm text-ink placeholder:text-faint"
    />

    <!-- Feltnavnene under uttrykket. Det er raskere å se hvilket felt som er
         hvilket enn å telle seg fram. -->
    <div v-if="fields.length === 5" class="flex shrink-0 gap-2 font-mono text-[0.6rem] text-faint">
      <span v-for="(_, index) in fields" :key="index" class="flex-1 truncate">
        {{ t(FIELD_LABELS[index] ?? '') }}
      </span>
    </div>

    <p v-if="!parsed.ok" class="shrink-0 text-xs leading-relaxed text-critical">
      {{ parsed.error.message[lang] }}
      <span v-if="parsed.error.field !== null" class="text-faint">
        ({{ t(FIELD_LABELS[parsed.error.field] ?? '') }})
      </span>
    </p>

    <template v-else>
      <p class="shrink-0 text-sm leading-relaxed text-ink">{{ explanation }}</p>

      <div class="min-h-0 shrink-0 border-t border-line pt-2">
        <p class="eyebrow mb-1">{{ t('cron.nextRuns') }}</p>
        <ul v-if="runs.length > 0" class="space-y-0.5">
          <li v-for="(run, index) in runs" :key="index" class="tnum font-mono text-xs text-muted">
            {{ formatRun(run) }}
          </li>
        </ul>
        <!-- 0 0 30 2 * er 30. februar. Det er et gyldig uttrykk som aldri kjører. -->
        <p v-else class="text-xs leading-relaxed text-warning">{{ t('cron.neverRuns') }}</p>
      </div>
    </template>

    <div class="mt-auto shrink-0 border-t border-line pt-2">
      <div class="flex flex-wrap gap-1">
        <button
          v-for="alias in examples"
          :key="alias"
          type="button"
          class="border border-line px-1.5 py-0.5 font-mono text-[0.65rem] text-faint transition-colors duration-150 hover:border-accent hover:text-accent"
          @click="expression = alias"
        >
          {{ alias }}
        </button>
      </div>
      <p class="mt-1.5 text-[0.65rem] leading-relaxed text-faint">{{ t('cron.orNote') }}</p>
    </div>
  </div>
</template>
