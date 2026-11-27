import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'regex',
  title: { nb: 'Regex-tester', en: 'Regex tester' },
  description: {
    nb: 'Treff markert i teksten, og gruppene forklart med nummeret sitt.',
    en: 'Matches highlighted in the text, and the groups explained with their numbers.',
  },
  category: 'tools',
  icon: 'search',
  sizes: [{ w: 4, h: 3 }, { w: 6, h: 3 }, { w: 6, h: 4 }, { w: 12, h: 4 }],
  defaultSize: { w: 6, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
