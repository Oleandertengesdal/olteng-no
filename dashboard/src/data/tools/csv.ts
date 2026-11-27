/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  JSON OG CSV, BEGGE VEIER
 *
 *  CSV ser ut som et enkelt format og er det ikke. RFC 4180 sier at et felt
 *  må siteres hvis det inneholder skilletegn, anførselstegn eller linjeskift,
 *  og at et anførselstegn inne i et sitert felt dobles. Nesten alle
 *  hjemmelagde CSV-parsere hopper over det siste, og da går en adresse med
 *  komma i stykker.
 *
 *  Parseren under er en tegn-for-tegn-tilstandsmaskin, ikke en split på komma.
 *  Det er den eneste måten som virker.
 *
 *  Alt skjer lokalt. Det er hele poenget med verktøyet — man skal kunne lime
 *  inn en fil med ekte data uten å sende den til noen.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type Delimiter = ',' | ';' | '\t'

/**
 * Gjetter skilletegnet.
 *
 * Norske regneark bruker semikolon fordi komma er desimaltegn. Amerikanske
 * bruker komma. Å gjette feil gir én kolonne med alt i, som er lett å se, men
 * irriterende — så vi teller hvilket tegn som gir flest jevne rader.
 */
export const guessDelimiter = (text: string): Delimiter => {
  const firstLines = text.split(/\r?\n/).slice(0, 5).filter(Boolean)
  if (firstLines.length === 0) return ','

  let best: Delimiter = ','
  let bestScore = -1

  for (const candidate of [',', ';', '\t'] as Delimiter[]) {
    const counts = firstLines.map((line) => parseRow(line, candidate).length)
    const first = counts[0] ?? 0
    if (first < 2) continue
    // Jevne rader er tegnet på riktig skilletegn.
    const even = counts.every((count) => count === first)
    const score = even ? first * 10 : first
    if (score > bestScore) {
      bestScore = score
      best = candidate
    }
  }

  return best
}

/** Én rad, tegn for tegn. Håndterer siterte felter og doblede anførselstegn. */
const parseRow = (line: string, delimiter: Delimiter): string[] => {
  const fields: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]!

    if (inQuotes) {
      if (char === '"') {
        // To anførselstegn på rad betyr ett ekte anførselstegn.
        if (line[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === delimiter) {
      fields.push(field)
      field = ''
    } else {
      field += char
    }
  }

  fields.push(field)
  return fields
}

/**
 * Deler teksten i rader.
 *
 * Kan ikke gjøres med split på linjeskift: et sitert felt kan inneholde
 * linjeskift, og da hører de to «linjene» til samme rad.
 */
export const splitRows = (text: string, delimiter: Delimiter): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  const endField = () => {
    row.push(field)
    field = ''
  }

  const endRow = () => {
    endField()
    // Hopp over helt tomme rader, som er det man får av et linjeskift til slutt.
    if (row.length > 1 || row[0] !== '') rows.push(row)
    row = []
  }

  const normalised = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < normalised.length; i += 1) {
    const char = normalised[i]!

    if (inQuotes) {
      if (char === '"') {
        if (normalised[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === delimiter) {
      endField()
    } else if (char === '\n') {
      endRow()
    } else {
      field += char
    }
  }

  if (field !== '' || row.length > 0) endRow()

  return rows
}

/* ── CSV til JSON ──────────────────────────────────────────────────────────  */

export interface CsvToJsonResult {
  rows: Record<string, string>[]
  headers: string[]
  /** Rader som hadde flere eller færre felter enn overskriften. */
  ragged: number
}

export const csvToJson = (text: string, delimiter: Delimiter): CsvToJsonResult => {
  const rows = splitRows(text, delimiter)
  if (rows.length === 0) return { rows: [], headers: [], ragged: 0 }

  const headers = (rows[0] ?? []).map((header, index) =>
    header.trim() === '' ? `kolonne${index + 1}` : header.trim(),
  )

  let ragged = 0
  const out: Record<string, string>[] = []

  for (const row of rows.slice(1)) {
    if (row.length !== headers.length) ragged += 1
    const record: Record<string, string> = {}
    headers.forEach((header, index) => {
      record[header] = row[index] ?? ''
    })
    out.push(record)
  }

  return { rows: out, headers, ragged }
}

/* ── JSON til CSV ──────────────────────────────────────────────────────────  */

const needsQuoting = (value: string, delimiter: Delimiter): boolean =>
  value.includes(delimiter) ||
  value.includes('"') ||
  value.includes('\n') ||
  value.startsWith(' ') ||
  value.endsWith(' ')

export const escapeField = (value: string, delimiter: Delimiter): string =>
  needsQuoting(value, delimiter) ? `"${value.replace(/"/g, '""')}"` : value

/**
 * Flater ut en verdi til én celle.
 *
 * Nøstede objekter og lister blir JSON-tekst framfor «[object Object]».
 * Det er ikke pent, men det er sant, og det lar seg lime tilbake.
 */
const cell = (value: unknown): string => {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export interface JsonToCsvResult {
  csv: string
  headers: string[]
  rows: number
}

export const jsonToCsv = (input: unknown, delimiter: Delimiter): JsonToCsvResult | null => {
  // Et enkelt objekt er en liste med én rad. Det er nesten alltid det folk mener.
  const list = Array.isArray(input) ? input : [input]
  if (list.length === 0) return { csv: '', headers: [], rows: 0 }

  const records = list.filter(
    (item): item is Record<string, unknown> =>
      typeof item === 'object' && item !== null && !Array.isArray(item),
  )
  if (records.length === 0) return null

  // Kolonnene er unionen av alle nøkler, i den rekkefølgen de dukker opp.
  const headers: string[] = []
  for (const record of records) {
    for (const key of Object.keys(record)) {
      if (!headers.includes(key)) headers.push(key)
    }
  }

  const lines = [
    headers.map((header) => escapeField(header, delimiter)).join(delimiter),
    ...records.map((record) =>
      headers.map((header) => escapeField(cell(record[header]), delimiter)).join(delimiter),
    ),
  ]

  return { csv: lines.join('\n'), headers, rows: records.length }
}
