import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'password',
  title: { nb: 'Passordgenerator', en: 'Password generator' },
  description: {
    nb: 'Med entropi i biter, og en ærlig forklaring av hva tallet betyr.',
    en: 'With entropy in bits, and an honest explanation of what the number means.',
  },
  category: 'tools',
  icon: 'settings',
  sizes: [{ w: 3, h: 2 }, { w: 4, h: 3 }, { w: 6, h: 3 }],
  defaultSize: { w: 4, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
