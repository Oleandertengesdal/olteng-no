/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  REGEX-TESTER
 *
 *  To ting verktøyet må gjøre som de fleste ikke gjør:
 *
 *  1. Forklare gruppene. Et uttrykk med fire parenteser gir fire tall man må
 *     telle seg fram til, og navngitte grupper blandes inn i nummereringen.
 *     `groupsOf` leser uttrykket og sier hvilket nummer hver gruppe har.
 *
 *  2. Ikke henge. Katastrofal tilbakesporing er ekte: `(a+)+b` mot en streng
 *     med tjue a-er tar lengre tid enn universets alder. JavaScript kan ikke
 *     avbryte en regex som kjører, så det eneste forsvaret er å begrense hvor
 *     mye tekst som prøves, og å si fra om at det er derfor.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface Group {
  /** Nummeret man bruker i $1, \1 og match[1]. */
  index: number
  /** Navnet, for navngitte grupper. */
  name: string | null
}

/**
 * Finner gruppene i uttrykket.
 *
 * Teller bare fangende parenteser: `(?:...)`, `(?=...)`, `(?!...)` og
 * tilbakeblikk teller ikke, og det er nettopp der folk mister tellingen.
 * Escapede parenteser og parenteser inne i tegnklasser hoppes over.
 */
export const groupsOf = (pattern: string): Group[] => {
  const groups: Group[] = []
  let index = 0
  let inClass = false

  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern[i]

    if (char === '\\') {
      i += 1
      continue
    }

    if (inClass) {
      if (char === ']') inClass = false
      continue
    }

    if (char === '[') {
      inClass = true
      continue
    }

    if (char !== '(') continue

    const next = pattern.slice(i + 1)

    // (?<navn> er fangende. (?<= og (?<! er tilbakeblikk og er det ikke.
    const named = /^\?<([A-Za-z_$][\w$]*)>/.exec(next)
    if (named) {
      index += 1
      groups.push({ index, name: named[1]! })
      continue
    }

    if (next.startsWith('?')) continue

    index += 1
    groups.push({ index, name: null })
  }

  return groups
}

/* ── Kjøring ───────────────────────────────────────────────────────────────  */

export interface Match {
  start: number
  end: number
  text: string
  /** Fangstgruppene, i rekkefølge. Undefined der gruppen ikke traff. */
  captures: (string | undefined)[]
  named: Record<string, string | undefined>
}

export type RunResult =
  | { ok: true; matches: Match[]; truncated: boolean }
  | { ok: false; error: string }

/**
 * Største tekstmengde som prøves.
 *
 * Ikke en ytelsesgrense — en sikkerhetsgrense. Uten den kan et uttrykk med
 * katastrofal tilbakesporing låse fanen helt, og brukeren har ingen måte å
 * komme seg ut på annet enn å lukke den.
 */
export const MAX_INPUT = 20_000

export const runRegex = (pattern: string, flags: string, input: string): RunResult => {
  if (pattern === '') return { ok: true, matches: [], truncated: false }

  let regex: RegExp
  try {
    // g trengs for å finne alle treff. Vi legger den til hvis den mangler.
    regex = new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`)
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : String(cause) }
  }

  const truncated = input.length > MAX_INPUT
  const text = truncated ? input.slice(0, MAX_INPUT) : input

  const matches: Match[] = []

  // Taket på antall treff finnes fordi `//g` mot en lang tekst gir ett treff
  // per tegn, og ingen har bruk for tjue tusen rader.
  for (const match of text.matchAll(regex)) {
    if (matches.length >= 500) break

    const start = match.index ?? 0
    matches.push({
      start,
      end: start + match[0].length,
      text: match[0],
      captures: match.slice(1),
      named: { ...match.groups },
    })

    // Et uttrykk som treffer tom streng flytter seg ikke av seg selv.
    if (match[0] === '') regex.lastIndex += 1
  }

  return { ok: true, matches, truncated }
}

/* ── Markering ─────────────────────────────────────────────────────────────  */

export interface Segment {
  text: string
  /** Nummeret på treffet, eller null for tekst mellom treffene. */
  match: number | null
}

/** Deler teksten i biter som er treff og biter som ikke er det. */
export const segments = (input: string, matches: Match[]): Segment[] => {
  if (matches.length === 0) return input === '' ? [] : [{ text: input, match: null }]

  const out: Segment[] = []
  let cursor = 0

  matches.forEach((match, index) => {
    if (match.start > cursor) out.push({ text: input.slice(cursor, match.start), match: null })
    // Tomme treff får ingen egen bit — de ville vært usynlige uansett.
    if (match.end > match.start) out.push({ text: input.slice(match.start, match.end), match: index })
    cursor = Math.max(cursor, match.end)
  })

  if (cursor < input.length) out.push({ text: input.slice(cursor), match: null })

  return out
}

export const FLAGS = [
  { flag: 'g', nb: 'alle treff', en: 'all matches' },
  { flag: 'i', nb: 'ignorer store og små', en: 'ignore case' },
  { flag: 'm', nb: '^ og $ per linje', en: '^ and $ per line' },
  { flag: 's', nb: '. treffer linjeskift', en: '. matches newline' },
  { flag: 'u', nb: 'unicode', en: 'unicode' },
] as const
