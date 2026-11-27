import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'contrast',
  title: { nb: 'Kontrastsjekker', en: 'Contrast checker' },
  description: {
    nb: 'WCAG-forhold mellom to farger, med forslag til nærmeste farge som består.',
    en: 'The WCAG ratio between two colours, with the nearest passing colour suggested.',
  },
  category: 'tools',
  icon: 'theme',
  sizes: [{ w: 3, h: 2 }, { w: 4, h: 3 }, { w: 6, h: 3 }],
  defaultSize: { w: 4, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
