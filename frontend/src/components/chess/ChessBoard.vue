<script setup lang="ts">
/**
 * A chess board that knows nothing about the rules. The parent passes in the
 * position (FEN) and the list of legal moves; the board lets the user pick one
 * of those moves by clicking, dragging or using the keyboard, and emits it.
 * Keeping the rules out of here means the same component works for play,
 * for replaying a game and as a static illustration.
 */
import { computed, ref } from 'vue'

export interface BoardMove {
  from: string
  to: string
  promotion?: string
}

const props = withDefaults(
  defineProps<{
    fen: string
    orientation?: 'white' | 'black'
    /** Legal moves the user may make. Empty = board is read-only. */
    moves?: BoardMove[]
    lastMove?: { from: string; to: string } | null
    /** Square of a king in check */
    check?: string | null
    /** Optional arrow, e.g. the engine's planned reply */
    arrow?: { from: string; to: string } | null
    showCoordinates?: boolean
    label?: string
  }>(),
  {
    orientation: 'white',
    moves: () => [],
    lastMove: null,
    check: null,
    arrow: null,
    showCoordinates: true,
    label: 'Chess board',
  },
)

const emit = defineEmits<{ move: [move: BoardMove] }>()

const FILES = 'abcdefgh'
const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const NAME: Record<string, string> = {
  k: 'king',
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
  p: 'pawn',
}

/** Piece letter per square name, e.g. { e1: 'K', e8: 'k' } */
const pieces = computed(() => {
  const map: Record<string, string> = {}
  const rows = (props.fen.split(' ')[0] ?? '').split('/')
  rows.forEach((row, index) => {
    const rank = 8 - index
    let file = 0
    for (const char of row) {
      if (/\d/.test(char)) file += Number(char)
      else {
        map[`${FILES[file]}${rank}`] = char
        file++
      }
    }
  })
  return map
})

/** Squares in display order: top-left to bottom-right */
const squares = computed(() => {
  const list: { name: string; light: boolean; row: number; col: number }[] = []
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const file = props.orientation === 'white' ? col : 7 - col
      const rank = props.orientation === 'white' ? 8 - row : row + 1
      list.push({ name: `${FILES[file]}${rank}`, light: (file + rank) % 2 === 1, row, col })
    }
  }
  return list
})

const interactive = computed(() => props.moves.length > 0)
const movable = computed(() => new Set(props.moves.map((move) => move.from)))
const targetsFrom = (square: string) =>
  new Set(props.moves.filter((move) => move.from === square).map((move) => move.to))

/* ── Interaction ───────────────────────────────────────────────────────── */

const selected = ref<string | null>(null)
const targets = computed(() => (selected.value ? targetsFrom(selected.value) : new Set<string>()))
const promotion = ref<{ from: string; to: string } | null>(null)

const boardEl = ref<HTMLElement | null>(null)
const drag = ref<{
  from: string
  startX: number
  startY: number
  x: number
  y: number
  active: boolean
  wasSelected: boolean
} | null>(null)

const squareAt = (clientX: number, clientY: number): string | null => {
  const rect = boardEl.value?.getBoundingClientRect()
  if (!rect) return null
  const col = Math.floor(((clientX - rect.left) / rect.width) * 8)
  const row = Math.floor(((clientY - rect.top) / rect.height) * 8)
  if (col < 0 || col > 7 || row < 0 || row > 7) return null
  return squares.value[row * 8 + col]!.name
}

const tryMove = (from: string, to: string) => {
  const candidates = props.moves.filter((move) => move.from === from && move.to === to)
  selected.value = null
  if (candidates.length === 0) return
  if (candidates.some((move) => move.promotion)) {
    promotion.value = { from, to }
    return
  }
  emit('move', { from, to })
}

const choosePromotion = (piece: string) => {
  if (!promotion.value) return
  emit('move', { ...promotion.value, promotion: piece })
  promotion.value = null
}

const press = (square: string) => {
  if (!interactive.value || promotion.value) return false
  if (selected.value && targets.value.has(square)) {
    tryMove(selected.value, square)
    return false
  }
  if (movable.value.has(square)) {
    const wasSelected = selected.value === square
    selected.value = square
    return wasSelected ? 'again' : 'picked'
  }
  selected.value = null
  return false
}

const onPointerDown = (event: PointerEvent) => {
  if (event.button !== 0) return
  const square = squareAt(event.clientX, event.clientY)
  if (!square) return
  const result = press(square)
  if (!result) return
  event.preventDefault()
  boardEl.value?.setPointerCapture(event.pointerId)
  const rect = boardEl.value!.getBoundingClientRect()
  drag.value = {
    from: square,
    startX: event.clientX,
    startY: event.clientY,
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
    active: false,
    wasSelected: result === 'again',
  }
}

const onPointerMove = (event: PointerEvent) => {
  if (!drag.value) return
  const rect = boardEl.value!.getBoundingClientRect()
  drag.value.x = event.clientX - rect.left
  drag.value.y = event.clientY - rect.top
  if (Math.hypot(event.clientX - drag.value.startX, event.clientY - drag.value.startY) > 4) {
    drag.value.active = true
  }
}

const onPointerUp = (event: PointerEvent) => {
  const current = drag.value
  drag.value = null
  if (!current) return
  if (current.active) {
    const target = squareAt(event.clientX, event.clientY)
    if (target && target !== current.from && targetsFrom(current.from).has(target)) {
      tryMove(current.from, target)
    }
  } else if (current.wasSelected) {
    selected.value = null
  }
}

/** Keyboard: Enter/Space on a focused square behaves like a click */
const onKey = (square: string) => press(square)

/* ── Arrow (engine's line) ─────────────────────────────────────────────── */

const centre = (square: string) => {
  const index = squares.value.findIndex((item) => item.name === square)
  const { row, col } = squares.value[index]!
  return { x: col * 100 + 50, y: row * 100 + 50 }
}

const arrowPath = computed(() => {
  if (!props.arrow) return null
  const a = centre(props.arrow.from)
  const b = centre(props.arrow.to)
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const ux = (b.x - a.x) / length
  const uy = (b.y - a.y) / length
  // Stop short of the centre so the head sits on the square, not past it
  return { x1: a.x + ux * 18, y1: a.y + uy * 18, x2: b.x - ux * 30, y2: b.y - uy * 30 }
})

/* ── Labels ────────────────────────────────────────────────────────────── */

const pieceLabel = (piece: string | undefined) =>
  piece ? `${piece === piece.toUpperCase() ? 'white' : 'black'} ${NAME[piece.toLowerCase()]}` : ''

const dragPiece = computed(() => (drag.value?.active ? pieces.value[drag.value.from] : undefined))
</script>

<template>
  <div
    ref="boardEl"
    class="board relative aspect-square w-full touch-none select-none overflow-hidden rounded-sm"
    :class="{ 'cursor-grabbing': drag?.active }"
    role="grid"
    :aria-label="label"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="drag = null"
  >
    <div class="grid h-full w-full grid-cols-8 grid-rows-8">
      <button
        v-for="square in squares"
        :key="square.name"
        type="button"
        class="square relative flex items-center justify-center"
        :class="[
          square.light ? 'is-light' : 'is-dark',
          {
            'is-last': lastMove && (lastMove.from === square.name || lastMove.to === square.name),
            'is-selected': selected === square.name,
            'is-check': check === square.name,
            'cursor-pointer': interactive && (movable.has(square.name) || targets.has(square.name)),
          },
        ]"
        :tabindex="interactive ? 0 : -1"
        :aria-label="`${square.name} ${pieceLabel(pieces[square.name])}`.trim()"
        @click.prevent="($event as MouseEvent).detail === 0 && onKey(square.name)"
      >
        <span
          v-if="showCoordinates && square.col === 0"
          class="coord left-[4%] top-[3%]"
          aria-hidden="true"
          >{{ square.name[1] }}</span
        >
        <span
          v-if="showCoordinates && square.row === 7"
          class="coord bottom-[2%] right-[5%]"
          aria-hidden="true"
          >{{ square.name[0] }}</span
        >

        <span
          v-if="targets.has(square.name)"
          class="pointer-events-none absolute"
          :class="pieces[square.name] ? 'target-capture inset-[4%]' : 'target-dot'"
          aria-hidden="true"
        />

        <span
          v-if="pieces[square.name]"
          class="piece"
          :class="[
            pieces[square.name] === pieces[square.name]!.toUpperCase() ? 'is-white' : 'is-black',
            { 'opacity-30': drag?.active && drag.from === square.name },
          ]"
          aria-hidden="true"
          >{{ GLYPH[pieces[square.name]!.toLowerCase()] }}&#xFE0E;</span
        >
      </button>
    </div>

    <!-- Engine arrow -->
    <svg
      v-if="arrowPath"
      class="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 800 800"
      aria-hidden="true"
    >
      <defs>
        <marker
          id="board-arrow-head"
          viewBox="0 0 10 10"
          refX="3"
          refY="5"
          markerWidth="3.2"
          markerHeight="3.2"
          orient="auto"
        >
          <path d="M0,0 L10,5 L0,10 z" class="arrow-fill" />
        </marker>
      </defs>
      <line
        :x1="arrowPath.x1"
        :y1="arrowPath.y1"
        :x2="arrowPath.x2"
        :y2="arrowPath.y2"
        class="arrow-stroke"
        stroke-width="16"
        stroke-linecap="round"
        marker-end="url(#board-arrow-head)"
      />
    </svg>

    <!-- Piece following the pointer while dragging -->
    <span
      v-if="dragPiece && drag"
      class="piece is-floating pointer-events-none absolute"
      :class="dragPiece === dragPiece.toUpperCase() ? 'is-white' : 'is-black'"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
      aria-hidden="true"
      >{{ GLYPH[dragPiece.toLowerCase()] }}&#xFE0E;</span
    >

    <!-- Promotion choice -->
    <div
      v-if="promotion"
      class="absolute inset-0 z-10 flex items-center justify-center bg-ink/40 backdrop-blur-[2px]"
      @pointerdown.stop
    >
      <div class="flex gap-1 rounded-sm border border-line bg-surface p-2 shadow-lg">
        <button
          v-for="piece in ['q', 'r', 'b', 'n']"
          :key="piece"
          type="button"
          class="promo flex aspect-square w-[min(18cqw,5rem)] items-center justify-center rounded-sm transition-colors hover:bg-raised"
          :aria-label="NAME[piece]"
          @click="choosePromotion(piece)"
        >
          <span
            class="piece"
            :class="promotion.to.endsWith('8') ? 'is-white' : 'is-black'"
            aria-hidden="true"
            >{{ GLYPH[piece] }}&#xFE0E;</span
          >
        </button>
        <button
          type="button"
          class="px-2 font-mono text-[0.688rem] uppercase tracking-widest text-faint hover:text-ink"
          @click="promotion = null"
        >
          ✕
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  container-type: inline-size;
  --sq-light: 238 228 211;
  --sq-dark: 177 143 108;
  --sq-coord-light: 150 117 84;
  --sq-coord-dark: 246 238 225;
  box-shadow: 0 0 0 1px rgb(var(--c-line));
}

/* The board keeps its wood colours in dark mode — a dimmed board makes the
   black pieces hard to read, and the light squares sit fine on a dark page. */

.square {
  outline-offset: -3px;
}

.square.is-light {
  background-color: rgb(var(--sq-light));
}

.square.is-dark {
  background-color: rgb(var(--sq-dark));
}

/* Tints sit on top of the square colour so they read on both shades */
.square.is-last::before,
.square.is-selected::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.square.is-last::before {
  background-color: rgb(var(--c-ochre) / 0.38);
}

.square.is-selected::before {
  background-color: rgb(var(--c-pine) / 0.45);
}

.square.is-check {
  background-image: radial-gradient(
    circle,
    rgb(214 48 32 / 0.95) 0%,
    rgb(214 48 32 / 0.55) 40%,
    transparent 72%
  );
}

.coord {
  position: absolute;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: max(9px, 2.1cqw);
  font-weight: 500;
  line-height: 1;
  pointer-events: none;
}

.is-light .coord {
  color: rgb(var(--sq-coord-light));
}

.is-dark .coord {
  color: rgb(var(--sq-coord-dark));
}

.target-dot {
  width: 30%;
  height: 30%;
  border-radius: 9999px;
  background-color: rgb(var(--c-ink) / 0.22);
}

.target-capture {
  border-radius: 9999px;
  border: max(3px, 0.9cqw) solid rgb(var(--c-ink) / 0.22);
}

.piece {
  position: relative;
  font-family: 'Apple Symbols', 'Segoe UI Symbol', 'DejaVu Sans', 'Noto Sans Symbols 2', serif;
  font-size: 9.6cqw;
  line-height: 1;
  /* Glyphs sit a little high in most symbol fonts */
  transform: translateY(2%);
  transition: opacity 120ms;
}

.piece.is-white {
  color: #fffbf4;
  text-shadow:
    0 0 1px #1a1612,
    0 0 1px #1a1612,
    0 0 1px #1a1612,
    0 1px 2px rgb(26 22 18 / 0.35);
}

.piece.is-black {
  color: #1d1915;
  text-shadow:
    0 0 1px rgb(255 251 244 / 0.5),
    0 1px 2px rgb(26 22 18 / 0.25);
}

.piece.is-floating {
  z-index: 20;
  font-size: 11cqw;
  transform: translate(-50%, -55%);
}

.promo .piece {
  font-size: min(14cqw, 3.6rem);
}

.arrow-stroke {
  stroke: rgb(var(--c-pine) / 0.75);
}

.arrow-fill {
  fill: rgb(var(--c-pine) / 0.75);
}
</style>
