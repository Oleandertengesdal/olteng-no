import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'power',
  title: { nb: 'Strømpris', en: 'Electricity price' },
  description: {
    nb: 'Spotpris time for time i ditt prisområde, med billigste timer markert.',
    en: 'Hour-by-hour spot price in your price area, with the cheapest hours marked.',
  },
  category: 'money',
  icon: 'grid',
  sizes: [
    { w: 4, h: 2 },
    { w: 6, h: 2 },
    { w: 6, h: 3 },
    { w: 12, h: 3 },
  ],
  defaultSize: { w: 6, h: 2 },
  needsNetwork: true,
  component: () => import('./Widget.vue'),
  settings: () => import('./Settings.vue'),
}

export default definition
