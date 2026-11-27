/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  CRON — les uttrykket, og si når det faktisk kjører
 *
 *  Fem felter: minutt, time, dag i måneden, måned, ukedag.
 *
 *  Den ene regelen alle bommer på: når BÅDE dag i måneden og ukedag er
 *  begrenset, er de et ELLER — ikke et OG. `0 0 1 * MON` kjører den første i
 *  måneden *og* hver mandag, ikke bare når den første er en mandag. Er én av
 *  dem `*`, gjelder bare den andre. Det står i crontab-spesifikasjonen og er
 *  årsaken til overraskende mange nattlige jobber som kjører for ofte.
 *
 *  Verktøyet viser de neste kjøringene nettopp fordi en forklaring i ord kan
 *  være riktig og likevel misforstås. Datoene kan ikke misforstås.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { Bilingual } from '../bilingual.ts'

export interface CronField {
  /** Verdiene feltet treffer, sortert. */
  values: number[]
  /** Sto det bokstavelig talt `*`? Avgjør ELLER-regelen for dag og ukedag. */
  wildcard: boolean
}

export interface CronExpression {
  minute: CronField
  hour: CronField
  dayOfMonth: CronField
  month: CronField
  dayOfWeek: CronField
}

export interface CronError {
  /** Hvilket felt som er feil, 0–4. Null når hele uttrykket har feil form. */
  field: number | null
  message: Bilingual
}

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

const FIELDS = [
  { name: 'minute', min: 0, max: 59, names: null as string[] | null },
  { name: 'hour', min: 0, max: 23, names: null },
  { name: 'dayOfMonth', min: 1, max: 31, names: null },
  { name: 'month', min: 1, max: 12, names: MONTH_NAMES },
  { name: 'dayOfWeek', min: 0, max: 6, names: DAY_NAMES },
] as const

/** Vanlige forkortelser. Sparer folk for å slå opp syntaksen. */
export const ALIASES: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

const numberFor = (token: string, names: readonly string[] | null, min: number): number | null => {
  const upper = token.toUpperCase()
  if (names) {
    const index = names.indexOf(upper)
    if (index >= 0) return index + (min === 1 ? 1 : 0)
  }
  if (!/^\d+$/.test(token)) return null
  return Number(token)
}

const parseField = (
  raw: string,
  index: number,
): { field: CronField } | { error: CronError } => {
  const spec = FIELDS[index]!
  const wildcard = raw === '*'
  const values = new Set<number>()

  for (const part of raw.split(',')) {
    if (part === '') return { error: { field: index, message: { nb: 'Tomt ledd', en: 'Empty part' } } }

    const [rangePart, stepPart] = part.split('/')
    const step = stepPart === undefined ? 1 : Number(stepPart)

    if (stepPart !== undefined && (!/^\d+$/.test(stepPart) || step < 1)) {
      return { error: { field: index, message: { nb: 'Ugyldig steg', en: 'Invalid step' } } }
    }

    let from: number
    let to: number

    if (rangePart === '*' || rangePart === '') {
      from = spec.min
      to = spec.max
    } else if (rangePart!.includes('-')) {
      const [a, b] = rangePart!.split('-')
      const start = numberFor(a ?? '', spec.names, spec.min)
      const end = numberFor(b ?? '', spec.names, spec.min)
      if (start === null || end === null) {
        return { error: { field: index, message: { nb: 'Ugyldig intervall', en: 'Invalid range' } } }
      }
      from = start
      to = end
    } else {
      const single = numberFor(rangePart!, spec.names, spec.min)
      if (single === null) {
        return { error: { field: index, message: { nb: 'Ugyldig verdi', en: 'Invalid value' } } }
      }
      from = single
      to = stepPart === undefined ? single : spec.max
    }

    // Søndag som 7 er utbredt, selv om spesifikasjonen sier 0–6.
    if (index === 4) {
      if (from === 7) from = 0
      if (to === 7) to = 0
    }

    if (from < spec.min || to > spec.max || from > to) {
      return {
        error: {
          field: index,
          message: {
            nb: `Utenfor ${spec.min}–${spec.max}`,
            en: `Outside ${spec.min}–${spec.max}`,
          },
        },
      }
    }

    for (let value = from; value <= to; value += step) values.add(value)
  }

  return { field: { values: [...values].sort((a, b) => a - b), wildcard } }
}

export type ParseResult = { ok: true; expression: CronExpression } | { ok: false; error: CronError }

export const parseCron = (input: string): ParseResult => {
  const normalised = (ALIASES[input.trim().toLowerCase()] ?? input).trim().split(/\s+/)

  if (normalised.length !== 5) {
    return {
      ok: false,
      error: {
        field: null,
        message: {
          nb: `Fem felter forventet, fikk ${normalised.filter(Boolean).length}`,
          en: `Expected five fields, got ${normalised.filter(Boolean).length}`,
        },
      },
    }
  }

  const parsed = normalised.map((raw, index) => parseField(raw, index))
  const failed = parsed.find((result) => 'error' in result)
  if (failed && 'error' in failed) return { ok: false, error: failed.error }

  const fields = parsed.map((result) => ('field' in result ? result.field : null))
  if (fields.some((field) => field === null)) {
    return { ok: false, error: { field: null, message: { nb: 'Ugyldig', en: 'Invalid' } } }
  }

  return {
    ok: true,
    expression: {
      minute: fields[0]!,
      hour: fields[1]!,
      dayOfMonth: fields[2]!,
      month: fields[3]!,
      dayOfWeek: fields[4]!,
    },
  }
}

/* ── Treff ─────────────────────────────────────────────────────────────────  */

/**
 * Treffer uttrykket dette tidspunktet?
 *
 * Her ligger ELLER-regelen: er begge dagfeltene begrenset, holder det at ett
 * av dem stemmer.
 */
export const matches = (expression: CronExpression, date: Date): boolean => {
  if (!expression.minute.values.includes(date.getMinutes())) return false
  if (!expression.hour.values.includes(date.getHours())) return false
  if (!expression.month.values.includes(date.getMonth() + 1)) return false

  const domMatch = expression.dayOfMonth.values.includes(date.getDate())
  const dowMatch = expression.dayOfWeek.values.includes(date.getDay())

  if (expression.dayOfMonth.wildcard && expression.dayOfWeek.wildcard) return true
  if (expression.dayOfMonth.wildcard) return dowMatch
  if (expression.dayOfWeek.wildcard) return domMatch
  return domMatch || dowMatch
}

/**
 * De neste kjøringene.
 *
 * Går minutt for minutt framover med et tak. Taket er ett år: et uttrykk som
 * ikke treffer noe på et år treffer som regel aldri — `0 0 30 2 *` er 30.
 * februar — og da er «ingen kjøringer funnet» det ærlige svaret framfor å lete
 * i det uendelige.
 */
export const nextRuns = (expression: CronExpression, from: Date, count = 5): Date[] => {
  const runs: Date[] = []

  const cursor = new Date(from)
  cursor.setSeconds(0, 0)
  cursor.setMinutes(cursor.getMinutes() + 1)

  const limit = 366 * 24 * 60

  for (let i = 0; i < limit && runs.length < count; i += 1) {
    if (matches(expression, cursor)) runs.push(new Date(cursor))
    cursor.setMinutes(cursor.getMinutes() + 1)
  }

  return runs
}

/* ── Forklaring ────────────────────────────────────────────────────────────  */

const list = (values: number[], locale: 'nb' | 'en', pad = false): string => {
  const shown = values.map((value) => (pad ? String(value).padStart(2, '0') : String(value)))
  if (shown.length === 1) return shown[0]!
  const last = shown[shown.length - 1]!
  return `${shown.slice(0, -1).join(', ')} ${locale === 'nb' ? 'og' : 'and'} ${last}`
}

const WEEKDAYS: Record<'nb' | 'en', string[]> = {
  nb: ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
}

const MONTHS: Record<'nb' | 'en', string[]> = {
  nb: ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}

/** Er verdiene et jevnt intervall som starter på minimum? Da er det et «hvert n». */
const stepOf = (field: CronField, min: number, max: number): number | null => {
  if (field.values.length < 2) return null
  const step = field.values[1]! - field.values[0]!
  if (field.values[0] !== min) return null
  for (let i = 1; i < field.values.length; i += 1) {
    if (field.values[i]! - field.values[i - 1]! !== step) return null
  }
  // Dekker den hele feltet?
  return field.values[field.values.length - 1]! + step > max ? step : null
}

/**
 * Uttrykket i ord.
 *
 * Setningen bygges bakfra: tidspunkt, så dag, så måned. Det er slik man sier
 * det på begge språk, og det er derfor forklaringen kan deles mellom dem uten
 * å bli klosset.
 */
export const describeCron = (expression: CronExpression, locale: 'nb' | 'en'): string => {
  const nb = locale === 'nb'
  const parts: string[] = []

  const minuteStep = stepOf(expression.minute, 0, 59)
  const hourStep = stepOf(expression.hour, 0, 23)

  // Tidspunkt
  if (expression.minute.wildcard && expression.hour.wildcard) {
    parts.push(nb ? 'hvert minutt' : 'every minute')
  } else if (minuteStep && expression.hour.wildcard) {
    parts.push(nb ? `hvert ${minuteStep}. minutt` : `every ${minuteStep} minutes`)
  } else if (expression.minute.wildcard) {
    parts.push(
      nb
        ? `hvert minutt i time ${list(expression.hour.values, locale)}`
        : `every minute during hour ${list(expression.hour.values, locale)}`,
    )
  } else if (expression.hour.wildcard) {
    parts.push(
      nb
        ? `${list(expression.minute.values, locale)} minutter over hver time`
        : `at ${list(expression.minute.values, locale)} minutes past every hour`,
    )
  } else if (hourStep) {
    const minute = String(expression.minute.values[0]).padStart(2, '0')
    parts.push(nb ? `hver ${hourStep}. time på :${minute}` : `every ${hourStep} hours at :${minute}`)
  } else {
    const times = expression.hour.values.flatMap((hour) =>
      expression.minute.values.map(
        (minute) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      ),
    )
    parts.push(nb ? `klokka ${times.join(', ')}` : `at ${times.join(', ')}`)
  }

  // Dag
  const dom = expression.dayOfMonth
  const dow = expression.dayOfWeek

  if (!dom.wildcard && !dow.wildcard) {
    // ELLER-regelen. Den skrives ut, fordi den er den store fellen.
    parts.push(
      nb
        ? `den ${list(dom.values, locale)}. i måneden eller på ${dow.values.map((d) => WEEKDAYS.nb[d] ?? '').join(', ')} — begge deler, ikke bare når de faller sammen`
        : `on day ${list(dom.values, locale)} of the month or on ${dow.values.map((d) => WEEKDAYS.en[d] ?? '').join(', ')} — both, not only when they coincide`,
    )
  } else if (!dom.wildcard) {
    parts.push(
      nb ? `den ${list(dom.values, locale)}. i måneden` : `on day ${list(dom.values, locale)} of the month`,
    )
  } else if (!dow.wildcard) {
    const days = dow.values.map((d) => WEEKDAYS[locale][d] ?? '').join(', ')
    parts.push(nb ? `på ${days}` : `on ${days}`)
  }

  // Måned
  if (!expression.month.wildcard) {
    const months = expression.month.values.map((m) => MONTHS[locale][m - 1] ?? '').join(', ')
    parts.push(nb ? `i ${months}` : `in ${months}`)
  }

  const sentence = parts.join(', ')
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}
