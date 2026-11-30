import { describe, it, expect } from 'vitest'
import {
  parseInfo,
  parseBestMove,
  splitUciMove,
  whitePerspective,
  whiteShare,
  formatScore,
  formatCount,
} from '../data/chess/uci'
import { parseSprtLine, parseSprtHistory, cumulativeElo, roadmap } from '../data/chess/progress'

describe('UCI info', () => {
  it('reads depth, score, nodes and the principal variation', () => {
    const info = parseInfo(
      'info depth 7 score cp 12 nodes 736539 nps 6349474 time 116 pv e2e4 e7e5 b1c3',
    )
    expect(info).toEqual({
      depth: 7,
      cp: 12,
      mate: null,
      nodes: 736539,
      nps: 6349474,
      timeMs: 116,
      pv: ['e2e4', 'e7e5', 'b1c3'],
    })
  })

  it('reads mate scores', () => {
    expect(parseInfo('info depth 5 score mate -2 nodes 10 pv h7h8')?.mate).toBe(-2)
  })

  it('ignores info strings and lines without a score', () => {
    expect(parseInfo('info string unknown command: foo')).toBeNull()
    expect(parseInfo('info depth 3 nodes 100')).toBeNull()
    expect(parseInfo('readyok')).toBeNull()
  })

  it('reads bestmove, and treats a null move as no move', () => {
    expect(parseBestMove('bestmove e7e8q')).toBe('e7e8q')
    expect(parseBestMove('bestmove 0000')).toBeNull()
    expect(splitUciMove('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' })
    expect(splitUciMove('e2e4')).toEqual({ from: 'e2', to: 'e4', promotion: undefined })
    expect(splitUciMove('xx')).toBeNull()
  })
})

describe('evaluation display', () => {
  it('flips the score to White’s side when Black is to move', () => {
    expect(whitePerspective({ cp: 50, mate: null }, false)).toEqual({ cp: -50, mate: null })
    expect(whitePerspective({ cp: null, mate: 3 }, false)).toEqual({ cp: null, mate: -3 })
  })

  it('maps scores to a bar share that is even at 0 and saturates for mate', () => {
    expect(whiteShare({ cp: 0, mate: null })).toBe(0.5)
    expect(whiteShare({ cp: 400, mate: null })).toBeGreaterThan(0.8)
    expect(whiteShare({ cp: -400, mate: null })).toBeLessThan(0.2)
    expect(whiteShare({ cp: null, mate: 2 })).toBe(1)
    expect(whiteShare({ cp: null, mate: -2 })).toBe(0)
  })

  it('formats scores and counts', () => {
    expect(formatScore({ cp: 35, mate: null })).toBe('+0.35')
    expect(formatScore({ cp: -120, mate: null })).toBe('−1.20')
    expect(formatScore({ cp: 0, mate: null })).toBe('0.00')
    expect(formatScore({ cp: null, mate: 3 })).toBe('#3')
    expect(formatScore({ cp: null, mate: -2 })).toBe('#−2')
    expect(formatCount(6349474)).toBe('6.3 M')
    expect(formatCount(736539)).toBe('737 k')
  })
})

describe('SPRT history', () => {
  const accepted =
    '20261201-141500  dev-a1b2c3d vs base-d8b797a  [0,10] tc=8+0.08  H1 was accepted  Games: 812  Elo: 84.31 +/- 21.40, nElo: 101.2 +/- 25.0 | Add transposition table'
  const rejected =
    '20261203-090000  dev-e4f5a6b-dirty vs base-a1b2c3d  [0,10] tc=8+0.08  H0 was accepted  Games: 2440  Elo: -3.10 +/- 9.80'
  const stopped =
    '20261204-120000  dev-1234567 vs base-a1b2c3d  [-10,0] tc=8+0.08  stopped early  Games: 40  '

  it('reads a line written by sprt.sh, including the commit subject', () => {
    expect(parseSprtLine(accepted)).toEqual({
      timestamp: '2026-12-01T14:15:00',
      dev: 'dev-a1b2c3d',
      base: 'base-d8b797a',
      elo0: 0,
      elo1: 10,
      tc: '8+0.08',
      verdict: 'H1',
      games: 812,
      elo: 84.31,
      eloError: 21.4,
      subject: 'Add transposition table',
    })
  })

  it('reads older lines without a subject, and runs stopped by hand', () => {
    expect(parseSprtLine(rejected)).toMatchObject({ verdict: 'H0', elo: -3.1, subject: null })
    expect(parseSprtLine(stopped)).toMatchObject({ verdict: 'stopped', games: 40, elo: null })
  })

  it('skips blank and foreign lines', () => {
    expect(parseSprtHistory(`\n# note\n${accepted}\n\n${rejected}\n`)).toHaveLength(2)
  })

  it('only adds up accepted changes', () => {
    const results = parseSprtHistory([accepted, rejected, stopped].join('\n'))
    const line = cumulativeElo(results)
    expect(line).toHaveLength(1)
    expect(line[0]!.total).toBeCloseTo(84.31)
  })
})

describe('roadmap', () => {
  it('has unique step ids and a date on every finished step', () => {
    const steps = roadmap.flatMap((phase) => phase.steps)
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length)
    const finished = steps.filter((step) => step.status === 'done')
    expect(finished.every((step) => /^\d{4}-\d{2}-\d{2}$/.test(step.done ?? ''))).toBe(true)
  })
})
