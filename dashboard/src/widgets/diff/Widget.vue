<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { collapse, diff, splitLines, stats } from '@/data/tools/diff.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const { t } = useI18n()

const left = ref('')
const right = ref('')
const showAll = ref(false)

const result = computed(() => diff(splitLines(left.value), splitLines(right.value)))
const summary = computed(() => stats(result.value.changes))

const hunks = computed(() =>
  showAll.value
    ? [{ changes: result.value.changes, skipped: 0 }]
    : collapse(result.value.changes, 3),
)

const empty = computed(() => left.value === '' && right.value === '')
</script>

<template>
  <div class="flex h-full flex-col gap-2 p-3">
    <div class="grid shrink-0 grid-cols-2 gap-2">
      <textarea
        v-model="left"
        rows="4"
        spellcheck="false"
        :placeholder="t('diff.before')"
        :aria-label="t('diff.before')"
        class="resize-none border border-line bg-paper p-2 font-mono text-xs text-ink placeholder:text-faint"
      ></textarea>
      <textarea
        v-model="right"
        rows="4"
        spellcheck="false"
        :placeholder="t('diff.after')"
        :aria-label="t('diff.after')"
        class="resize-none border border-line bg-paper p-2 font-mono text-xs text-ink placeholder:text-faint"
      ></textarea>
    </div>

    <div v-if="!empty" class="flex shrink-0 items-baseline gap-3 font-mono text-[0.65rem]">
      <span class="text-positive">+{{ summary.added }}</span>
      <span class="text-critical">&minus;{{ summary.removed }}</span>
      <span class="text-faint">{{ t('diff.unchanged', { count: summary.unchanged }) }}</span>
      <button
        type="button"
        class="ml-auto text-faint transition-colors duration-150 hover:text-accent"
        @click="showAll = !showAll"
      >
        {{ showAll ? t('diff.collapse') : t('diff.expand') }}
      </button>
    </div>

    <p v-if="result.truncated" class="shrink-0 text-xs leading-relaxed text-warning">
      {{ t('diff.truncated') }}
    </p>

    <div v-if="!empty" class="min-h-0 flex-1 overflow-auto border border-line bg-raised">
      <template v-for="(hunk, hunkIndex) in hunks" :key="hunkIndex">
        <p
          v-if="hunk.skipped > 0"
          class="border-y border-line px-2 py-0.5 font-mono text-[0.6rem] text-faint"
        >
          {{ t('diff.skipped', { count: hunk.skipped }) }}
        </p>
        <p
          v-for="(change, index) in hunk.changes"
          :key="`${hunkIndex}-${index}`"
          class="flex gap-2 px-2 font-mono text-xs leading-relaxed"
          :class="{
            'bg-positive/10': change.op === 'insert',
            'bg-critical/10': change.op === 'delete',
          }"
        >
          <span class="w-4 shrink-0 select-none text-faint">
            {{ change.op === 'insert' ? '+' : change.op === 'delete' ? '−' : '' }}
          </span>
          <span class="tnum w-8 shrink-0 select-none text-right text-faint">
            {{ (change.aIndex ?? change.bIndex ?? 0) + 1 }}
          </span>
          <span
            class="whitespace-pre-wrap break-all"
            :class="change.op === 'equal' ? 'text-muted' : 'text-ink'"
          >{{ change.value === '' ? ' ' : change.value }}</span>
        </p>
      </template>
    </div>

    <p v-else class="flex-1 text-xs leading-relaxed text-muted">{{ t('diff.empty') }}</p>
  </div>
</template>
