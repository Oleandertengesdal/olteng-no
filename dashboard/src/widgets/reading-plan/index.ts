import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'reading-plan',
  title: { nb: 'Dagens leseplan', en: "Today's reading plan" },
  description: {
    nb: 'Hva dagen skal brukes til, hentet fra eksamensplanleggeren. Trykk for å starte lesetimeren.',
    en: 'What today is for, taken from the exam planner. Tap to start the study timer.',
  },
  category: 'day',
  icon: 'check',
  sizes: [
    { w: 3, h: 2 },
    { w: 4, h: 2 },
    { w: 4, h: 3 },
  ],
  defaultSize: { w: 3, h: 2 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
