import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'focus-timer',
  title: { nb: 'Lesetimer', en: 'Study timer' },
  description: {
    nb: 'Nedtelling til neste pause, med alarm. Standard 45/10 — ikke 25/5, og widgeten sier hvorfor.',
    en: 'Countdown to your next break, with an alarm. Defaults to 45/10 — not 25/5, and it says why.',
  },
  category: 'study',
  icon: 'hourglass',
  sizes: [
    { w: 3, h: 2 },
    { w: 4, h: 2 },
    { w: 4, h: 3 },
    { w: 6, h: 3 },
  ],
  defaultSize: { w: 4, h: 2 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
  settings: () => import('./Settings.vue'),
}

export default definition
