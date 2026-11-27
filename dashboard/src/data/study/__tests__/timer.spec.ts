import { describe, it, expect } from 'vitest'
import {
  DEFAULT_TIMER,
  formatClock,
  formatFocusTotal,
  isStoredSession,
  isTimerSettings,
  nextPhase,
  phaseMinutes,
  recoverSession,
  type StoredSession,
} from '../timer.ts'

describe('standardlengdene', () => {
  it('er 45 og 10, ikke 25 og 5', () => {
    // 25/5 er en konvensjon noen fant på, ikke et forskningsresultat. En bolk
    // på 25 minutter bruker en femtedel av seg selv bare på å komme i gang.
    expect(DEFAULT_TIMER.focusMinutes).toBe(45)
    expect(DEFAULT_TIMER.breakMinutes).toBe(10)
  })
})

describe('nextPhase', () => {
  it('følger lesing med kort pause', () => {
    expect(nextPhase('focus', 1, DEFAULT_TIMER)).toBe('break')
    expect(nextPhase('focus', 2, DEFAULT_TIMER)).toBe('break')
  })

  it('gir lang pause etter hver tredje bolk', () => {
    expect(nextPhase('focus', 3, DEFAULT_TIMER)).toBe('longBreak')
    expect(nextPhase('focus', 6, DEFAULT_TIMER)).toBe('longBreak')
  })

  it('går alltid tilbake til lesing etter en pause', () => {
    expect(nextPhase('break', 3, DEFAULT_TIMER)).toBe('focus')
    expect(nextPhase('longBreak', 3, DEFAULT_TIMER)).toBe('focus')
  })

  it('slår av den lange pausen når intervallet er null', () => {
    // Uten dette ville modulo delt på null.
    const settings = { ...DEFAULT_TIMER, blocksBeforeLongBreak: 0 }
    expect(nextPhase('focus', 3, settings)).toBe('break')
  })
})

describe('phaseMinutes', () => {
  it('gir lengden for hver fase', () => {
    expect(phaseMinutes('focus', DEFAULT_TIMER)).toBe(45)
    expect(phaseMinutes('break', DEFAULT_TIMER)).toBe(10)
    expect(phaseMinutes('longBreak', DEFAULT_TIMER)).toBe(25)
  })
})

describe('formatClock', () => {
  it('viser minutter og sekunder', () => {
    expect(formatClock(45 * 60)).toBe('45:00')
    expect(formatClock(65)).toBe('01:05')
  })

  it('tar med timer når det trengs', () => {
    expect(formatClock(3661)).toBe('1:01:01')
  })

  it('runder opp, slik at timeren ikke står på null mens den går', () => {
    expect(formatClock(0.3)).toBe('00:01')
    expect(formatClock(0)).toBe('00:00')
  })

  it('går ikke i minus', () => {
    expect(formatClock(-5)).toBe('00:00')
  })
})

describe('formatFocusTotal', () => {
  it('skriver timer og minutter på begge språk', () => {
    expect(formatFocusTotal(45, 'nb')).toBe('45 min')
    expect(formatFocusTotal(90, 'nb')).toBe('1 t 30 min')
    expect(formatFocusTotal(120, 'nb')).toBe('2 t')
    expect(formatFocusTotal(90, 'en')).toBe('1 h 30 min')
  })
})

describe('isTimerSettings', () => {
  it('godtar standardverdiene', () => {
    expect(isTimerSettings(DEFAULT_TIMER)).toBe(true)
  })

  it('avviser lengder som ikke gir mening', () => {
    expect(isTimerSettings(null)).toBe(false)
    expect(isTimerSettings({ ...DEFAULT_TIMER, focusMinutes: 0 })).toBe(false)
    expect(isTimerSettings({ ...DEFAULT_TIMER, focusMinutes: 500 })).toBe(false)
    expect(isTimerSettings({ ...DEFAULT_TIMER, blocksBeforeLongBreak: 1.5 })).toBe(false)
  })

  it('godtar null som «ingen lang pause»', () => {
    expect(isTimerSettings({ ...DEFAULT_TIMER, blocksBeforeLongBreak: 0 })).toBe(true)
  })
})

describe('recoverSession', () => {
  const session = (overrides: Partial<StoredSession> = {}): StoredSession => ({
    phase: 'focus',
    endsAt: 1_000_000,
    pausedRemaining: null,
    completedBlocks: 2,
    focusedMinutes: 90,
    subject: 'TDT4109',
    day: '2026-12-01',
    ...overrides,
  })

  it('lar en økt som fortsatt går være i fred', () => {
    expect(recoverSession(session(), 999_000)).toEqual({ expired: false, completedFocus: false })
  })

  it('teller bolken som fullført når man kommer tilbake etter at den gikk ut', () => {
    // Å nullstille ville kastet bort en bolk man faktisk leste.
    expect(recoverSession(session(), 2_000_000)).toEqual({ expired: true, completedFocus: true })
  })

  it('teller ikke en pause som en lest bolk', () => {
    expect(recoverSession(session({ phase: 'break' }), 2_000_000)).toEqual({
      expired: true,
      completedFocus: false,
    })
  })

  it('gjør ingenting for en økt som står stille', () => {
    expect(recoverSession(session({ endsAt: null }), 2_000_000)).toEqual({
      expired: false,
      completedFocus: false,
    })
  })
})

describe('isStoredSession', () => {
  it('godtar en lagret økt', () => {
    expect(
      isStoredSession({
        phase: 'focus',
        endsAt: null,
        pausedRemaining: null,
        completedBlocks: 0,
        focusedMinutes: 0,
        subject: null,
        day: '2026-12-01',
      }),
    ).toBe(true)
  })

  it('avviser noe som ikke er en økt', () => {
    expect(isStoredSession(null)).toBe(false)
    expect(isStoredSession({ phase: 'lesing' })).toBe(false)
  })
})
