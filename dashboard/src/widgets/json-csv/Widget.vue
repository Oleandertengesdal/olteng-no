<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { csvToJson, guessDelimiter, jsonToCsv, type Delimiter } from '@/data/tools/csv.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const { t } = useI18n()

const direction = ref<'toJson' | 'toCsv'>('toJson')
const input = ref('')
const delimiter = ref<Delimiter | 'auto'>('auto')

const effective = computed<Delimiter>(() =>
  delimiter.value === 'auto' ? guessDelimiter(input.value) : delimiter.value,
)

const result = computed(() => {
  if (input.value.trim() === '') return { text: '', note: '', error: '' }

  if (direction.value === 'toJson') {
    const parsed = csvToJson(input.value, effective.value)
    return {
      text: JSON.stringify(parsed.rows, null, 2),
      note: t('jsonCsv.rowsRead', { rows: parsed.rows.length, columns: parsed.headers.length }),
      error: parsed.ragged > 0 ? t('jsonCsv.ragged', { count: parsed.ragged }) : '',
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(input.value)
  } catch (cause) {
    return { text: '', note: '', error: cause instanceof Error ? cause.message : t('jsonCsv.badJson') }
  }

  // På vei ut er komma standard: JSON har ingen skilletegn å gjette ut fra.
  const csv = jsonToCsv(parsed, delimiter.value === 'auto' ? ',' : delimiter.value)
  if (!csv) return { text: '', note: '', error: t('jsonCsv.notObjects') }

  return {
    text: csv.csv,
    note: t('jsonCsv.rowsRead', { rows: csv.rows, columns: csv.headers.length }),
    error: '',
  }
})

const copied = ref(false)

const copy = async () => {
  await navigator.clipboard.writeText(result.value.text)
  copied.value = true
  window.setTimeout(() => (copied.value = false), 1600)
}

const swap = () => {
  // Bytt retning, og ta med resultatet som ny inndata. Det er nesten alltid
  // det man vil når man har konvertert én vei og oppdager at man ville motsatt.
  if (result.value.text !== '') input.value = result.value.text
  direction.value = direction.value === 'toJson' ? 'toCsv' : 'toJson'
}
</script>

<template>
  <div class="flex h-full flex-col gap-2 p-3">
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="btn" @click="swap">
        <AppIcon name="refresh" :size="14" />
        {{ direction === 'toJson' ? t('jsonCsv.csvToJson') : t('jsonCsv.jsonToCsv') }}
      </button>

      <select
        v-model="delimiter"
        :aria-label="t('jsonCsv.delimiter')"
        class="border border-line bg-paper px-1.5 py-1 font-mono text-xs text-ink"
      >
        <option value="auto">{{ t('jsonCsv.auto', { guess: effective === '\t' ? 'tab' : effective }) }}</option>
        <option value=",">,</option>
        <option value=";">;</option>
        <option value="&#9;">tab</option>
      </select>

      <button
        v-if="result.text"
        type="button"
        class="btn ml-auto"
        @click="copy"
      >
        <AppIcon name="check" v-if="copied" :size="14" />
        {{ copied ? t('common.copied') : t('common.copy') }}
      </button>
    </div>

    <textarea
      v-model="input"
      spellcheck="false"
      :placeholder="direction === 'toJson' ? 'kode;navn;sp' : '[{ &quot;a&quot;: 1 }]'"
      :aria-label="t('jsonCsv.input')"
      class="min-h-0 flex-1 resize-none border border-line bg-paper p-2 font-mono text-xs text-ink placeholder:text-faint"
    ></textarea>

    <p v-if="result.error" class="shrink-0 text-xs leading-relaxed text-critical">{{ result.error }}</p>
    <p v-else-if="result.note" class="shrink-0 font-mono text-[0.65rem] text-faint">{{ result.note }}</p>

    <output
      v-if="result.text"
      class="min-h-0 flex-1 overflow-auto border border-line bg-raised p-2 font-mono text-xs text-ink"
    >
      <pre class="whitespace-pre-wrap break-all">{{ result.text }}</pre>
    </output>

    <p class="shrink-0 text-[0.65rem] leading-relaxed text-faint">{{ t('jsonCsv.localNote') }}</p>
  </div>
</template>
