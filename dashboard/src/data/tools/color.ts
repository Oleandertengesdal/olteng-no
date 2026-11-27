/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  KONTRASTSJEKKER
 *
 *  Selve matematikken ligger allerede i design/contrast.ts, fordi bygget bruker
 *  den til å måle fargemodusene. Her er det som trengs for å gjøre den til et
 *  verktøy: parsing av det folk faktisk limer inn, og et forslag til nærmeste
 *  farge som består.
 *
 *  Forslaget justerer lyshet og lar kulør og metning være i fred. Det er et
 *  valg: en farge som består men har mistet fargen sin er ikke et brukbart
 *  svar for noen som holder på med en profil.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { WCAG, contrastRatio, floorRatio, toHex, type Rgb } from '@/design/contrast.ts'

/* ── Parsing ───────────────────────────────────────────────────────────────
   Fire formater. Det siste er grunnen til at verktøyet er nyttig i dette
   prosjektet: «26 22 18» er slik dashbordet selv lagrer fargene sine, fordi
   Tailwind trenger kanalene hver for seg for å kunne sette gjennomsikt.      */

const clamp = (value: number): number => Math.min(255, Math.max(0, Math.round(value)))

export const parseColor = (input: string): Rgb | null => {
  const text = input.trim().toLowerCase()
  if (text === '') return null

  const hex = text.startsWith('#') ? text.slice(1) : /^[0-9a-f]{3,8}$/.test(text) ? text : null
  if (hex) {
    if (hex.length === 3 || hex.length === 4) {
      const chars = [...hex.slice(0, 3)]
      return chars.map((char) => parseInt(char + char, 16)) as unknown as Rgb
    }
    if (hex.length === 6 || hex.length === 8) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
      ]
    }
    return null
  }

  // rgb(26, 22, 18), rgb(26 22 18 / 80%), «26 22 18» og «26, 22, 18».
  const rgbMatch = /^rgba?\(([^)]+)\)$/.exec(text)
  const body = rgbMatch ? rgbMatch[1]! : text

  const parts = body
    .split('/')[0]!
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number)

  if (parts.length < 3 || parts.some((value) => !Number.isFinite(value))) return null

  return [clamp(parts[0]!), clamp(parts[1]!), clamp(parts[2]!)]
}

export const toRgbTriplet = ([r, g, b]: Rgb): string => `${r} ${g} ${b}`

export { toHex, contrastRatio, floorRatio, WCAG }

/* ── Vurdering ─────────────────────────────────────────────────────────────  */

export type TextSize = 'normal' | 'large'

export interface Verdict {
  ratio: number
  /** Består AA for den valgte tekststørrelsen? */
  aa: boolean
  aaa: boolean
  /** Består kravet til grensesnittkomponenter og grafikk? */
  ui: boolean
  requiredAA: number
  requiredAAA: number
}

/**
 * «Stor tekst» er minst 24 px, eller 19 px i halvfet.
 *
 * Ikke «litt større enn brødtekst». Grensen er den vanligste kontrastfeilen
 * som finnes: en 11 px etikett er vanlig tekst og krever 4,5:1, ikke 3:1.
 */
export const judge = (foreground: Rgb, background: Rgb, size: TextSize): Verdict => {
  const ratio = contrastRatio(foreground, background)
  const floored = floorRatio(ratio)

  const requiredAA = size === 'large' ? WCAG.largeTextAA : WCAG.textAA
  const requiredAAA = size === 'large' ? WCAG.textAA : WCAG.textAAA

  return {
    ratio,
    aa: floored >= requiredAA,
    aaa: floored >= requiredAAA,
    ui: floored >= WCAG.uiAA,
    requiredAA,
    requiredAAA,
  }
}

/* ── Forslag ───────────────────────────────────────────────────────────────  */

const luminanceOf = (rgb: Rgb): number => {
  const linear = rgb.map((channel) => {
    const c = channel / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!
}

/** Skalerer alle tre kanalene like mye. Beholder kulør, endrer bare lyshet. */
const scaled = (rgb: Rgb, factor: number): Rgb =>
  [clamp(rgb[0] * factor), clamp(rgb[1] * factor), clamp(rgb[2] * factor)] as Rgb

const mixedWithWhite = (rgb: Rgb, amount: number): Rgb =>
  [
    clamp(rgb[0] + (255 - rgb[0]) * amount),
    clamp(rgb[1] + (255 - rgb[1]) * amount),
    clamp(rgb[2] + (255 - rgb[2]) * amount),
  ] as Rgb

/**
 * Nærmeste farge som består, funnet ved binærsøk på lyshet.
 *
 * Retningen bestemmes av bakgrunnen: er den lys, må teksten mørknes; er den
 * mørk, må den lysne. Hundre trinn er mer enn nok til å treffe innenfor ett
 * kanaltrinn, og binærsøket bruker rundt sju.
 *
 * Svarer null når det ikke finnes noen løsning — det skjer når selv ren svart
 * eller ren hvit ikke rekker, altså når bakgrunnen ligger midt i skalaen og
 * kravet er AAA.
 */
export const nearestPassing = (
  foreground: Rgb,
  background: Rgb,
  required: number,
): Rgb | null => {
  if (floorRatio(contrastRatio(foreground, background)) >= required) return foreground

  const darken = luminanceOf(background) > luminanceOf(foreground)

  const at = (amount: number): Rgb =>
    darken ? scaled(foreground, 1 - amount) : mixedWithWhite(foreground, amount)

  // Rekker ytterpunktet i det hele tatt?
  if (floorRatio(contrastRatio(at(1), background)) < required) return null

  let low = 0
  let high = 1
  for (let i = 0; i < 20; i += 1) {
    const mid = (low + high) / 2
    if (floorRatio(contrastRatio(at(mid), background)) >= required) high = mid
    else low = mid
  }

  return at(high)
}
