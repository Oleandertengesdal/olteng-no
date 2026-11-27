import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'cron',
  title: { nb: 'Cron-forklarer', en: 'Cron explainer' },
  description: {
    nb: 'Oversetter et cron-uttrykk til ord og viser de neste kjøringene.',
    en: 'Translates a cron expression into words and shows the next runs.',
  },
  category: 'tools',
  icon: 'calendar',
  sizes: [{ w: 4, h: 2 }, { w: 4, h: 3 }, { w: 6, h: 3 }],
  defaultSize: { w: 4, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
