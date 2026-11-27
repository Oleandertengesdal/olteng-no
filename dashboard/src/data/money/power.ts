/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  STRØMPRIS — ren logikk
 *
 *  Kilde: hvakosterstrommen.no. Åpent og gratis, ingen nøkkel. Prisene kommer
 *  fra ENTSO-E i euro og er omregnet til kroner med dagskursen fra Norges Bank.
 *
 *  Fire ting som er lette å bomme på, og som alt under tar hensyn til:
 *
 *    1. Prisene er UTEN mva. NO4 i Nord-Norge betaler ikke mva på strøm i det
 *       hele tatt, så påslaget må være sonebetinget — ikke en global bryter.
 *    2. Morgendagens priser publiseres tidligst kl. 13. Før det svarer API-et
 *       404, som er en forventet tilstand og ikke en feil.
 *    3. Et døgn har ikke alltid 24 timer. Ved overgang til og fra sommertid får
 *       man 23 eller 25 punkter. Ingenting her antar 24.
 *    4. Prisene gjelder norsk tid uansett hvor leseren sitter. En student på
 *       utveksling skal se det norske døgnet.
 *
 *  Alt regnes i øre per kWh. API-et leverer kroner, men øre er enheten
 *  bransjen, strømstøtteordningen og folk flest bruker — og å blande kroner og
 *  øre i samme kodebase er en klassisk kilde til feil på en faktor hundre.
 *  Omregningen skjer på ett eneste sted: `parsePrices`.
 *
 *  Portert og forenklet fra olteng.no.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { Bilingual } from '../bilingual.ts'

export const OSLO = 'Europe/Oslo'
export const VAT_RATE = 0.25

/* ── Prisområder ───────────────────────────────────────────────────────────
   Rekkefølgen er nord til sør, som er slik folk tegner Norge — ikke NO1 til
   NO5, som er en nummerering uten geografisk logikk.                         */

export type ZoneId = 'NO4' | 'NO3' | 'NO5' | 'NO1' | 'NO2'

export interface Zone {
  id: ZoneId
  city: string
  region: Bilingual
  /** Nord-Norge har fritak for merverdiavgift på strøm. */
  vatExempt: boolean
}

export const ZONES: readonly Zone[] = [
  {
    id: 'NO4',
    city: 'Tromsø',
    region: { nb: 'Nord-Norge', en: 'Northern Norway' },
    vatExempt: true,
  },
  { id: 'NO3', city: 'Trondheim', region: { nb: 'Midt-Norge', en: 'Central Norway' }, vatExempt: false },
  { id: 'NO5', city: 'Bergen', region: { nb: 'Vest-Norge', en: 'Western Norway' }, vatExempt: false },
  { id: 'NO1', city: 'Oslo', region: { nb: 'Øst-Norge', en: 'Eastern Norway' }, vatExempt: false },
  { id: 'NO2', city: 'Kristiansand', region: { nb: 'Sør-Norge', en: 'Southern Norway' }, vatExempt: false },
] as const

export const zoneById = (id: string): Zone => ZONES.find((z) => z.id === id) ?? ZONES[3]!

export const isZoneId = (value: unknown): value is ZoneId =>
  typeof value === 'string' && ZONES.some((z) => z.id === value)

/* ── Datoer i norsk tid ────────────────────────────────────────────────────  */

/** Datoen i Norge akkurat nå, uansett hvor leseren sitter. */
export const osloDate = (date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: OSLO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const field = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${field('year')}-${field('month')}-${field('day')}`
}

/** Timen i Norge akkurat nå, 0–23. */
export const osloHour = (date = new Date()): number =>
  Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: OSLO, hour: '2-digit', hour12: false }).format(date),
  ) % 24

/**
 * Er morgendagens priser publisert ennå?
 *
 * De slippes tidligst klokka 13 norsk tid. Spør man før det, er 404 riktig
 * svar fra API-et — og en widget som viser «feil» da, sier noe usant.
 */
export const tomorrowIsPublished = (date = new Date()): boolean => osloHour(date) >= 13

/** https://www.hvakosterstrommen.no/api/v1/prices/2026/08-09_NO1.json */
export const priceUrl = (isoDate: string, zone: ZoneId): string => {
  const [year, month, day] = isoDate.split('-')
  return `https://www.hvakosterstrommen.no/api/v1/prices/${year}/${month}-${day}_${zone}.json`
}

export const ATTRIBUTION = {
  label: 'hvakosterstrommen.no',
  url: 'https://www.hvakosterstrommen.no/',
}

/* ── Parsing ───────────────────────────────────────────────────────────────  */

export interface PricePoint {
  /** Starttidspunkt som instans. */
  start: number
  /** Timen i norsk tid, 0–23. Ikke utledet fra start i leserens sone. */
  hour: number
  /** Øre per kWh, uten mva. */
  oreExVat: number
}

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

export const parsePrices = (raw: unknown): PricePoint[] | null => {
  if (!Array.isArray(raw)) return null

  const points: PricePoint[] = []

  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null) continue
    const row = entry as Record<string, unknown>

    const kr = num(row.NOK_per_kWh)
    const startText = row.time_start
    if (kr === null || typeof startText !== 'string') continue

    const start = Date.parse(startText)
    if (Number.isNaN(start)) continue

    points.push({
      start,
      hour: Number(
        new Intl.DateTimeFormat('en-GB', {
          timeZone: OSLO,
          hour: '2-digit',
          hour12: false,
        }).format(new Date(start)),
      ) % 24,
      // Kroner til øre, på det ene stedet det skjer.
      oreExVat: kr * 100,
    })
  }

  // Ingen antakelse om 24. Et døgn kan ha 23 eller 25 punkter.
  return points.length > 0 ? points.sort((a, b) => a.start - b.start) : null
}

/** Prisen slik den står på fakturaen: med mva, unntatt i NO4. */
export const withVat = (oreExVat: number, zone: Zone): number =>
  zone.vatExempt ? oreExVat : oreExVat * (1 + VAT_RATE)

/* ── Sammendrag ────────────────────────────────────────────────────────────  */

export interface DaySummary {
  min: PricePoint
  max: PricePoint
  average: number
  /** Timene som er billigst, sortert stigende etter pris. */
  cheapest: PricePoint[]
  /** Antall timer i døgnet. 23 eller 25 ved sommertidsovergang. */
  hours: number
}

export const summarise = (points: PricePoint[], cheapestCount = 3): DaySummary | null => {
  if (points.length === 0) return null

  let min = points[0]!
  let max = points[0]!
  let sum = 0

  for (const point of points) {
    if (point.oreExVat < min.oreExVat) min = point
    if (point.oreExVat > max.oreExVat) max = point
    sum += point.oreExVat
  }

  return {
    min,
    max,
    average: sum / points.length,
    cheapest: points
      .slice()
      .sort((a, b) => a.oreExVat - b.oreExVat)
      .slice(0, cheapestCount),
    hours: points.length,
  }
}

/** Prisen akkurat nå — punktet for inneværende norske time. */
export const currentPrice = (points: PricePoint[], date = new Date()): PricePoint | null => {
  const hour = osloHour(date)
  return points.find((point) => point.hour === hour) ?? null
}

/**
 * Søylene i grafen.
 *
 * Skalaen begynner alltid på null. En strømprisgraf med avkuttet akse
 * forstørrer en variasjon på fem øre til noe som ser dramatisk ut, og det er
 * nøyaktig den typen pynt som ser ut som data.
 */
export interface Bar {
  hour: number
  x: number
  width: number
  height: number
  oreExVat: number
  cheap: boolean
  now: boolean
}

export const bars = (
  points: PricePoint[],
  width: number,
  height: number,
  cheapest: PricePoint[],
  currentHour: number,
): Bar[] => {
  if (points.length === 0) return []

  const max = Math.max(...points.map((p) => p.oreExVat), 1)
  const slot = width / points.length
  const barWidth = Math.max(1, slot * 0.72)
  const cheapHours = new Set(cheapest.map((p) => p.hour))

  return points.map((point, index) => ({
    hour: point.hour,
    x: index * slot + (slot - barWidth) / 2,
    width: barWidth,
    // Aksen begynner på null. Negative priser finnes og tegnes som null høyde,
    // med tallet lest opp i teksten.
    height: Math.max(0, (point.oreExVat / max) * height),
    oreExVat: point.oreExVat,
    cheap: cheapHours.has(point.hour),
    now: point.hour === currentHour,
  }))
}

/* ── Formatering ───────────────────────────────────────────────────────────  */

/**
 * Øre med én desimal.
 *
 * Én, ikke to. Spotprisen svinger med flere øre gjennom døgnet, og en andre
 * desimal er presisjon som later som den betyr noe.
 */
export const formatOre = (ore: number, locale: string): string =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ore)

export const formatHour = (hour: number): string => `${String(hour).padStart(2, '0')}`
