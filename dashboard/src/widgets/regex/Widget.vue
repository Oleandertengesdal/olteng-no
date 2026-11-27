<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FLAGS, groupsOf, runRegex, segments } from '@/data/tools/regex.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const { t, locale } = useI18n()
const lang = computed(() => locale.value as 'nb' | 'en')

const pattern = ref('(\\w+)@(\\w+\\.\\w+)')
const flags = ref('gi')
const input = ref('ada@olteng.no, bo@ntnu.no')

const result = computed(() => runRegex(pattern.value, flags.value, input.value))
const groups = computed(() => groupsOf(pattern.value))

const parts = computed(() =>
  result.value.ok ? segments(input.value, result.value.matches) : [{ text: input.value, match: null }],
)

const toggleFlag = (flag: string) => {
  flags.value = flags.value.includes(flag)
    ? flags.value.replace(flag, '')
    : flags.value + flag
}
</script>

<template>
  <div class="flex h-full flex-col gap-2 overflow-auto p-3">
    <div class="flex shrink-0 items-center gap-1">
      <span class="font-mono text-sm text-faint">/</span>
      <input
        v-model="pattern"
        type="text"
        spellcheck="false"
        :aria-label="t('regex.pattern')"
        class="min-w-0 flex-1 border border-line bg-paper px-2 py-1 font-mono text-xs text-ink"
      />
      <span class="font-mono text-sm text-faint">/</span>
      <span class="font-mono text-xs text-muted">{{ flags }}</span>
    </div>

    <div class="flex shrink-0 flex-wrap gap-1">
      <button
        v-for="option in FLAGS"
        :key="option.flag"
        type="button"
        class="border border-line px-1.5 py-0.5 font-mono text-[0.65rem] transition-colors duration-150"
        :class="flags.includes(option.flag) ? 'border-accent text-accent' : 'text-faint hover:text-ink'"
        :aria-pressed="flags.includes(option.flag)"
        :title="option[lang]"
        @click="toggleFlag(option.flag)"
      >
        {{ option.flag }}
      </button>
    </div>

    <p v-if="!result.ok" class="shrink-0 font-mono text-xs leading-relaxed text-critical">
      {{ result.error }}
    </p>

    <textarea
      v-model="input"
      rows="3"
      spellcheck="false"
      :aria-label="t('regex.testText')"
      class="shrink-0 resize-none border border-line bg-paper p-2 font-mono text-xs text-ink"
    ></textarea>

    <!-- Treffene markert i teksten. Bakgrunn framfor farge på skriften, slik at
         markeringen ikke blir borte når treffet er ett tegn langt. -->
    <output class="min-h-0 shrink-0 overflow-auto border border-line bg-raised p-2 font-mono text-xs">
      <span v-for="(part, index) in parts" :key="index" :class="part.match !== null ? 'bg-accent/25 text-ink' : 'text-muted'">{{ part.text }}</span>
    </output>

    <template v-if="result.ok">
      <p class="shrink-0 font-mono text-[0.65rem] text-faint">
        {{ t('regex.matchCount', { count: result.matches.length }) }}
        <span v-if="result.truncated" class="text-warning"> · {{ t('regex.truncated') }}</span>
      </p>

      <!-- Gruppene med nummeret sitt. Å telle parenteser selv er den vanligste
           måten å bruke feil gruppe på. -->
      <div v-if="groups.length > 0" class="shrink-0 border-t border-line pt-2">
        <p class="eyebrow mb-1">{{ t('regex.groups') }}</p>
        <ul class="space-y-0.5">
          <li v-for="group in groups" :key="group.index" class="flex items-baseline gap-2 font-mono text-xs">
            <span class="w-8 shrink-0 text-faint">${{ group.index }}</span>
            <span v-if="group.name" class="text-accent">{{ group.name }}</span>
            <span class="truncate text-muted">
              {{ result.matches[0]?.captures[group.index - 1] ?? t('regex.noMatch') }}
            </span>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>
