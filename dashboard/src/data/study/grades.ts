/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  KARAKTERSNITT — vektet etter studiepoeng
 *
 *  Norske universiteter bruker A til F, der A er best. Snittet skal vektes
 *  etter studiepoeng: et emne på 15 sp teller dobbelt så mye som ett på 7,5.
 *  Å ta et rent gjennomsnitt av bokstavene er den vanligste feilen, og den
 *  slår ut i din disfavør så snart de tunge emnene gikk bra.
 *
 *  Emner med bestått/ikke bestått holdes utenfor snittet, men studiepoengene
 *  teller. Det er slik lærestedene selv regner.
 *
 *  Importen tolker det man limer inn fra Studentweb eller et regneark.
 *  Alternativet — å hente fra et API — finnes ikke: ingen norske læresteder
 *  har et dokumentert offentlig emne-API for enkeltstudenter, og en
 *  udokumentert intern URL kan forsvinne når som helst. Utklippstavla virker
 *  alltid.
 *
 *  Portert fra olteng.no.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type Grade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'pass' | 'fail'

/** Tallverdien som brukes i snittet. Bestått og ikke bestått har ingen. */
export const GRADE_POINTS: Record<string, number> = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 }

export const LETTER_GRADES = ['A', 'B', 'C', 'D', 'E', 'F'] as const
export type LetterGrade = (typeof LETTER_GRADES)[number]

export const isLetterGrade = (grade: Grade): grade is LetterGrade => grade in GRADE_POINTS

export interface Course {
  id: string
  code: string
  name: string
  credits: number
  grade: Grade
  /** Valgfritt, for eksempel «H24». */
  term?: string
}

export const isCourse = (value: unknown): value is Course => {
  if (typeof value !== 'object' || value === null) return false
  const c = value as Record<string, unknown>
  const grades: Grade[] = [...LETTER_GRADES, 'pass', 'fail']
  return (
    typeof c.id === 'string' &&
    c.id !== '' &&
    typeof c.code === 'string' &&
    typeof c.name === 'string' &&
    typeof c.credits === 'number' &&
    Number.isFinite(c.credits) &&
    c.credits > 0 &&
    grades.includes(c.grade as Grade)
  )
}

/**
 * Teller emnet i snittet?
 *
 * Bestått/ikke bestått gjør ikke det. Stryk holdes også utenfor som standard,
 * fordi et strykemne man har tatt om igjen ellers ville trukket ned to ganger
 * — men det er et valg brukeren kan snu, siden noen søknadsprosesser regner
 * med alle forsøk.
 */
export const countsTowardsAverage = (course: Course, includeFailed: boolean): boolean => {
  if (!isLetterGrade(course.grade)) return false
  if (course.grade === 'F' && !includeFailed) return false
  return true
}

/* ── Snittet ───────────────────────────────────────────────────────────────  */

export interface Summary {
  /** Vektet snitt på skalaen 0–5, eller null når ingenting teller. */
  average: number | null
  /** Nærmeste bokstav til snittet. */
  letter: string | null
  /** Studiepoeng som teller i snittet. */
  weightedCredits: number
  /** Studiepoeng bestått totalt, inkludert bestått/ikke bestått. */
  passedCredits: number
  /** Antall emner som teller. */
  counted: number
}

export const summarise = (courses: Course[], includeFailed = false): Summary => {
  let weighted = 0
  let credits = 0
  let passed = 0
  let counted = 0

  for (const course of courses) {
    if (course.credits <= 0) continue

    // Alt som ikke er strøket gir studiepoeng.
    if (course.grade !== 'F' && course.grade !== 'fail') passed += course.credits

    if (!countsTowardsAverage(course, includeFailed)) continue

    weighted += GRADE_POINTS[course.grade]! * course.credits
    credits += course.credits
    counted += 1
  }

  const average = credits > 0 ? weighted / credits : null

  return {
    average,
    letter: average === null ? null : letterFor(average),
    weightedCredits: credits,
    passedCredits: passed,
    counted,
  }
}

/**
 * Nærmeste bokstav til et snitt.
 *
 * Avrunder til nærmeste hele trinn: 4,49 blir B, 4,50 blir A.
 *
 * Dette er en forenkling, og den står som en forenkling i grensesnittet også.
 * Lærestedene har ingen offisiell omregning fra snitt til bokstav, og en
 * søknadsportal kan regne annerledes. Tallet er det som betyr noe; bokstaven
 * er en pekepinn.
 */
export const letterFor = (average: number): LetterGrade => {
  const rounded = Math.round(average)
  const entry = LETTER_GRADES.find((grade) => GRADE_POINTS[grade] === rounded)
  return entry ?? 'F'
}

/** Hvor mange studiepoeng som ligger bak hver bokstav. */
export const distribution = (courses: Course[]): { grade: LetterGrade; credits: number }[] =>
  LETTER_GRADES.map((grade) => ({
    grade,
    credits: courses
      .filter((course) => course.grade === grade)
      .reduce((total, course) => total + course.credits, 0),
  }))

/* ── Hva må jeg ha på resten? ──────────────────────────────────────────────  */

export interface TargetResult {
  /** Snittet som kreves på de gjenstående studiepoengene. */
  requiredAverage: number
  requiredLetter: LetterGrade
  /** Er det i det hele tatt mulig? A på alt er taket. */
  achievable: boolean
  /** Er målet allerede nådd uansett hva som kommer? */
  alreadyReached: boolean
}

/**
 * Snittet du må ha på de neste `remainingCredits` studiepoengene for å ende på
 * `target` totalt.
 *
 * Løser (oppnådd + x × gjenstående) / (bak deg + gjenstående) = mål for x.
 *
 * Svaret kan bli over 5 eller under 0, og da sier funksjonen det framfor å
 * klemme tallet inn i skalaen. «Du trenger 5,4 i snitt» er informasjon — det
 * betyr at målet ikke er mulig lenger, og det er verdt å vite.
 */
export const requiredForTarget = (
  summary: Summary,
  remainingCredits: number,
  target: number,
): TargetResult | null => {
  if (remainingCredits <= 0) return null

  const earned = (summary.average ?? 0) * summary.weightedCredits
  const totalCredits = summary.weightedCredits + remainingCredits
  const required = (target * totalCredits - earned) / remainingCredits

  return {
    requiredAverage: required,
    requiredLetter: letterFor(Math.min(5, Math.max(0, required))),
    achievable: required <= 5,
    alreadyReached: required <= 0,
  }
}

/* ── Lim inn emner ─────────────────────────────────────────────────────────
   Folk limer inn fra Studentweb, fra et regneark, eller skriver det for hånd.
   Parseren tar derfor imot tabulator, semikolon og mellomrom, og plukker ut
   felt etter *form* framfor etter posisjon: en emnekode ser ut som bokstaver
   etterfulgt av tall, studiepoeng er et lite desimaltall, og karakteren er én
   bokstav eller ordet «bestått».

   Grunnen til at det ikke er kolonnerekkefølge: Studentweb, Excel og et
   håndskrevet notat har tre forskjellige rekkefølger, og ingen av dem er den
   man antok.                                                                 */

const CODE_PATTERN = /^[A-ZÆØÅ]{2,10}[- ]?\d{3,5}$/i
const CREDIT_PATTERN = /^\d{1,3}([.,]\d)?$/

const PASS_WORDS = ['bestått', 'bestatt', 'pass', 'passed', 'godkjent']
const FAIL_WORDS = ['ikke bestått', 'ikke bestatt', 'fail', 'failed', 'ikke godkjent', 'stryk']

const normaliseGrade = (token: string): Grade | null => {
  const value = token.trim().toLowerCase()
  if (FAIL_WORDS.includes(value)) return 'fail'
  if (PASS_WORDS.includes(value)) return 'pass'

  const upper = token.trim().toUpperCase()
  return (LETTER_GRADES as readonly string[]).includes(upper) ? (upper as Grade) : null
}

const parseCredits = (token: string): number | null => {
  const value = Number(token.trim().replace(',', '.'))
  // Over 60 studiepoeng på ett emne finnes praktisk talt ikke, og grensen
  // fanger opp årstall som ellers ville blitt lest som studiepoeng.
  return Number.isFinite(value) && value > 0 && value <= 60 ? value : null
}

export interface ParseResult {
  courses: Course[]
  /** Linjer som ikke lot seg tolke, slik at brukeren ser hva som ble hoppet over. */
  skipped: string[]
}

let sequence = 0
const nextId = () => `course-${Date.now().toString(36)}-${sequence++}`

export const parseCourses = (input: string): ParseResult => {
  const courses: Course[] = []
  const skipped: string[] = []

  for (const rawLine of input.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '') continue

    // Del først på tabulator eller semikolon, som er det regneark gir. Finnes
    // ingen av delene, faller vi tilbake til mellomrom.
    const columns = /[\t;]/.test(line)
      ? line.split(/[\t;]/).map((part) => part.trim())
      : line.split(/\s+/).map((part) => part.trim())

    const tokens = columns.filter(Boolean)
    if (tokens.length < 2) {
      skipped.push(line)
      continue
    }

    const codeIndex = tokens.findIndex((token) => CODE_PATTERN.test(token))
    const gradeIndex = tokens.findIndex((token, i) => i !== codeIndex && normaliseGrade(token))
    const creditIndex = tokens.findIndex(
      (token, i) => i !== codeIndex && i !== gradeIndex && CREDIT_PATTERN.test(token),
    )

    const grade = gradeIndex >= 0 ? normaliseGrade(tokens[gradeIndex]!) : null
    const credits = creditIndex >= 0 ? parseCredits(tokens[creditIndex]!) : null

    if (!grade || credits === null) {
      skipped.push(line)
      continue
    }

    const name = tokens
      .filter((_, i) => i !== codeIndex && i !== gradeIndex && i !== creditIndex)
      .join(' ')
      .trim()

    courses.push({
      id: nextId(),
      code: codeIndex >= 0 ? tokens[codeIndex]!.toUpperCase() : '',
      name,
      credits,
      grade,
    })
  }

  return { courses, skipped }
}

export const emptyCourse = (): Course => ({
  id: nextId(),
  code: '',
  name: '',
  credits: 7.5,
  grade: 'C',
})

/* ── Formatering ───────────────────────────────────────────────────────────
   Språkavhengig, ikke låst til norsk: engelsk grensesnitt skal ha punktum som
   desimaltegn. Originalen på olteng.no hardkodet nb-NO, som var greit der
   siden hele siden er norsk.                                                 */

export const formatAverage = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)

export const formatCredits = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)
