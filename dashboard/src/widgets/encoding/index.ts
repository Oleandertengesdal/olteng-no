import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'encoding',
  title: { nb: 'Base64, URL og JWT', en: 'Base64, URL and JWT' },
  description: {
    nb: 'Kode, dekode og inspiser. En JWT limes aldri inn på et fremmed nettsted igjen.',
    en: 'Encode, decode and inspect. Never paste a JWT into someone else’s website again.',
  },
  category: 'tools',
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
