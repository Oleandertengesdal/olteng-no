<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import WidgetState from '@/components/WidgetState.vue'
import { useExamPlan } from '@/study/useExamPlan.ts'
import { daysBetween, totalBlocksPerExam } from '@/data/study/plan.ts'
import { formatCredits } from '@/data/study/grades.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()
const emit = defineEmits<{ openSettings: [] }>()

const { t, locale } = useI18n()
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

const { sortedExams, plan, today, blocksPerDay } = useExamPlan()

const totals = computed(() => totalBlocksPerExam(plan.value))

const rows = computed(() =>
  sortedExams.value.map((exam) => {
    const left = daysBetween(today.value, exam.date)
    return {
      exam,
      left,
      blocks: totals.value[exam.id] ?? 0,
      when: new Date(`${exam.date}T12:00:00`).toLocaleDateString(intlLocale.value, {
        day: 'numeric',
        month: 'short',
      }),
    }
  }),
)

/** Dagens fordeling, øverst — det er det man kommer for. */
const todayAllocation = computed(() => plan.value[0]?.allocation ?? [])
</script>

<template>
  <div class="flex h-full flex-col">
    <WidgetState
      v-if="sortedExams.length === 0"
      kind="empty"
      :title="t('examPlanner.empty')"
      :message="t('examPlanner.emptyNote')"
      :action-label="t('examPlanner.add')"
      @action="emit('openSettings')"
    />

    <template v-else>
      <div v-if="todayAllocation.length > 0" class="shrink-0 border-b border-line px-3 py-2">
        <p class="eyebrow mb-1">{{ t('examPlanner.todayHeading', { blocks: blocksPerDay }) }}</p>
        <ul class="flex flex-wrap gap-x-4 gap-y-1">
          <li v-for="item in todayAllocation" :key="item.examId" class="flex items-baseline gap-1.5">
            <span class="tnum font-display text-lg leading-none text-ink">{{ item.blocks }}</span>
            <span class="truncate text-sm text-muted">{{ item.subject }}</span>
          </li>
        </ul>
      </div>

      <ul role="list" class="min-h-0 flex-1 divide-y divide-line overflow-auto">
        <li
          v-for="row in rows"
          :key="row.exam.id"
          class="flex items-baseline gap-3 px-3 py-1.5"
          :class="row.left < 0 ? 'opacity-55' : ''"
        >
          <span class="tnum w-10 shrink-0 text-right font-display text-lg leading-none text-ink">
            <template v-if="row.left >= 0">{{ row.left }}</template>
            <template v-else>&ndash;</template>
          </span>
          <span class="shrink-0 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-faint">
            {{ row.left >= 0 ? t('examPlanner.daysLeft') : t('examPlanner.done') }}
          </span>

          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm text-ink">{{ row.exam.subject }}</span>
            <span class="block truncate font-mono text-[0.65rem] text-faint">
              {{ row.when }} &middot;
              {{ t('examPlanner.credits', { credits: formatCredits(row.exam.credits, intlLocale) }) }}
            </span>
          </span>

          <span
            v-if="row.blocks > 0"
            class="tnum shrink-0 font-mono text-[0.65rem] text-muted"
            :title="t('examPlanner.totalBlocksTitle')"
          >
            {{ t('examPlanner.totalBlocks', { blocks: row.blocks }) }}
          </span>
        </li>
      </ul>

      <!-- Fordelingen er et forslag, ikke et fasitsvar. Det står i klartekst
           framfor å la tallene se ut som noe de ikke er. -->
      <p class="shrink-0 border-t border-line px-3 py-1.5 text-[0.65rem] leading-relaxed text-faint">
        {{ t('examPlanner.method') }}
      </p>
    </template>
  </div>
</template>
