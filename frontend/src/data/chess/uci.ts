/**
 * Small, pure helpers for talking UCI to the engine. Kept free of Vue and of
 * the worker so they can be unit tested without a browser.
 */

/** What the engine reports about its search, from one `info` line. */
export interface SearchInfo {
  depth: number
  /** Centipawns from the side to move's point of view, or null for a mate score */
  cp: number | null
  /** Moves to mate from the side to move's point of view (negative = getting mated) */
  mate: number | null
  nodes: number
  nps: number
  timeMs: number
  pv: string[]
}

/**
 * Parses `info depth 7 score cp 12 nodes 736539 nps 6349474 time 116 pv e2e4 e7e5`.
 * Returns null for info lines without a score (e.g. `info string ...`).
 */
export function parseInfo(line: string): SearchInfo | null {
  const tokens = line.trim().split(/\s+/)
  if (tokens[0] !== 'info') return null

  const info: SearchInfo = { depth: 0, cp: null, mate: null, nodes: 0, nps: 0, timeMs: 0, pv: [] }
  let hasScore = false

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i]
    const next = tokens[i + 1]
    switch (token) {
      case 'string':
        return null
      case 'depth':
        info.depth = Number(next)
        i++
        break
      case 'nodes':
        info.nodes = Number(next)
        i++
        break
      case 'nps':
        info.nps = Number(next)
        i++
        break
      case 'time':
        info.timeMs = Number(next)
        i++
        break
      case 'score':
        if (next === 'cp') info.cp = Number(tokens[i + 2])
        else if (next === 'mate') info.mate = Number(tokens[i + 2])
        hasScore = true
        i += 2
        break
      case 'pv':
        info.pv = tokens.slice(i + 1)
        i = tokens.length
        break
    }
  }
  return hasScore ? info : null
}

/** `bestmove e2e4` → `e2e4`. `bestmove 0000` (no legal move) → null. */
export function parseBestMove(line: string): string | null {
  const match = /^bestmove\s+(\S+)/.exec(line.trim())
  if (!match || match[1] === '0000' || match[1] === '(none)') return null
  return match[1] ?? null
}

/** `e7e8q` → { from: 'e7', to: 'e8', promotion: 'q' } */
export function splitUciMove(
  move: string,
): { from: string; to: string; promotion?: string } | null {
  const match = /^([a-h][1-8])([a-h][1-8])([nbrq])?$/.exec(move)
  if (!match) return null
  return { from: match[1]!, to: match[2]!, promotion: match[3] }
}

/**
 * Turns a score from the side to move's point of view into White's point of
 * view, which is what an evaluation bar shows.
 */
export function whitePerspective(info: Pick<SearchInfo, 'cp' | 'mate'>, whiteToMove: boolean) {
  const sign = whiteToMove ? 1 : -1
  return {
    cp: info.cp === null ? null : info.cp * sign,
    mate: info.mate === null ? null : info.mate * sign,
  }
}

/**
 * Share of the evaluation bar that is White's, 0..1. Uses the same logistic
 * curve the training data will use to turn centipawns into an expected score,
 * so +400 cp reads as "White is clearly winning" rather than a sliver.
 */
export function whiteShare(score: { cp: number | null; mate: number | null }): number {
  if (score.mate !== null) return score.mate > 0 ? 1 : 0
  if (score.cp === null) return 0.5
  return 1 / (1 + Math.exp(-score.cp / 250))
}

/** +0.35, −1.20, #3, #−2 — always from White's point of view */
export function formatScore(score: { cp: number | null; mate: number | null }): string {
  if (score.mate !== null) return score.mate > 0 ? `#${score.mate}` : `#−${Math.abs(score.mate)}`
  if (score.cp === null) return '—'
  const pawns = score.cp / 100
  if (Math.abs(pawns) < 0.005) return '0.00'
  return `${pawns > 0 ? '+' : '−'}${Math.abs(pawns).toFixed(2)}`
}

/** 6349474 → "6.3 M", 736539 → "737 k" */
export function formatCount(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} M`
  if (n >= 1e3) return `${Math.round(n / 1e3)} k`
  return String(n)
}
