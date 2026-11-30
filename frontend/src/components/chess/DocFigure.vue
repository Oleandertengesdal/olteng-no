<script setup lang="ts">
/**
 * Hand-drawn SVG diagrams for the chess documentation. Colours come from the
 * site's CSS variables so they follow light and dark mode.
 */
import { useTx } from '@/data/chess/text'

defineProps<{ figure: 'architecture' | 'network' | 'pipeline' | 'search' }>()
const { tx } = useTx()

const pipeline = [
  {
    n: '1',
    t: { en: 'Self-play', nb: 'Selvspill' },
    d: { en: 'engine vs itself', nb: 'motor mot seg selv' },
  },
  {
    n: '2',
    t: { en: 'Positions', nb: 'Stillinger' },
    d: { en: 'FEN · score · result', nb: 'FEN · score · resultat' },
  },
  { n: '3', t: { en: 'Train', nb: 'Trene' }, d: { en: 'PyTorch', nb: 'PyTorch' } },
  {
    n: '4',
    t: { en: 'Quantise', nb: 'Kvantisere' },
    d: { en: 'float → int16', nb: 'float → int16' },
  },
  { n: '5', t: { en: 'Embed', nb: 'Bygge inn' }, d: { en: 'C++ + SIMD', nb: 'C++ + SIMD' } },
  {
    n: '6',
    t: { en: 'SPRT', nb: 'SPRT' },
    d: { en: 'keep if stronger', nb: 'behold hvis sterkere' },
  },
]
</script>

<template>
  <!-- ── Architecture ─────────────────────────────────────────────────── -->
  <svg
    v-if="figure === 'architecture'"
    viewBox="0 0 640 260"
    class="h-auto w-full"
    role="img"
    :aria-label="tx({ en: 'Architecture diagram', nb: 'Arkitekturdiagram' })"
  >
    <g class="fig-text" font-size="13">
      <rect x="220" y="16" width="200" height="64" rx="3" class="fig-box fig-accent" />
      <text x="320" y="44" text-anchor="middle" class="fig-strong">olteng_core</text>
      <text x="320" y="64" text-anchor="middle" class="fig-muted" font-size="11">
        position · movegen · search · eval · uci
      </text>

      <path d="M260 80 L110 140 M320 80 L320 140 M380 80 L530 140" class="fig-line" />

      <rect x="20" y="140" width="180" height="54" rx="3" class="fig-box" />
      <text x="110" y="163" text-anchor="middle" class="fig-strong">tests/</text>
      <text x="110" y="182" text-anchor="middle" class="fig-muted" font-size="11">
        perft · search · CTest
      </text>

      <rect x="230" y="140" width="180" height="54" rx="3" class="fig-box" />
      <text x="320" y="163" text-anchor="middle" class="fig-strong">main.cpp → olteng</text>
      <text x="320" y="182" text-anchor="middle" class="fig-muted" font-size="11">
        UCI on stdin/stdout
      </text>

      <rect x="440" y="140" width="180" height="54" rx="3" class="fig-box" />
      <text x="530" y="163" text-anchor="middle" class="fig-strong">wasm_api.cpp</text>
      <text x="530" y="182" text-anchor="middle" class="fig-muted" font-size="11">
        engine.js + engine.wasm
      </text>

      <path d="M320 194 L320 222 M530 194 L530 222" class="fig-line" />
      <text x="320" y="242" text-anchor="middle" class="fig-muted" font-size="11">
        fastchess · Lichess · GUI
      </text>
      <text x="530" y="242" text-anchor="middle" class="fig-muted" font-size="11">
        Web Worker · olteng.no
      </text>
    </g>
  </svg>

  <!-- ── Alpha-beta ───────────────────────────────────────────────────── -->
  <svg
    v-else-if="figure === 'search'"
    viewBox="0 0 640 230"
    class="h-auto w-full"
    role="img"
    :aria-label="tx({ en: 'Alpha-beta pruning example', nb: 'Eksempel på alfa-beta-beskjæring' })"
  >
    <g class="fig-text" font-size="12">
      <!-- edges -->
      <path d="M320 36 L160 100 M320 36 L480 100" class="fig-line" />
      <path d="M160 100 L80 180 M160 100 L160 180 M160 100 L240 180" class="fig-line" />
      <path d="M480 100 L400 180" class="fig-line" />
      <path d="M480 100 L480 180 M480 100 L560 180" class="fig-line fig-pruned" />

      <!-- nodes -->
      <circle cx="320" cy="36" r="18" class="fig-box fig-accent" />
      <text x="320" y="40" text-anchor="middle" class="fig-strong">3</text>

      <circle cx="160" cy="100" r="18" class="fig-box" />
      <text x="160" y="104" text-anchor="middle" class="fig-strong">3</text>
      <circle cx="480" cy="100" r="18" class="fig-box" />
      <text x="480" y="104" text-anchor="middle" class="fig-strong">≤1</text>

      <g
        v-for="leaf in [
          { x: 80, v: '3' },
          { x: 160, v: '5' },
          { x: 240, v: '8' },
          { x: 400, v: '1' },
        ]"
        :key="leaf.x"
      >
        <rect :x="leaf.x - 16" y="166" width="32" height="28" rx="2" class="fig-box" />
        <text :x="leaf.x" y="185" text-anchor="middle">{{ leaf.v }}</text>
      </g>
      <g v-for="x in [480, 560]" :key="x">
        <rect :x="x - 16" y="166" width="32" height="28" rx="2" class="fig-box fig-pruned" />
        <text :x="x" y="185" text-anchor="middle" class="fig-muted">?</text>
      </g>

      <text x="360" y="30" class="fig-muted" font-size="11">
        {{ tx({ en: 'you pick the max', nb: 'du velger maks' }) }}
      </text>
      <text x="40" y="96" class="fig-muted" font-size="11">
        {{ tx({ en: 'opponent picks the min', nb: 'motstander velger min' }) }}
      </text>
      <text x="520" y="222" text-anchor="middle" class="fig-clay" font-size="11">
        {{ tx({ en: 'never searched', nb: 'søkes aldri' }) }}
      </text>
    </g>
  </svg>

  <!-- ── Network ──────────────────────────────────────────────────────── -->
  <svg
    v-else-if="figure === 'network'"
    viewBox="0 0 640 250"
    class="h-auto w-full"
    role="img"
    :aria-label="tx({ en: 'Neural network diagram', nb: 'Diagram av nevralt nettverk' })"
  >
    <g class="fig-text" font-size="12">
      <!-- connections, drawn faintly -->
      <g class="fig-wire">
        <template v-for="i in 8" :key="`a${i}`">
          <line
            v-for="j in 6"
            :key="`a${i}-${j}`"
            x1="120"
            :y1="20 + i * 22"
            x2="330"
            :y2="40 + j * 26"
          />
        </template>
        <line v-for="j in 6" :key="`b${j}`" x1="330" :y1="40 + j * 26" x2="520" y2="131" />
      </g>

      <circle
        v-for="i in 8"
        :key="`in${i}`"
        cx="120"
        :cy="20 + i * 22"
        r="6"
        :class="['fig-box', i === 2 || i === 6 ? 'fig-on' : '']"
      />
      <circle
        v-for="j in 6"
        :key="`h${j}`"
        cx="330"
        :cy="40 + j * 26"
        r="8"
        class="fig-box fig-accent"
      />
      <circle cx="520" cy="131" r="12" class="fig-box fig-accent" />

      <text x="120" y="226" text-anchor="middle" class="fig-strong">768</text>
      <text x="120" y="242" text-anchor="middle" class="fig-muted" font-size="11">
        {{ tx({ en: 'piece × square', nb: 'brikke × felt' }) }}
      </text>
      <text x="330" y="226" text-anchor="middle" class="fig-strong">256</text>
      <text x="330" y="242" text-anchor="middle" class="fig-muted" font-size="11">
        {{ tx({ en: 'accumulator, clipped ReLU', nb: 'akkumulator, klippet ReLU' }) }}
      </text>
      <text x="520" y="226" text-anchor="middle" class="fig-strong">1</text>
      <text x="520" y="242" text-anchor="middle" class="fig-muted" font-size="11">
        {{ tx({ en: 'score (cp)', nb: 'score (cb)' }) }}
      </text>

      <text x="20" y="66" class="fig-pine" font-size="11">♞ f3 = 1</text>
      <text x="20" y="154" class="fig-pine" font-size="11">♚ g8 = 1</text>
      <text x="20" y="110" class="fig-muted" font-size="11">… = 0</text>
    </g>
  </svg>

  <!-- ── Pipeline ─────────────────────────────────────────────────────── -->
  <ol
    v-else
    class="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-3 lg:grid-cols-6"
  >
    <li v-for="step in pipeline" :key="step.n" class="relative bg-surface px-4 py-5">
      <span class="font-display text-2xl font-medium leading-none text-clay">{{ step.n }}</span>
      <p class="mt-3 font-display text-base font-medium text-ink">{{ tx(step.t) }}</p>
      <p class="mt-1 font-mono text-[0.688rem] text-faint">{{ tx(step.d) }}</p>
      <span
        v-if="step.n === '6'"
        class="absolute right-3 top-4 font-mono text-[0.688rem] text-faint"
        aria-hidden="true"
        >↺ 1</span
      >
    </li>
  </ol>
</template>

<style scoped>
.fig-text {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  fill: rgb(var(--c-ink));
}
.fig-box {
  fill: rgb(var(--c-surface));
  stroke: rgb(var(--c-line));
  stroke-width: 1.5;
}
.fig-accent {
  stroke: rgb(var(--c-ochre));
}
.fig-on {
  fill: rgb(var(--c-pine));
  stroke: rgb(var(--c-pine));
}
.fig-line {
  fill: none;
  stroke: rgb(var(--c-faint));
  stroke-width: 1.5;
}
.fig-pruned {
  stroke: rgb(var(--c-clay) / 0.6);
  stroke-dasharray: 4 4;
}
.fig-wire line {
  stroke: rgb(var(--c-faint) / 0.28);
  stroke-width: 1;
}
.fig-strong {
  font-weight: 500;
}
.fig-muted {
  fill: rgb(var(--c-muted));
}
.fig-clay {
  fill: rgb(var(--c-clay));
}
.fig-pine {
  fill: rgb(var(--c-pine));
}
</style>
