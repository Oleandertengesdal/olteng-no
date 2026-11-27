import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'json-csv',
  title: { nb: 'JSON og CSV', en: 'JSON and CSV' },
  description: {
    nb: 'Konverter begge veier. Alt skjer i nettleseren — ingenting sendes noe sted.',
    en: 'Convert both ways. Everything happens in your browser — nothing is sent anywhere.',
  },
  category: 'tools',
  icon: 'grid',
  sizes: [{ w: 4, h: 3 }, { w: 6, h: 3 }, { w: 6, h: 4 }, { w: 12, h: 4 }],
  defaultSize: { w: 6, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
