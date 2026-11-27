/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  LESETIMER — ren logikk
 *
 *  Om lengder: 25/5 fra pomodoro-metoden er en konvensjon noen fant på, ikke
 *  et forskningsresultat. Det finnes ingen studie som sier at nettopp
 *  25 minutter er riktig. For tung lesing — pensum, matematikk, kode — passer
 *  45 minutter mange bedre, fordi det tar noen minutter bare å komme inn i
 *  stoffet, og en bolk på 25 minutter bruker en femtedel av seg selv på det.
 *
 *  Derfor er 45/10 standarden her, alt er konfigurerbart, og grensesnittet
 *  sier hvorfor framfor å presentere tallet som en fasit.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface TimerSettings {
  /** Minutter med lesing. */
  focusMinutes: number
  /** Minutter kort pause. */
  breakMinutes: number
  /** Minutter lang pause. */
  longBreakMinutes: number
  /** Antall lesebolker før den lange pausen. */
  blocksBeforeLongBreak: number
}

/** Utgangspunkt, ikke fasit. Se filkommentaren. */
export const DEFAULT_TIMER: TimerSettings = {
  focusMinutes: 45,
  breakMinutes: 10,
  longBreakMinutes: 25,
  blocksBeforeLongBreak: 3,
}

export const isTimerSettings = (value: unknown): value is TimerSettings => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  const minutes = ['focusMinutes', 'breakMinutes', 'longBreakMinutes'] as const
  const minutesOk = minutes.every(
    (key) => typeof s[key] === 'number' && Number.isFinite(s[key]) && (s[key] as number) > 0 && (s[key] as number) <= 240,
  )
  const blocks = s.blocksBeforeLongBreak
  return minutesOk && Number.isInteger(blocks) && (blocks as number) >= 0 && (blocks as number) <= 12
}

export type Phase = 'focus' | 'break' | 'longBreak'

/**
 * Hva kommer etter denne fasen, gitt hvor mange bolker som er fullført.
 *
 * `blocksBeforeLongBreak` på 0 slår av den lange pausen helt, framfor å dele
 * på null. Noen vil ikke ha den.
 */
export const nextPhase = (
  current: Phase,
  completedBlocks: number,
  settings: TimerSettings,
): Phase => {
  if (current !== 'focus') return 'focus'
  const isLong =
    settings.blocksBeforeLongBreak > 0 && completedBlocks % settings.blocksBeforeLongBreak === 0
  return isLong ? 'longBreak' : 'break'
}

export const phaseMinutes = (phase: Phase, settings: TimerSettings): number => {
  if (phase === 'focus') return settings.focusMinutes
  if (phase === 'break') return settings.breakMinutes
  return settings.longBreakMinutes
}

/**
 * mm:ss, med timer foran når det trengs.
 *
 * Runder opp: 0,3 sekunder igjen vises som «00:01» og ikke «00:00». En timer
 * som står på null mens den fortsatt går, ser ødelagt ut.
 */
export const formatClock = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.ceil(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60

  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')

  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Lesetid i timer og minutter, til dagsoppsummeringen. */
export const formatFocusTotal = (minutes: number, locale: 'nb' | 'en'): string => {
  const hours = Math.floor(minutes / 60)
  const mins = Math.round(minutes % 60)
  const h = locale === 'nb' ? 't' : 'h'
  if (hours === 0) return `${mins} min`
  if (mins === 0) return `${hours} ${h}`
  return `${hours} ${h} ${mins} min`
}

/* ── Lagret økt ────────────────────────────────────────────────────────────
   Timeren overlever at siden lastes på nytt. Det som lagres er sluttidspunktet
   og ikke gjenstående tid — samme prinsipp som resten av timeren bygger på:
   klokka leses, den telles ikke.                                             */

export interface StoredSession {
  phase: Phase
  /** Sluttidspunkt i millisekunder, eller null når timeren står stille. */
  endsAt: number | null
  /** Gjenstående sekunder når den står på pause. */
  pausedRemaining: number | null
  completedBlocks: number
  focusedMinutes: number
  /** Emnet man leser til, når økta ble startet fra dagens leseplan. */
  subject: string | null
  /** Dagen tellerne gjelder for. Nye dag, nye tellere. */
  day: string
}

export const isStoredSession = (value: unknown): value is StoredSession => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  const phases: Phase[] = ['focus', 'break', 'longBreak']
  return (
    phases.includes(s.phase as Phase) &&
    (s.endsAt === null || typeof s.endsAt === 'number') &&
    (s.pausedRemaining === null || typeof s.pausedRemaining === 'number') &&
    Number.isFinite(s.completedBlocks) &&
    Number.isFinite(s.focusedMinutes) &&
    (s.subject === null || typeof s.subject === 'string') &&
    typeof s.day === 'string'
  )
}

/**
 * Hvor mange faser som gikk ut mens fanen var lukket.
 *
 * Kommer man tilbake to timer etter at en 45-minutters bolk ble startet, er
 * både bolken og pausen forbi. Å late som bolken nettopp ble ferdig ville gitt
 * feil telling; å nullstille alt ville kastet bort en bolk man faktisk leste.
 *
 * Løsningen er å telle bolken som fullført og la resten være — timeren stopper
 * og sier fra, framfor å spole gjennom fem faser man ikke var til stede for.
 */
export const recoverSession = (
  session: StoredSession,
  now: number,
): { expired: boolean; completedFocus: boolean } => {
  if (session.endsAt === null) return { expired: false, completedFocus: false }
  if (now < session.endsAt) return { expired: false, completedFocus: false }
  return { expired: true, completedFocus: session.phase === 'focus' }
}
