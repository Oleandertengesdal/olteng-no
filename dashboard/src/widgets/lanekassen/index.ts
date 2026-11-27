import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'lanekassen',
  title: { nb: 'Lånekassen', en: 'Lånekassen' },
  description: {
    nb: 'Hvor mye av basislånet som blir stipend. Satser for 2026–2027, med kilde.',
    en: 'How much of the basic loan becomes a grant. 2026–2027 rates, with a source.',
  },
  category: 'money',
  icon: 'grid',
  sizes: [
    { w: 4, h: 3 },
    { w: 6, h: 3 },
    { w: 6, h: 4 },
  ],
  defaultSize: { w: 6, h: 3 },
  needsNetwork: false,
  // Ingen egen innstillingsfane: i en kalkulator *er* inndataene innholdet.
  component: () => import('./Widget.vue'),
}

export default definition
