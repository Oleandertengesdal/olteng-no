/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  OLTENG — VERSJONER, VEIKART OG MÅLINGER
 *
 *  Alt som vises på /sjakk/fremgang kommer herfra og fra history.txt.
 *
 *  - Ny motorversjon på nettsiden: legg til en oppføring i `engineVersions`
 *    og kjør `npm run chess:sync -- --engine <mappe> --version vX.Y`.
 *  - Ferdig med et steg i veikartet: sett `status: 'done'` og fyll inn `done`.
 *  - SPRT-resultater: `npm run chess:sync` kopierer testing/results/history.txt
 *    fra olteng-chess hit. Ikke rediger history.txt for hånd.
 *  - Treningsrunder for nettverket: legg dem til i `trainingRuns`.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import historyRaw from './history.txt?raw'

export interface Bilingual {
  en: string
  nb: string
}

/* ── Engine versions ───────────────────────────────────────────────────── */

export interface EngineVersion {
  /** Folder name under public/chess/engine/ */
  version: string
  date: string
  /** Commit in olteng-chess the build came from */
  commit: string
  notes: Bilingual
}

/** Newest first. The first entry is the one visitors play against. */
export const engineVersions: EngineVersion[] = [
  {
    version: 'v0.1',
    date: '2026-11-23',
    commit: '3fe6a6e',
    notes: {
      en: 'First playable version: bitboard move generation, alpha-beta search with quiescence, a hand-written evaluation.',
      nb: 'Første spillbare versjon: trekkgenerering med bitbrett, alfa-beta-søk med stillhetssøk, en håndskrevet evaluering.',
    },
  },
]

export const currentEngine = engineVersions[0]!

export const engineBase = (version: EngineVersion) => `/chess/engine/${version.version}/`

/**
 * `./build/olteng bench` searches four fixed positions to depth 6. The node
 * count is deterministic, so it works as a fingerprint of the search: any
 * change to search or evaluation changes it, a pure speed-up does not.
 * Speed depends on the machine, so it is recorded with the machine's name.
 */
export const bench = {
  nodes: 4_386_779,
  nps: 5_500_000,
  machine: 'Linux x86-64, 1 core, GCC Release',
  commit: 'd8b797a',
  /** From the start position with one second to think */
  depthPerSecond: 8,
}

export const repoUrl = 'https://github.com/Oleandertengesdal/olteng-chess'

/* ── Roadmap ───────────────────────────────────────────────────────────── */

export type StepStatus = 'done' | 'active' | 'planned'

export interface RoadmapStep {
  id: string
  title: Bilingual
  why: Bilingual
  status: StepStatus
  /** Date finished, YYYY-MM-DD */
  done?: string
}

export interface RoadmapPhase {
  id: string
  title: Bilingual
  steps: RoadmapStep[]
}

export const roadmap: RoadmapPhase[] = [
  {
    id: 'foundation',
    title: { en: 'Foundation', nb: 'Grunnmur' },
    steps: [
      {
        id: 'movegen',
        title: { en: 'Board and move generation', nb: 'Brett og trekkgenerering' },
        why: {
          en: 'Bitboards, make/unmake, Zobrist hashing. Verified with perft against known move counts.',
          nb: 'Bitbrett, gjør/angre trekk, Zobrist-hashing. Kontrollert med perft mot kjente trekktall.',
        },
        status: 'done',
        done: '2026-11-23',
      },
      {
        id: 'search',
        title: { en: 'Alpha-beta search', nb: 'Alfa-beta-søk' },
        why: {
          en: 'Iterative deepening, quiescence search, check extension, move ordering and time management.',
          nb: 'Iterativ fordypning, stillhetssøk, sjakkforlengelse, trekksortering og tidsstyring.',
        },
        status: 'done',
        done: '2026-11-23',
      },
      {
        id: 'wasm',
        title: { en: 'UCI and WebAssembly', nb: 'UCI og WebAssembly' },
        why: {
          en: 'The same source builds a desktop engine and the one running on this page.',
          nb: 'Samme kildekode blir både en motor for skrivebordet og den som kjører på denne siden.',
        },
        status: 'done',
        done: '2026-11-23',
      },
      {
        id: 'sprt',
        title: { en: 'Strength testing (SPRT)', nb: 'Styrketesting (SPRT)' },
        why: {
          en: 'Every change has to win a match against the previous version before it is kept.',
          nb: 'Hver endring må vinne en match mot forrige versjon før den får bli.',
        },
        status: 'done',
        done: '2026-11-26',
      },
    ],
  },
  {
    id: 'search',
    title: { en: 'Search', nb: 'Søk' },
    steps: [
      {
        id: 'tt',
        title: { en: 'Transposition table', nb: 'Transposisjonstabell' },
        why: {
          en: 'Remember positions already searched. Most later steps depend on it.',
          nb: 'Husk stillinger som allerede er søkt. De fleste senere steg bygger på den.',
        },
        status: 'active',
      },
      {
        id: 'nmp',
        title: { en: 'Null-move pruning', nb: 'Nulltrekk-beskjæring' },
        why: {
          en: 'If passing still wins, the position is good enough to stop searching it.',
          nb: 'Hvis det holder å stå over et trekk, er stillingen god nok til å slutte å søke den.',
        },
        status: 'planned',
      },
      {
        id: 'lmr',
        title: {
          en: 'Late move reductions + history',
          nb: 'Senere trekk søkes grunnere + historikk',
        },
        why: {
          en: 'Search the moves ordered last less deeply; learn which quiet moves tend to work.',
          nb: 'Søk trekkene som sorteres sist grunnere; lær hvilke stille trekk som pleier å virke.',
        },
        status: 'planned',
      },
      {
        id: 'pvs',
        title: { en: 'PVS and aspiration windows', nb: 'PVS og aspirasjonsvinduer' },
        why: {
          en: 'Prove the other moves are worse with a cheap, narrow search.',
          nb: 'Bevis at de andre trekkene er dårligere med et billig, smalt søk.',
        },
        status: 'planned',
      },
      {
        id: 'pruning',
        title: { en: 'Futility pruning and SEE', nb: 'Futility-beskjæring og SEE' },
        why: {
          en: 'Skip moves that cannot raise the score, and captures that lose material.',
          nb: 'Hopp over trekk som ikke kan heve scoren, og slag som taper materiell.',
        },
        status: 'planned',
      },
      {
        id: 'magic',
        title: { en: 'Magic bitboards', nb: 'Magiske bitbrett' },
        why: {
          en: 'Faster attacks for bishops, rooks and queens: more nodes per second.',
          nb: 'Raskere angrep for løpere, tårn og dronninger: flere noder per sekund.',
        },
        status: 'planned',
      },
    ],
  },
  {
    id: 'nnue',
    title: { en: 'Learned evaluation (NNUE)', nb: 'Lært evaluering (NNUE)' },
    steps: [
      {
        id: 'datagen',
        title: { en: 'Self-play data', nb: 'Data fra selvspill' },
        why: {
          en: 'The engine plays itself and records positions with the search score and the result.',
          nb: 'Motoren spiller mot seg selv og lagrer stillinger med søkescore og resultat.',
        },
        status: 'planned',
      },
      {
        id: 'train',
        title: { en: 'Train 768 → 256 → 1', nb: 'Trene 768 → 256 → 1' },
        why: {
          en: 'A small network in PyTorch learns to predict the score from the pieces on the board.',
          nb: 'Et lite nettverk i PyTorch lærer å forutsi scoren ut fra brikkene på brettet.',
        },
        status: 'planned',
      },
      {
        id: 'quantise',
        title: { en: 'Quantise and embed', nb: 'Kvantisere og bygge inn' },
        why: {
          en: 'int16 weights inside the binary, evaluated with SIMD — also in the browser.',
          nb: 'int16-vekter inne i programmet, evaluert med SIMD — også i nettleseren.',
        },
        status: 'planned',
      },
      {
        id: 'iterate',
        title: { en: 'Repeat', nb: 'Gjenta' },
        why: {
          en: 'A better net plays better games, which make better data for the next net.',
          nb: 'Et bedre nett spiller bedre partier, som gir bedre data til neste nett.',
        },
        status: 'planned',
      },
    ],
  },
  {
    id: 'rating',
    title: { en: 'Public rating', nb: 'Offentlig rating' },
    steps: [
      {
        id: 'lichess',
        title: { en: 'Lichess BOT account', nb: 'BOT-konto på Lichess' },
        why: {
          en: 'A rating earned against strangers, not just against older versions of itself.',
          nb: 'En rating opparbeidet mot fremmede, ikke bare mot eldre versjoner av seg selv.',
        },
        status: 'planned',
      },
      {
        id: 'gauntlet',
        title: { en: 'Gauntlet against rated engines', nb: 'Turnering mot ratede motorer' },
        why: {
          en: 'Matches against open-source engines with known ratings give an absolute number.',
          nb: 'Matcher mot åpne motorer med kjent rating gir et absolutt tall.',
        },
        status: 'planned',
      },
    ],
  },
]

export const allSteps = roadmap.flatMap((phase) => phase.steps)

/* ── Training runs ─────────────────────────────────────────────────────── */

export interface TrainingRun {
  /** Network name, e.g. "net-001" */
  id: string
  date: string
  architecture: string
  /** Positions in the training set */
  positions: number
  epochs: number
  /** Final validation loss */
  loss: number
  /** Elo against the previous net (or the hand-written eval), from SPRT */
  elo?: number
  notes?: Bilingual
}

/** Newest first. Empty until the first network is trained. */
export const trainingRuns: TrainingRun[] = []

/* ── SPRT history (from olteng-chess/testing/results/history.txt) ──────── */

export interface SprtResult {
  /** 2026-11-26T10:15:00 */
  timestamp: string
  dev: string
  base: string
  elo0: number
  elo1: number
  tc: string
  verdict: 'H1' | 'H0' | 'stopped'
  games: number | null
  elo: number | null
  eloError: number | null
  /** Commit subject, when sprt.sh logged one */
  subject: string | null
}

const LINE = /^(\d{8})-(\d{6})\s+(\S+)\s+vs\s+(\S+)\s+\[(-?[\d.]+),(-?[\d.]+)\]\s+tc=(\S+)\s+(.*)$/

const number = (value: string | undefined): number | null => {
  if (value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** Parses one line written by testing/sprt.sh. Returns null for anything else. */
export function parseSprtLine(line: string): SprtResult | null {
  const match = LINE.exec(line.trim())
  if (!match) return null
  const [, date, time, dev, base, elo0, elo1, tc, rawRest] = match
  let rest = rawRest!

  let subject: string | null = null
  const bar = rest.indexOf(' | ')
  if (bar >= 0) {
    subject = rest.slice(bar + 3).trim() || null
    rest = rest.slice(0, bar)
  }

  const verdict = /H1 (was )?accepted/.test(rest)
    ? 'H1'
    : /H0 (was )?accepted/.test(rest)
      ? 'H0'
      : 'stopped'
  const games = /Games:\s*(\d+)/.exec(rest)
  const elo = /Elo:\s*(-?[\d.]+|-?inf|nan)\s*\+\/-\s*([\d.]+|inf|nan)/.exec(rest)

  return {
    timestamp: `${date!.slice(0, 4)}-${date!.slice(4, 6)}-${date!.slice(6, 8)}T${time!.slice(0, 2)}:${time!.slice(2, 4)}:${time!.slice(4, 6)}`,
    dev: dev!,
    base: base!,
    elo0: Number(elo0),
    elo1: Number(elo1),
    tc: tc!,
    verdict,
    games: number(games?.[1]),
    elo: number(elo?.[1]),
    eloError: number(elo?.[2]),
    subject,
  }
}

/** All results, oldest first. Blank and unrecognised lines are skipped. */
export function parseSprtHistory(text: string): SprtResult[] {
  return text
    .split(/\r?\n/)
    .map(parseSprtLine)
    .filter((result): result is SprtResult => result !== null)
}

/**
 * Running total of accepted gains, oldest first. Only H1 results count: a
 * change that was rejected was not kept, so it added nothing.
 *
 * This is self-play Elo — each step measured against the previous version —
 * so it overstates strength against other engines. It is a progress line, not
 * a rating.
 */
export function cumulativeElo(results: SprtResult[]) {
  let total = 0
  return results
    .filter((result) => result.verdict === 'H1' && result.elo !== null)
    .map((result) => {
      total += result.elo!
      return { result, total }
    })
}

export const sprtHistory = parseSprtHistory(historyRaw)
