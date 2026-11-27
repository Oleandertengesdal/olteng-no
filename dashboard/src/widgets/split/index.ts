import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'split',
  title: { nb: 'Spleis', en: 'Split' },
  description: {
    nb: 'Del utgifter i en gruppe, med færrest mulig overføringer. Kan deles som lenke.',
    en: 'Split expenses in a group, with as few transfers as possible. Shareable as a link.',
  },
  category: 'money',
  icon: 'link',
  sizes: [
    { w: 4, h: 3 },
    { w: 6, h: 3 },
    { w: 6, h: 4 },
  ],
  defaultSize: { w: 6, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
