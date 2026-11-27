/**
 * Eksamensplanen, som delt tilstand.
 *
 * Eksamener og bolker per dag ligger på modulnivå og ikke per widget-forekomst,
 * fordi to widgets bruker dem: planleggeren som eier dem, og dagens leseplan
 * som leser dem. Det er det ene stedet i dashbordet der to widgets deler data,
 * og det er fordi beskrivelsen sier at A6 skal hente fra B1 — en leseplan som
 * krever at du legger inn eksamenene dine to ganger er ingen leseplan.
 *
 * Karakterer deles derimot ikke. Emner du skal opp i og emner du har tatt er
 * to forskjellige lister som tilfeldigvis har noen felt til felles, og å slå
 * dem sammen ville tvunget én modell til å dekke begge dårlig.
 */

import { computed, ref, watch } from 'vue'
import { read, write } from '@/data/storage.ts'
import { buildPlan, isExam, planForDate, sortExams, toIsoDate, type Exam } from '@/data/study/plan.ts'

const STORE_KEY = 'exam-plan'

interface ExamPlanState {
  exams: Exam[]
  /** Hvor mange lesebolker en dag har plass til. */
  blocksPerDay: number
}

const DEFAULT_STATE: ExamPlanState = { exams: [], blocksPerDay: 4 }

const isState = (value: unknown): value is ExamPlanState => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  return (
    Array.isArray(s.exams) &&
    s.exams.every(isExam) &&
    Number.isInteger(s.blocksPerDay) &&
    (s.blocksPerDay as number) > 0 &&
    (s.blocksPerDay as number) <= 16
  )
}

const state = ref<ExamPlanState>(read<ExamPlanState>(STORE_KEY, DEFAULT_STATE, isState))

watch(state, (value) => write(STORE_KEY, value), { deep: true })

/**
 * Dagens dato som ISO, oppdatert ved midnatt.
 *
 * Uten dette ville en fane som står åpen over natten vise gårsdagens plan. Vi
 * setter én tidtaker til neste midnatt framfor å sjekke hvert minutt.
 */
const today = ref(toIsoDate(new Date()))

if (typeof window !== 'undefined') {
  const scheduleMidnight = () => {
    const next = new Date()
    next.setHours(24, 0, 5, 0)
    window.setTimeout(() => {
      today.value = toIsoDate(new Date())
      scheduleMidnight()
    }, next.getTime() - Date.now())
  }
  scheduleMidnight()

  // Fanen kan ha ligget i bakgrunnen over midnatt uten at tidtakeren fikk kjøre.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') today.value = toIsoDate(new Date())
  })
}

const plan = computed(() => buildPlan(state.value.exams, state.value.blocksPerDay, today.value))

export const useExamPlan = () => ({
  exams: computed(() => state.value.exams),
  sortedExams: computed(() => sortExams(state.value.exams, today.value)),
  blocksPerDay: computed({
    get: () => state.value.blocksPerDay,
    set: (value: number) => {
      state.value = { ...state.value, blocksPerDay: Math.min(16, Math.max(1, Math.round(value))) }
    },
  }),
  today,
  plan,
  /** Dagens fordeling. Det dagens leseplan viser. */
  todayPlan: computed(() => planForDate(plan.value, today.value)),

  addExam: (exam: Exam) => {
    state.value = { ...state.value, exams: [...state.value.exams, exam] }
  },
  removeExam: (id: string) => {
    state.value = { ...state.value, exams: state.value.exams.filter((e) => e.id !== id) }
  },
  updateExam: (id: string, patch: Partial<Exam>) => {
    state.value = {
      ...state.value,
      exams: state.value.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }
  },
})
