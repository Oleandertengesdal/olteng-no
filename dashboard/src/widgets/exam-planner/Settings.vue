<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import { useExamPlan } from '@/study/useExamPlan.ts'
import { newExamId } from '@/data/study/plan.ts'

const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const { sortedExams, addExam, removeExam, blocksPerDay } = useExamPlan()

const subject = ref('')
const date = ref('')
const credits = ref(7.5)

const canAdd = () =>
  subject.value.trim() !== '' && /^\d{4}-\d{2}-\d{2}$/.test(date.value) && credits.value > 0

const add = () => {
  if (!canAdd()) return
  addExam({
    id: newExamId(),
    subject: subject.value.trim(),
    date: date.value,
    credits: credits.value,
  })
  subject.value = ''
  date.value = ''
  credits.value = 7.5
}
</script>

<template>
  <div class="flex h-full flex-col gap-3 overflow-auto p-3">
    <form class="flex flex-col gap-2" @submit.prevent="add">
      <input
        v-model="subject"
        type="text"
        placeholder="TDT4109"
        :aria-label="t('examPlanner.subject')"
        class="w-full border border-line bg-paper px-2 py-1.5 text-sm text-ink placeholder:text-faint"
      />

      <div class="flex gap-2">
        <label class="flex flex-1 flex-col gap-1">
          <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
            {{ t('examPlanner.date') }}
          </span>
          <input
            v-model="date"
            type="date"
            class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
          />
        </label>

        <label class="flex w-28 flex-col gap-1">
          <span class="font-mono text-[0.65rem] uppercase tracking-[0.1em] text-faint">
            {{ t('examPlanner.creditsLabel') }}
          </span>
          <input
            v-model.number="credits"
            type="number"
            min="1"
            max="60"
            step="2.5"
            class="tnum w-full border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
          />
        </label>
      </div>

      <button type="submit" class="btn self-start" :disabled="!canAdd()">
        <AppIcon name="plus" :size="14" />
        {{ t('examPlanner.add') }}
      </button>
    </form>

    <ul v-if="sortedExams.length > 0" role="list" class="divide-y divide-line border border-line">
      <li v-for="exam in sortedExams" :key="exam.id" class="flex items-center gap-2">
        <span class="min-w-0 flex-1 truncate px-2.5 py-1.5 text-sm text-ink">
          {{ exam.subject }}
          <span class="tnum font-mono text-xs text-faint">{{ exam.date }} · {{ exam.credits }} sp</span>
        </span>
        <button
          type="button"
          class="px-2 text-faint transition-colors duration-150 hover:text-critical"
          :aria-label="t('examPlanner.remove', { subject: exam.subject })"
          @click="removeExam(exam.id)"
        >
          <AppIcon name="close" :size="14" />
        </button>
      </li>
    </ul>

    <label class="flex items-center gap-2 border-t border-line pt-3 text-sm text-ink">
      {{ t('examPlanner.blocksPerDay') }}
      <input
        v-model.number="blocksPerDay"
        type="number"
        min="1"
        max="16"
        step="1"
        class="tnum w-16 border border-line bg-paper px-2 py-1 font-mono text-sm text-ink"
      />
    </label>
    <p class="text-[0.7rem] leading-relaxed text-muted">{{ t('examPlanner.blocksNote') }}</p>

    <button type="button" class="btn btn-primary mt-auto self-start" @click="emit('close')">
      {{ t('common.done') }}
    </button>
  </div>
</template>
