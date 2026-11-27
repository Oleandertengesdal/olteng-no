import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'exam-planner',
  title: { nb: 'Eksamensplanlegger', en: 'Exam planner' },
  description: {
    nb: 'Legg inn eksamener med dato og studiepoeng. Lesebolkene fordeles etter hva som haster mest.',
    en: 'Enter exams with date and credits. Study blocks are allocated by what is most urgent.',
  },
  category: 'study',
  icon: 'calendar',
  sizes: [
    { w: 4, h: 3 },
    { w: 6, h: 3 },
    { w: 6, h: 4 },
    { w: 12, h: 4 },
  ],
  defaultSize: { w: 6, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
  settings: () => import('./Settings.vue'),
}

export default definition
