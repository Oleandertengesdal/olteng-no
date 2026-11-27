/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  EKSAMENSLESING — fordeling av lesebolker
 *
 *  Fordelingen svarer på ett spørsmål: hva skal jeg lese i dag?
 *
 *  Den naive løsningen er å dele dagene likt mellom emnene, men det er feil av
 *  to grunner. Et emne på 15 studiepoeng krever mer enn ett på 7,5, og et emne
 *  med eksamen om tre dager haster mer enn ett med eksamen om tre uker — selv
 *  om det siste er større. Derfor vektes hvert emne hver enkelt dag etter
 *
 *      studiepoeng / dager igjen til eksamen
 *
 *  Det gir en plan som flytter tyngdepunktet av seg selv etter hvert som en
 *  eksamen nærmer seg, uten at man må planlegge om. Vekten regnes på nytt for
 *  hver dag i planen, ikke én gang for hele perioden — det er derfor den
 *  virker.
 *
 *  Denne filen er portert fra olteng.no og bygget videre på der. Alt er rene
 *  funksjoner uten DOM.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface Exam {
  id: string
  /** Emnekode eller navn. */
  subject: string
  /** ISO-dato, YYYY-MM-DD. */
  date: string
  /** Studiepoeng — brukes som vekt. */
  credits: number
}

export interface PlanBlock {
  examId: string
  subject: string
  blocks: number
}

export interface PlanDay {
  /** YYYY-MM-DD */
  date: string
  /** Antall dager fram i tid. 0 er i dag. */
  offset: number
  /** Eksamener som holdes denne dagen. */
  examsToday: Exam[]
  allocation: PlanBlock[]
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export const isExam = (value: unknown): value is Exam => {
  if (typeof value !== 'object' || value === null) return false
  const e = value as Record<string, unknown>
  return (
    typeof e.id === 'string' &&
    e.id !== '' &&
    typeof e.subject === 'string' &&
    typeof e.date === 'string' &&
    DATE_PATTERN.test(e.date) &&
    typeof e.credits === 'number' &&
    Number.isFinite(e.credits) &&
    e.credits > 0
  )
}

export const newExamId = (): string =>
  `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

/* ── Datoer ────────────────────────────────────────────────────────────────
   Alt går via lokale datofelter og klokka tolv. Klokkeslettet er ikke
   vilkårlig: midt på dagen er man like langt fra begge sommertidsovergangene,
   og en dato som «2026-03-29» kan ikke bli til dagen før eller etter når den
   parses.                                                                    */

export const toIsoDate = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const addDays = (iso: string, days: number): string => {
  const date = new Date(`${iso}T12:00:00`)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

/** Hele dager fra `from` til `to`. Negativt tall betyr at datoen er passert. */
export const daysBetween = (from: string, to: string): number => {
  const a = new Date(`${from}T12:00:00`).getTime()
  const b = new Date(`${to}T12:00:00`).getTime()
  return Math.round((b - a) / 86_400_000)
}

/* ── Fordeling ─────────────────────────────────────────────────────────────  */

/**
 * Fordeler dagens bolker mellom emnene.
 *
 * Hele tall er poenget: «1,4 bolker på matte» er ikke noe man kan gjøre.
 * Derfor deles hele bolker ut først, og restene går til de emnene som tapte
 * mest på avrundingen — største-rest-metoden, den samme som brukes når
 * mandater skal fordeles etter stemmetall.
 *
 * Metoden er valgt framfor å runde hver andel for seg fordi den garanterer at
 * summen blir riktig. Runder man hvert emne uavhengig, kan man ende opp med
 * fem bolker fordelt på en dag der det bare er fire.
 */
export const allocateBlocks = (
  exams: { id: string; subject: string; weight: number }[],
  totalBlocks: number,
): PlanBlock[] => {
  if (exams.length === 0 || totalBlocks <= 0) return []

  const totalWeight = exams.reduce((sum, exam) => sum + exam.weight, 0)
  if (totalWeight <= 0) return []

  const allocation = exams.map((exam) => {
    const ideal = (exam.weight / totalWeight) * totalBlocks
    return {
      examId: exam.id,
      subject: exam.subject,
      blocks: Math.floor(ideal),
      remainder: ideal - Math.floor(ideal),
    }
  })

  let assigned = allocation.reduce((sum, item) => sum + item.blocks, 0)

  // Summen av restene er alltid mindre enn antall emner, så denne løkka kan
  // ikke dele ut to ekstra til samme emne.
  const byRemainder = [...allocation].sort((a, b) => b.remainder - a.remainder)
  let index = 0
  while (assigned < totalBlocks && index < byRemainder.length) {
    byRemainder[index]!.blocks += 1
    assigned += 1
    index += 1
  }

  return allocation
    .filter((item) => item.blocks > 0)
    .map(({ examId, subject, blocks }) => ({ examId, subject, blocks }))
}

/**
 * Bygger planen fra i dag til siste eksamen.
 *
 * Et emne slutter å få bolker på selve eksamensdagen og etterpå — da er løpet
 * kjørt, og timene bør gå til det som gjenstår.
 *
 * `maxDays` finnes fordi en eksamen i mai lagt inn i august ville gitt en plan
 * på nesten tre hundre dager. Den ville vært teknisk riktig og praktisk
 * ubrukelig; ingen planlegger lesing ni måneder fram.
 */
export const buildPlan = (
  exams: Exam[],
  blocksPerDay: number,
  today = toIsoDate(new Date()),
  maxDays = 120,
): PlanDay[] => {
  const upcoming = exams.filter((exam) => exam.date && daysBetween(today, exam.date) >= 0)
  if (upcoming.length === 0) return []

  const lastDay = Math.min(
    maxDays,
    upcoming.reduce((latest, exam) => Math.max(latest, daysBetween(today, exam.date)), 0),
  )

  const days: PlanDay[] = []

  for (let offset = 0; offset <= lastDay; offset += 1) {
    const date = addDays(today, offset)
    const examsToday = upcoming.filter((exam) => exam.date === date)

    // Bare emner det fortsatt er tid til å lese til.
    const active = upcoming
      .map((exam) => ({ exam, daysLeft: daysBetween(date, exam.date) }))
      .filter(({ daysLeft }) => daysLeft > 0)
      .map(({ exam, daysLeft }) => ({
        id: exam.id,
        subject: exam.subject,
        // Jo nærmere eksamen, jo tyngre veier emnet.
        weight: exam.credits / daysLeft,
      }))

    days.push({ date, offset, examsToday, allocation: allocateBlocks(active, blocksPerDay) })
  }

  return days
}

/** Dagen i planen som gjelder en bestemt dato. Brukes av dagens leseplan. */
export const planForDate = (plan: PlanDay[], iso: string): PlanDay | null =>
  plan.find((day) => day.date === iso) ?? null

/** Samlet antall bolker per emne i hele planen. */
export const totalBlocksPerExam = (plan: PlanDay[]): Record<string, number> => {
  const totals: Record<string, number> = {}
  for (const day of plan) {
    for (const item of day.allocation) {
      totals[item.examId] = (totals[item.examId] ?? 0) + item.blocks
    }
  }
  return totals
}

/** Eksamener sortert etter dato, nærmeste først. Passerte sist. */
export const sortExams = (exams: Exam[], today: string): Exam[] =>
  exams.slice().sort((a, b) => {
    const aPast = daysBetween(today, a.date) < 0
    const bPast = daysBetween(today, b.date) < 0
    if (aPast !== bPast) return aPast ? 1 : -1
    return a.date.localeCompare(b.date)
  })
