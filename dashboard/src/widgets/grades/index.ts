import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'grades',
  title: { nb: 'Karaktersnitt', en: 'Grade average' },
  description: {
    nb: 'Vektet etter studiepoeng, ikke et snitt av bokstavene. Med målkalkulator og lim-inn-import.',
    en: 'Weighted by credits, not an average of the letters. With a target calculator and paste import.',
  },
  category: 'study',
  icon: 'grid',
  sizes: [
    { w: 3, h: 2 },
    { w: 4, h: 2 },
    { w: 4, h: 3 },
    { w: 6, h: 3 },
  ],
  defaultSize: { w: 4, h: 2 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
  settings: () => import('./Settings.vue'),
}

export default definition
