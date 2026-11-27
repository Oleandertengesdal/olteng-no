import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'income-cap',
  title: { nb: 'Fribeløp', en: 'Income cap' },
  description: {
    nb: 'Hvor mye du kan tjene resten av året før stipendet reduseres.',
    en: 'How much you can earn for the rest of the year before your grant is reduced.',
  },
  category: 'money',
  icon: 'hourglass',
  sizes: [
    { w: 3, h: 2 },
    { w: 4, h: 2 },
    { w: 4, h: 3 },
  ],
  defaultSize: { w: 4, h: 2 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
