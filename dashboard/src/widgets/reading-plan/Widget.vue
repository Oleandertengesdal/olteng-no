<script setup lang="ts">
/**
 * Dagens leseplan.
 *
 * Ingen egne data — den er en visning av eksamensplanleggeren, og det er
 * meningen. En leseplan som krever at du legger inn eksamenene dine to ganger
 * er ingen leseplan.
 *
 * Trykk på et emne starter lesetimeren på det emnet. Det er hele koblingen
 * mellom B1, B2 og A6: planen sier hva, timeren måler hvor lenge.
 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import WidgetState from '@/components/WidgetState.vue'
import { useExamPlan } from '@/study/useExamPlan.ts'
import { useFocusTimer } from '@/study/useFocusTimer.ts'
import type { WidgetProps } from '../types.ts'

defineProps<WidgetProps>()

const { t } = useI18n()
const { todayPlan, exams } = useExamPlan()
const timer = useFocusTimer()

const allocation = computed(() => todayPlan.value?.allocation ?? [])
const examsToday = computed(() => todayPlan.value?.examsToday ?? [])
const totalBlocks = computed(() => allocation.value.reduce((sum, item) => sum + item.blocks, 0))

/** Antall bolker som allerede er lest i dag, uansett emne. */
const done = computed(() => timer.completedBlocks.value)
</script>

<template>
  <div class="flex h-full flex-col">
    <WidgetState
      v-if="exams.length === 0"
      kind="empty"
      :title="t('readingPlan.noExams')"
      :message="t('readingPlan.noExamsNote')"
    />

    <template v-else>
      <!-- Eksamen i dag slår alt annet. Da er det ikke lesing som er dagens
           oppgave. -->
      <div v-if="examsToday.length > 0" class="shrink-0 border-b border-line px-3 py-2">
        <p class="eyebrow mb-0.5">{{ t('readingPlan.examToday') }}</p>
        <p class="truncate text-sm text-accent">
          {{ examsToday.map((e) => e.subject).join(', ') }}
        </p>
      </div>

      <div v-if="allocation.length === 0" class="flex flex-1 items-center px-3">
        <p class="text-xs leading-relaxed text-muted">{{ t('readingPlan.nothing') }}</p>
      </div>

      <ul v-else role="list" class="min-h-0 flex-1 divide-y divide-line overflow-auto">
        <li v-for="item in allocation" :key="item.examId">
          <button
            type="button"
            class="group flex w-full items-baseline gap-2.5 px-3 py-2 text-left transition-colors duration-150 ease-editorial hover:bg-raised"
            @click="timer.startFor(item.subject)"
          >
            <span class="tnum w-5 shrink-0 text-right font-display text-xl leading-none text-ink">
              {{ item.blocks }}
            </span>
            <span class="shrink-0 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-faint">
              {{ t('readingPlan.blocks') }}
            </span>
            <span
              class="min-w-0 flex-1 truncate text-sm transition-colors duration-150"
              :class="timer.subject.value === item.subject ? 'text-accent' : 'text-ink'"
            >
              {{ item.subject }}
            </span>
            <span
              class="shrink-0 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-faint opacity-0 transition-opacity duration-150 group-hover:opacity-100"
            >
              {{ t('readingPlan.start') }}
            </span>
            <AppIcon name="chevronRight" :size="14" class="shrink-0 text-faint" />
          </button>
        </li>
      </ul>

      <p
        v-if="totalBlocks > 0"
        class="shrink-0 border-t border-line px-3 py-1.5 font-mono text-[0.65rem] text-faint"
      >
        {{ t('readingPlan.progress', { done, total: totalBlocks }) }}
      </p>
    </template>
  </div>
</template>
