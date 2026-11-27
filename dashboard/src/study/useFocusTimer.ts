/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  LESETIMER
 *
 *  Den viktigste avgjørelsen her er at timeren ikke teller ned.
 *
 *  Den vanlige måten — en setInterval som trekker fra ett sekund av gangen —
 *  går i stykker på to måter. Intervaller er ikke presise, så feilen samler seg
 *  opp over en tre kvarters økt. Og nettlesere struper eller stopper tidtakere
 *  i faner som ligger i bakgrunnen, som er nøyaktig der en lesetimer befinner
 *  seg mens du faktisk leser. Du kommer tilbake etter 45 minutter og timeren
 *  står på tolv.
 *
 *  I stedet lagres tidspunktet fasen er ferdig, og gjenstående tid regnes ut
 *  fra Date.now() hver gang skjermen skal tegnes. Da spiller det ingen rolle
 *  hvor mange ganger klokka faktisk fikk kjøre.
 *
 *  Samme prinsipp gjør at økta overlever at siden lastes på nytt: det som
 *  lagres er sluttidspunktet, ikke en nedtelling. En utilsiktet oppdatering
 *  midt i en bolk koster ingenting.
 *
 *  Timeren er én per dashbord, ikke én per widget. To lesetimere samtidig er
 *  ikke en ting, og dagens leseplan må kunne starte den.
 *
 *  Portert fra olteng.no, med lagring og emojifri fanetittel lagt til.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { computed, ref, watch } from 'vue'
import { read, write } from '@/data/storage.ts'
import {
  DEFAULT_TIMER,
  formatClock,
  isStoredSession,
  isTimerSettings,
  nextPhase,
  phaseMinutes,
  recoverSession,
  type Phase,
  type StoredSession,
  type TimerSettings,
} from '@/data/study/timer.ts'
import { toIsoDate } from '@/data/study/plan.ts'

const SETTINGS_KEY = 'timer-settings'
const SESSION_KEY = 'timer-session'

/* ── Tilstand ──────────────────────────────────────────────────────────────  */

const settings = ref<TimerSettings>(read<TimerSettings>(SETTINGS_KEY, DEFAULT_TIMER, isTimerSettings))
watch(settings, (value) => write(SETTINGS_KEY, value), { deep: true })

const phase = ref<Phase>('focus')
const running = ref(false)
const completedBlocks = ref(0)
const focusedMinutes = ref(0)
const subject = ref<string | null>(null)
const soundOn = ref(true)

/** Tidspunktet den pågående fasen er ferdig, i millisekunder. */
const endsAt = ref<number | null>(null)
/** Gjenstående sekunder når timeren står på pause. */
const pausedRemaining = ref<number | null>(null)

const now = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | undefined

const totalSeconds = computed(() => phaseMinutes(phase.value, settings.value) * 60)

const remainingSeconds = computed(() => {
  if (pausedRemaining.value !== null) return pausedRemaining.value
  if (endsAt.value === null) return totalSeconds.value
  return Math.max(0, (endsAt.value - now.value) / 1000)
})

const display = computed(() => formatClock(remainingSeconds.value))

const progress = computed(() =>
  totalSeconds.value <= 0 ? 0 : 1 - remainingSeconds.value / totalSeconds.value,
)

/* ── Lagring ───────────────────────────────────────────────────────────────
   Tellerne gjelder én dag. Er den lagrede økta fra i går, begynner man på null
   — «tre bolker lest» skal bety i dag, ikke en gang i høst.                   */

const persist = () => {
  const session: StoredSession = {
    phase: phase.value,
    endsAt: endsAt.value,
    pausedRemaining: pausedRemaining.value,
    completedBlocks: completedBlocks.value,
    focusedMinutes: focusedMinutes.value,
    subject: subject.value,
    day: toIsoDate(new Date()),
  }
  write(SESSION_KEY, session)
}

const restore = () => {
  const session = read<StoredSession | null>(SESSION_KEY, null, (v): v is StoredSession | null =>
    v === null ? true : isStoredSession(v),
  )
  if (!session) return

  const isToday = session.day === toIsoDate(new Date())

  phase.value = session.phase
  subject.value = session.subject
  completedBlocks.value = isToday ? session.completedBlocks : 0
  focusedMinutes.value = isToday ? session.focusedMinutes : 0

  const { expired, completedFocus } = recoverSession(session, Date.now())

  if (expired) {
    // Fasen gikk ut mens fanen var lukket. Bolken telles som lest — den ble
    // det — men vi spoler ikke gjennom fasene som fulgte etter.
    if (completedFocus && isToday) {
      completedBlocks.value += 1
      focusedMinutes.value += settings.value.focusMinutes
    }
    phase.value = nextPhase(session.phase, completedBlocks.value, settings.value)
    endsAt.value = null
    pausedRemaining.value = null
    running.value = false
    return
  }

  endsAt.value = session.endsAt
  pausedRemaining.value = session.pausedRemaining
  running.value = session.endsAt !== null
}

/* ── Alarm ─────────────────────────────────────────────────────────────────
   Tonen lages med Web Audio i stedet for en lydfil. Ingen nedlasting, ingen
   avhengighet, og den kan ikke feile fordi en fil mangler. Nettlesere krever
   at lyd startes av et brukertrykk, så konteksten opprettes ved første start. */

let audio: AudioContext | null = null

const ensureAudio = () => {
  if (audio || typeof window === 'undefined') return
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (Ctor) audio = new Ctor()
}

const chime = (finished: Phase) => {
  if (!soundOn.value || !audio) return
  if (audio.state === 'suspended') void audio.resume()

  // To toner opp når pausen begynner, to toner ned når lesinga begynner — da
  // hører man forskjellen uten å se på skjermen.
  const notes = finished === 'focus' ? [660, 880] : [880, 660]

  for (const [index, frequency] of notes.entries()) {
    const start = audio.currentTime + index * 0.18
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()

    oscillator.type = 'sine'
    oscillator.frequency.value = frequency

    // Mykt inn og ut, ellers knepper det.
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.22, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34)

    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(start)
    oscillator.stop(start + 0.36)
  }
}

/* ── Varsel ────────────────────────────────────────────────────────────────  */

const notify = (title: string, body: string) => {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  try {
    new Notification(title, { body, tag: 'dashboard-focus' })
  } catch {
    // Enkelte nettlesere krever en service worker for varsler. Lyden og
    // fanetittelen gjør jobben uansett.
  }
}

const requestNotifications = async (): Promise<boolean> => {
  if (typeof Notification === 'undefined') return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  return (await Notification.requestPermission()) === 'granted'
}

/* ── Overganger ────────────────────────────────────────────────────────────  */

let onFinished: ((finished: Phase, next: Phase) => void) | null = null

const setPhase = (next: Phase, autostart: boolean) => {
  phase.value = next
  pausedRemaining.value = null
  endsAt.value = autostart ? Date.now() + phaseMinutes(next, settings.value) * 60_000 : null
  running.value = autostart
  persist()
}

const finishPhase = () => {
  const finished = phase.value

  if (finished === 'focus') {
    completedBlocks.value += 1
    focusedMinutes.value += settings.value.focusMinutes
  }

  chime(finished)

  const next = nextPhase(finished, completedBlocks.value, settings.value)
  onFinished?.(finished, next)

  // Pausen starter av seg selv — man skal ikke måtte huske å trykke for å få
  // pause. Lesinga etterpå krever derimot et bevisst trykk.
  setPhase(next, next !== 'focus')
}

const tick = () => {
  now.value = Date.now()
  if (running.value && endsAt.value !== null && now.value >= endsAt.value) finishPhase()
}

const startTicking = () => {
  if (ticker) return
  // Fire ganger i sekundet er nok til at sifrene ikke hopper, og billig nok
  // til at det ikke merkes.
  ticker = setInterval(tick, 250)
}

/* ── Fanetittel ────────────────────────────────────────────────────────────
   Nedtellingen speiles i fanetittelen, slik at den er synlig uten å bytte
   fane. Originalen på olteng.no brukte emoji her; her står det ord, fordi
   dashbordet ikke bruker emoji noe sted.                                     */

const originalTitle = typeof document !== 'undefined' ? document.title : ''

const phaseTag = (value: Phase, locale: 'nb' | 'en'): string => {
  if (locale === 'nb') return value === 'focus' ? 'lesing' : 'pause'
  return value === 'focus' ? 'focus' : 'break'
}

let titleLocale: 'nb' | 'en' = 'nb'

watch([display, running, phase], () => {
  if (typeof document === 'undefined') return
  document.title = running.value
    ? `${display.value} — ${phaseTag(phase.value, titleLocale)}`
    : originalTitle
})

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tick()
  })
  restore()
  if (running.value) startTicking()
}

/* ── Kontroller ────────────────────────────────────────────────────────────  */

const start = () => {
  ensureAudio()
  if (audio?.state === 'suspended') void audio.resume()

  const remaining = pausedRemaining.value ?? totalSeconds.value
  endsAt.value = Date.now() + remaining * 1000
  pausedRemaining.value = null
  running.value = true
  startTicking()
  persist()
}

const pause = () => {
  if (!running.value) return
  pausedRemaining.value = remainingSeconds.value
  endsAt.value = null
  running.value = false
  persist()
}

export const useFocusTimer = () => ({
  settings,
  phase,
  running,
  completedBlocks,
  focusedMinutes,
  subject,
  soundOn,
  display,
  progress,
  remainingSeconds,

  start,
  pause,
  toggle: () => (running.value ? pause() : start()),

  /** Hopp til neste fase uten å vente ut klokka. */
  skip: () => {
    if (running.value || pausedRemaining.value !== null) finishPhase()
    else setPhase(nextPhase(phase.value, completedBlocks.value, settings.value), false)
  },

  reset: () => {
    running.value = false
    setPhase('focus', false)
  },

  resetDay: () => {
    completedBlocks.value = 0
    focusedMinutes.value = 0
    subject.value = null
    running.value = false
    setPhase('focus', false)
  },

  /** Start en lesebolk på et bestemt emne. Brukes av dagens leseplan. */
  startFor: (name: string) => {
    subject.value = name
    if (phase.value !== 'focus') setPhase('focus', false)
    if (!running.value) start()
    else persist()
  },

  requestNotifications,
  notify,
  setLocale: (locale: 'nb' | 'en') => {
    titleLocale = locale
  },
  setOnFinished: (handler: (finished: Phase, next: Phase) => void) => {
    onFinished = handler
  },
})
