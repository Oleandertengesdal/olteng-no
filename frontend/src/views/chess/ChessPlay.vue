<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { Chess } from 'chess.js'
import ChessBoard, { type BoardMove } from '@/components/chess/ChessBoard.vue'
import { useEngine } from '@/chess/useEngine'
import { currentEngine } from '@/data/chess/progress'
import { ui, useTx } from '@/data/chess/text'
import {
  formatCount,
  formatScore,
  splitUciMove,
  whitePerspective,
  whiteShare,
  type SearchInfo,
} from '@/data/chess/uci'

const { tx } = useTx()
const T = ui.play

const STORAGE_KEY = 'olteng.chess.game.v1'

/* ── Game state ────────────────────────────────────────────────────────── */

// chess.js mutates in place, so the instance is not reactive. `tick` is
// bumped after every change and everything derived reads it first.
const game = new Chess()
const tick = ref(0)
const changed = () => tick.value++

const playerColor = ref<'w' | 'b'>('w')
const levelId = ref<string>('t1')
const flipped = ref(false)
const showLine = ref(false)
const copied = ref(false)

const level = computed(() => T.levels.find((item) => item.id === levelId.value) ?? T.levels[2])

const engine = useEngine(currentEngine)
const engineAvailable = computed(() => ['ready', 'thinking'].includes(engine.status.value))
/** No engine: the visitor plays both sides */
const twoPlayer = computed(() => ['missing', 'error'].includes(engine.status.value))

const fen = computed(() => (tick.value, game.fen()))
const history = computed(() => (tick.value, game.history({ verbose: true })))
const uciMoves = computed(() =>
  history.value.map((move) => `${move.from}${move.to}${move.promotion ?? ''}`),
)

const orientation = computed<'white' | 'black'>(() => {
  const base = twoPlayer.value ? 'w' : playerColor.value
  const side = flipped.value ? (base === 'w' ? 'b' : 'w') : base
  return side === 'w' ? 'white' : 'black'
})

const isOver = computed(() => (tick.value, game.isGameOver()))
const turn = computed(() => (tick.value, game.turn()))

const legalMoves = computed<BoardMove[]>(() => {
  void tick.value
  if (isOver.value) return []
  if (!twoPlayer.value && (turn.value !== playerColor.value || !engineAvailable.value)) return []
  if (engine.status.value === 'thinking') return []
  return game.moves({ verbose: true }).map((move) => ({
    from: move.from,
    to: move.to,
    promotion: move.promotion,
  }))
})

const lastMove = computed(() => {
  const last = history.value[history.value.length - 1]
  return last ? { from: last.from, to: last.to } : null
})

const checkSquare = computed(() => {
  void tick.value
  if (!game.inCheck()) return null
  for (const row of game.board())
    for (const piece of row)
      if (piece && piece.type === 'k' && piece.color === game.turn()) return piece.square
  return null
})

const result = computed(() => {
  void tick.value
  if (!game.isGameOver()) return null
  const R = T.result
  if (game.isCheckmate()) {
    if (twoPlayer.value) return R.checkmate
    return game.turn() === playerColor.value ? R.checkmateLoss : R.checkmateWin
  }
  if (game.isStalemate()) return R.stalemate
  if (game.isThreefoldRepetition()) return R.repetition
  if (game.isInsufficientMaterial()) return R.material
  return R.fifty
})

const movePairs = computed(() => {
  const pairs: { number: number; white?: string; black?: string }[] = []
  history.value.forEach((move, index) => {
    if (index % 2 === 0) pairs.push({ number: index / 2 + 1, white: move.san })
    else pairs[pairs.length - 1]!.black = move.san
  })
  return pairs
})

/* ── Engine output ─────────────────────────────────────────────────────── */

/** Last completed search, with the position it was made from */
const lastSearch = shallowRef<{ info: SearchInfo; fen: string; whiteToMove: boolean } | null>(null)
const liveInfo = computed(() => engine.info.value)

const evaluation = computed(() => {
  if (engine.status.value === 'thinking' && liveInfo.value) {
    return whitePerspective(liveInfo.value, turn.value === 'w')
  }
  if (!lastSearch.value) return null
  return whitePerspective(lastSearch.value.info, lastSearch.value.whiteToMove)
})

const shownInfo = computed(() =>
  engine.status.value === 'thinking' ? liveInfo.value : (lastSearch.value?.info ?? null),
)

/** The engine's principal variation, in readable notation */
const lineSan = computed(() => {
  const search = lastSearch.value
  if (!search) return []
  const replay = new Chess(search.fen)
  const out: string[] = []
  for (const uci of search.info.pv.slice(0, 8)) {
    const parts = splitUciMove(uci)
    if (!parts) break
    try {
      out.push(replay.move(parts).san)
    } catch {
      break
    }
  }
  return out
})

/** The reply the engine expects from you, drawn as an arrow when asked */
const expectedReply = computed(() => {
  const search = lastSearch.value
  if (!showLine.value || !search || isOver.value) return null
  const reply = search.info.pv[1]
  // Only meaningful while the board still shows the position it predicted from
  if (!reply || history.value.length === 0 || turn.value !== playerColor.value) return null
  return splitUciMove(reply)
})

/* ── Flow ──────────────────────────────────────────────────────────────── */

// Every new game, undo or move invalidates a search that is still running
let searchToken = 0

const save = () => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ pgn: game.pgn(), player: playerColor.value, level: levelId.value }),
    )
  } catch {
    // Storage blocked — the game just won't survive a reload
  }
}

const engineMove = async () => {
  if (!engineAvailable.value || isOver.value || turn.value === playerColor.value) return
  const token = ++searchToken
  const before = game.fen()
  const whiteToMove = game.turn() === 'w'
  const best = await engine.think(uciMoves.value, {
    depth: 'depth' in level.value ? level.value.depth : undefined,
    movetime: 'movetime' in level.value ? level.value.movetime : undefined,
  })
  if (token !== searchToken || !best) return
  const parts = splitUciMove(best)
  if (!parts) return
  try {
    game.move(parts)
  } catch {
    return
  }
  if (engine.info.value) lastSearch.value = { info: engine.info.value, fen: before, whiteToMove }
  changed()
  save()
}

const onMove = (move: BoardMove) => {
  try {
    game.move(move)
  } catch {
    return
  }
  changed()
  save()
  void engineMove()
}

const newGame = async (color?: 'w' | 'b') => {
  searchToken++
  if (color) playerColor.value = color
  await engine.newGame()
  game.reset()
  lastSearch.value = null
  flipped.value = false
  changed()
  save()
  void engineMove()
}

const canUndo = computed(() => {
  void tick.value
  if (twoPlayer.value) return history.value.length > 0
  // Need at least one move of your own to take back
  return history.value.some((_, index) => (index % 2 === 0 ? 'w' : 'b') === playerColor.value)
})

const undo = async () => {
  searchToken++
  await engine.abort()
  if (twoPlayer.value) {
    game.undo()
  } else {
    game.undo()
    if (game.turn() !== playerColor.value) game.undo()
  }
  lastSearch.value = null
  changed()
  save()
}

const copyPgn = async () => {
  game.setHeader('Event', 'olteng.no')
  game.setHeader('Site', 'https://olteng.no/sjakk/spill')
  game.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'))
  if (!twoPlayer.value) {
    const engineName = engine.name.value ?? `olteng ${currentEngine.version}`
    game.setHeader('White', playerColor.value === 'w' ? 'Visitor' : engineName)
    game.setHeader('Black', playerColor.value === 'b' ? 'Visitor' : engineName)
  }
  try {
    await navigator.clipboard.writeText(game.pgn())
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  } catch {
    // Clipboard denied — nothing sensible to fall back to without a dialog
  }
}

watch(levelId, save)

onMounted(async () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as {
      pgn?: string
      player?: 'w' | 'b'
      level?: string
    } | null
    if (saved?.player === 'w' || saved?.player === 'b') playerColor.value = saved.player
    if (saved?.level && T.levels.some((item) => item.id === saved.level))
      levelId.value = saved.level
    if (saved?.pgn) game.loadPgn(saved.pgn)
  } catch {
    game.reset()
  }
  changed()
  await engine.start()
  void engineMove()
})

const statusText = computed(() => {
  if (result.value) return tx(result.value)
  switch (engine.status.value) {
    case 'checking':
    case 'loading':
      return tx(T.loading)
    case 'thinking':
      return tx(T.engineThinking)
    case 'missing':
    case 'error':
      return `${tx(T.twoPlayer)} · ${turn.value === 'w' ? tx(T.white) : tx(T.black)}`
    default:
      return turn.value === playerColor.value ? tx(T.yourMove) : tx(T.engineThinking)
  }
})

const share = computed(() => (evaluation.value ? whiteShare(evaluation.value) : 0.5))
const whiteBottom = computed(() => orientation.value === 'white')
</script>

<template>
  <div class="grid gap-10 py-10 md:py-14 lg:grid-cols-12 lg:gap-12">
    <!-- ── Board ─────────────────────────────────────────────────────────── -->
    <section class="lg:col-span-7">
      <div class="flex items-stretch gap-3">
        <!-- Evaluation bar -->
        <div
          class="relative w-3 shrink-0 overflow-hidden rounded-sm bg-[#1d1915] ring-1 ring-line sm:w-4"
          role="meter"
          :aria-label="tx(T.eval)"
          :aria-valuenow="Math.round(share * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuetext="evaluation ? formatScore(evaluation) : '—'"
        >
          <div
            class="absolute inset-x-0 bg-[#fffbf4] transition-all duration-700 ease-editorial"
            :class="whiteBottom ? 'bottom-0' : 'top-0'"
            :style="{ height: `${share * 100}%` }"
          />
          <span class="absolute inset-x-0 top-1/2 h-px bg-ochre/70" aria-hidden="true" />
        </div>

        <div class="min-w-0 flex-1">
          <ChessBoard
            :fen="fen"
            :orientation="orientation"
            :moves="legalMoves"
            :last-move="lastMove"
            :check="checkSquare"
            :arrow="expectedReply"
            :label="tx(T.moves)"
            @move="onMove"
          />
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center justify-between gap-3 pl-6 sm:pl-7">
        <p class="flex items-center gap-2.5 font-mono text-[0.75rem] uppercase tracking-[0.12em]">
          <span
            class="inline-block h-2 w-2 rounded-full"
            :class="
              result
                ? 'bg-clay'
                : engine.status.value === 'thinking'
                  ? 'animate-pulse-dot bg-ochre'
                  : 'bg-pine'
            "
            aria-hidden="true"
          />
          <span class="text-ink" aria-live="polite">{{ statusText }}</span>
        </p>
        <div class="flex gap-2">
          <button type="button" class="btn btn-outline !px-3 !py-2" @click="flipped = !flipped">
            ⇅ <span class="sr-only sm:not-sr-only">{{ tx(T.flip) }}</span>
          </button>
          <button
            type="button"
            class="btn btn-outline !px-3 !py-2 disabled:opacity-40"
            :disabled="!canUndo"
            @click="undo"
          >
            ↶ <span class="sr-only sm:not-sr-only">{{ tx(T.undo) }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- ── Side panel ───────────────────────────────────────────────────── -->
    <aside class="flex flex-col gap-8 lg:col-span-5">
      <!-- Engine missing / failed -->
      <div
        v-if="engine.status.value === 'missing' || engine.status.value === 'error'"
        class="border-l-2 border-ochre bg-raised/60 px-5 py-4"
      >
        <p class="font-display text-lg font-medium text-ink">
          {{ engine.status.value === 'missing' ? tx(T.missingTitle) : tx(T.errorTitle) }}
        </p>
        <p class="mt-2 text-[0.9375rem] leading-relaxed text-muted">{{ tx(T.missingBody) }}</p>
        <p v-if="engine.error.value" class="mt-2 font-mono text-[0.75rem] text-faint">
          {{ engine.error.value }}
        </p>
      </div>

      <!-- Setup -->
      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
        <div v-if="!twoPlayer">
          <p class="eyebrow mb-3">{{ tx(T.youPlay) }}</p>
          <div class="flex gap-2">
            <button
              v-for="color in ['w', 'b'] as const"
              :key="color"
              type="button"
              class="btn flex-1 !px-3"
              :class="playerColor === color ? 'btn-solid' : 'btn-outline'"
              :aria-pressed="playerColor === color"
              @click="newGame(color)"
            >
              {{ color === 'w' ? tx(T.white) : tx(T.black) }}
            </button>
          </div>
        </div>
        <div v-if="!twoPlayer">
          <label class="eyebrow mb-3 block" for="chess-level">{{ tx(T.level) }}</label>
          <select
            id="chess-level"
            v-model="levelId"
            class="w-full rounded-sm border border-line bg-surface px-3 py-2.5 font-mono text-[0.8125rem] text-ink focus:border-ink focus:outline-none"
          >
            <option v-for="item in T.levels" :key="item.id" :value="item.id">
              {{ tx(item.label) }} — {{ tx(item.hint) }}
            </option>
          </select>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn btn-solid" @click="newGame()">
          {{ tx(T.newGame) }}
        </button>
        <button
          type="button"
          class="btn btn-outline disabled:opacity-40"
          :disabled="history.length === 0"
          @click="copyPgn"
        >
          {{ copied ? tx(T.copied) : tx(T.copyPgn) }}
        </button>
      </div>

      <!-- Engine read-out -->
      <div v-if="!twoPlayer" class="border-t border-line pt-6">
        <div class="flex items-baseline justify-between gap-4">
          <p class="eyebrow">{{ tx(T.eval) }}</p>
          <p class="font-mono text-[0.688rem] text-faint">{{ engine.name.value ?? 'olteng' }}</p>
        </div>
        <p class="mt-2 font-display text-[2.75rem] font-medium leading-none text-ink">
          {{ evaluation ? formatScore(evaluation) : '—' }}
        </p>
        <p class="mt-2 text-[0.8125rem] text-faint">{{ tx(T.evalHint) }}</p>

        <dl class="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">
          <div>
            <dt class="eyebrow">{{ tx(T.depth) }}</dt>
            <dd class="mt-1 font-mono text-[0.9375rem] text-ink">{{ shownInfo?.depth ?? '—' }}</dd>
          </div>
          <div>
            <dt class="eyebrow">{{ tx(T.nodes) }}</dt>
            <dd class="mt-1 font-mono text-[0.9375rem] text-ink">
              {{ shownInfo ? formatCount(shownInfo.nodes) : '—' }}
            </dd>
          </div>
          <div>
            <dt class="eyebrow">{{ tx(T.speed) }}</dt>
            <dd class="mt-1 font-mono text-[0.9375rem] text-ink">
              {{ shownInfo ? `${formatCount(shownInfo.nps)}${tx(T.perSecond)}` : '—' }}
            </dd>
          </div>
        </dl>

        <div v-if="lineSan.length" class="mt-5">
          <p class="eyebrow">{{ tx(T.line) }}</p>
          <p class="mt-2 font-mono text-[0.8125rem] leading-relaxed text-muted">
            {{ lineSan.join(' ') }}
          </p>
        </div>

        <label class="mt-5 flex cursor-pointer items-center gap-3 text-[0.875rem] text-muted">
          <input v-model="showLine" type="checkbox" class="h-4 w-4 accent-[rgb(var(--c-pine))]" />
          {{ tx(T.showLine) }}
        </label>
      </div>

      <!-- Moves -->
      <div class="border-t border-line pt-6">
        <p class="eyebrow">{{ tx(T.moves) }}</p>
        <p v-if="movePairs.length === 0" class="mt-3 text-[0.9375rem] text-faint">
          {{ tx(T.noMoves) }}
        </p>
        <ol
          v-else
          class="mt-3 grid max-h-64 grid-cols-[2.5rem_1fr_1fr] overflow-y-auto font-mono text-[0.8125rem]"
        >
          <template v-for="pair in movePairs" :key="pair.number">
            <li class="contents">
              <span class="border-t border-line py-1.5 text-faint">{{ pair.number }}.</span>
              <span class="border-t border-line py-1.5 text-ink">{{ pair.white }}</span>
              <span class="border-t border-line py-1.5 text-ink">{{ pair.black ?? '' }}</span>
            </li>
          </template>
        </ol>
      </div>

      <p v-if="!twoPlayer" class="text-[0.8125rem] leading-relaxed text-faint">
        {{ tx(T.runsLocally) }}
      </p>
    </aside>
  </div>
</template>
