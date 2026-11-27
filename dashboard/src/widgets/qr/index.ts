import type { WidgetDefinition } from '../types.ts'

const definition: WidgetDefinition = {
  id: 'qr',
  title: { nb: 'QR-kode', en: 'QR code' },
  description: {
    nb: 'Lag en QR-kode av tekst eller en lenke. Spesifikasjonen er implementert her, ikke hentet fra en pakke.',
    en: 'Make a QR code from text or a link. The specification is implemented here, not pulled from a package.',
  },
  category: 'tools',
  icon: 'grid',
  sizes: [{ w: 3, h: 3 }, { w: 4, h: 3 }, { w: 4, h: 4 }],
  defaultSize: { w: 3, h: 3 },
  needsNetwork: false,
  component: () => import('./Widget.vue'),
}

export default definition
