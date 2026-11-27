import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'diff',
  title: { nb: 'Tekstdiff', en: 'Text diff' },
  description: {
    nb: 'Hva som er endret mellom to tekster, med Myers-algoritmen.',
    en: 'What changed between two texts, using the Myers algorithm.',
  },
  category: 'tools',
  icon: 'pencil',
  sizes: [
    { w: 4, h: 3 },
    { w: 6, h: 4 },
    { w: 12, h: 4 },
  ],
  defaultSize: { w: 6, h: 4 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
