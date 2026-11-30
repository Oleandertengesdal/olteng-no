<script setup lang="ts">
import { computed } from 'vue'
import {
  allSteps,
  bench,
  cumulativeElo,
  engineVersions,
  repoUrl,
  roadmap,
  sprtHistory,
  trainingRuns,
  type StepStatus,
} from '@/data/chess/progress'
import { useTx } from '@/data/chess/text'

const { tx, lang } = useTx()

const fmt = (n: number, digits = 0) =>
  n.toLocaleString(lang() === 'en' ? 'en-GB' : 'nb-NO', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(n), 1)}`

const date = (iso: string) =>
  new Date(iso).toLocaleDateString(lang() === 'en' ? 'en-GB' : 'nb-NO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

const done = computed(() => allSteps.filter((step) => step.status === 'done').length)
const accepted = computed(() => sprtHistory.filter((result) => result.verdict === 'H1').length)
const log = computed(() => [...sprtHistory].reverse())

/* ── Cumulative Elo chart ──────────────────────────────────────────────── */

const W = 640
const H = 220
const PAD = { left: 44, right: 16, top: 16, bottom: 28 }

const line = computed(() => cumulativeElo(sprtHistory))

const chart = computed(() => {
  const points = [
    { total: 0, label: 'v0.1' },
    ...line.value.map((p) => ({ total: p.total, label: p.result.subject ?? p.result.dev })),
  ]
  const max = Math.max(50, ...points.map((p) => p.total))
  const min = Math.min(0, ...points.map((p) => p.total))
  const span = max - min || 1
  const step = points.length > 1 ? (W - PAD.left - PAD.right) / (points.length - 1) : 0
  const xy = points.map((p, i) => ({
    ...p,
    x: PAD.left + i * step,
    y: PAD.top + (1 - (p.total - min) / span) * (H - PAD.top - PAD.bottom),
  }))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const value = min + f * span
    return { value: Math.round(value), y: PAD.top + (1 - f) * (H - PAD.top - PAD.bottom) }
  })
  return { xy, ticks, path: xy.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ') }
})

/* ── Labels ────────────────────────────────────────────────────────────── */

const stepLabel: Record<StepStatus, { en: string; nb: string }> = {
  done: { en: 'Done', nb: 'Ferdig' },
  active: { en: 'In progress', nb: 'Pågår' },
  planned: { en: 'Planned', nb: 'Planlagt' },
}

const verdictLabel = {
  H1: { en: 'Stronger', nb: 'Sterkere' },
  H0: { en: 'Rejected', nb: 'Forkastet' },
  stopped: { en: 'Stopped', nb: 'Avbrutt' },
}

const verdictClass = {
  H1: 'border-pine/40 text-pine',
  H0: 'border-clay/40 text-clay',
  stopped: 'border-line text-faint',
}

const shortSha = (name: string) => name.replace(/^(dev|base)-/, '')
</script>

<template>
  <div class="py-12 md:py-16">
    <!-- ── Headline numbers ───────────────────────────────────────────── -->
    <dl class="grid grid-cols-2 gap-x-8 gap-y-8 border-b border-line pb-12 lg:grid-cols-4">
      <div>
        <dt class="eyebrow">{{ tx({ en: 'Live version', nb: 'Versjon i bruk' }) }}</dt>
        <dd
          class="mt-3 font-display text-[clamp(2.25rem,5vw,3.25rem)] font-medium leading-none text-ochre"
        >
          {{ engineVersions[0]!.version }}
        </dd>
        <dd class="mt-2 text-[0.8125rem] text-faint">{{ date(engineVersions[0]!.date) }}</dd>
      </div>
      <div>
        <dt class="eyebrow">{{ tx({ en: 'Roadmap', nb: 'Veikart' }) }}</dt>
        <dd
          class="mt-3 font-display text-[clamp(2.25rem,5vw,3.25rem)] font-medium leading-none text-ink"
        >
          {{ done }}<span class="text-faint">/{{ allSteps.length }}</span>
        </dd>
        <dd class="mt-2 text-[0.8125rem] text-faint">
          {{ tx({ en: 'steps done', nb: 'steg ferdig' }) }}
        </dd>
      </div>
      <div>
        <dt class="eyebrow">{{ tx({ en: 'Strength tests', nb: 'Styrketester' }) }}</dt>
        <dd
          class="mt-3 font-display text-[clamp(2.25rem,5vw,3.25rem)] font-medium leading-none text-ink"
        >
          {{ sprtHistory.length }}
        </dd>
        <dd class="mt-2 text-[0.8125rem] text-faint">
          {{ tx({ en: `${accepted} accepted`, nb: `${accepted} godkjent` }) }}
        </dd>
      </div>
      <div>
        <dt class="eyebrow">{{ tx({ en: 'Bench', nb: 'Bench' }) }}</dt>
        <dd
          class="mt-3 font-display text-[clamp(2.25rem,5vw,3.25rem)] font-medium leading-none text-ink"
        >
          {{ fmt(bench.nps / 1e6, 1) }}<span class="text-[0.5em] text-faint"> M/s</span>
        </dd>
        <dd class="mt-2 font-mono text-[0.75rem] text-faint">
          {{ fmt(bench.nodes) }} {{ tx({ en: 'nodes', nb: 'noder' }) }} · {{ bench.commit }}
        </dd>
      </div>
    </dl>

    <!-- ── Elo over time ──────────────────────────────────────────────── -->
    <section class="grid gap-10 border-b border-line py-12 md:grid-cols-12">
      <div class="md:col-span-4">
        <p class="eyebrow">{{ tx({ en: 'Measured gains', nb: 'Målt fremgang' }) }}</p>
        <h2 class="mt-4 font-display text-title font-medium text-ink">
          {{ tx({ en: 'Elo, change by change', nb: 'Elo, endring for endring' }) }}
        </h2>
        <p class="mt-4 text-[0.9375rem] leading-relaxed text-muted">
          {{
            tx({
              en: 'Each point is a change that won its SPRT match, stacked on the ones before. This is self-play Elo — every step measured against the previous version — so it overstates strength against other engines. A real rating comes from the Lichess bot later.',
              nb: 'Hvert punkt er en endring som vant SPRT-matchen sin, stablet oppå de forrige. Dette er Elo fra selvspill — hvert steg målt mot forrige versjon — så den overdriver styrken mot andre motorer. En ekte rating kommer fra Lichess-boten senere.',
            })
          }}
        </p>
      </div>
      <div class="md:col-span-8">
        <div class="rounded-sm border border-line bg-surface p-4">
          <svg
            :viewBox="`0 0 ${W} ${H}`"
            class="h-auto w-full"
            role="img"
            :aria-label="tx({ en: 'Cumulative Elo chart', nb: 'Graf over samlet Elo' })"
          >
            <g font-family="IBM Plex Mono, monospace" font-size="10">
              <g v-for="tick in chart.ticks" :key="tick.y">
                <line
                  :x1="PAD.left"
                  :x2="W - PAD.right"
                  :y1="tick.y"
                  :y2="tick.y"
                  class="grid-line"
                />
                <text :x="PAD.left - 8" :y="tick.y + 3" text-anchor="end" class="axis">
                  {{ tick.value }}
                </text>
              </g>
              <path v-if="chart.xy.length > 1" :d="chart.path" class="elo-line" />
              <g v-for="(point, index) in chart.xy" :key="index">
                <circle :cx="point.x" :cy="point.y" r="4" class="elo-dot">
                  <title>{{ point.label }} · {{ signed(point.total) }}</title>
                </circle>
              </g>
              <text :x="PAD.left" :y="H - 8" class="axis">v0.1</text>
            </g>
          </svg>
          <p v-if="line.length === 0" class="px-2 pb-2 pt-1 text-[0.875rem] text-faint">
            {{
              tx({
                en: 'No accepted changes yet. The first point appears when the transposition table passes its test.',
                nb: 'Ingen godkjente endringer ennå. Første punkt dukker opp når transposisjonstabellen består testen sin.',
              })
            }}
          </p>
        </div>
      </div>
    </section>

    <!-- ── Test log ───────────────────────────────────────────────────── -->
    <section class="border-b border-line py-12">
      <div class="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p class="eyebrow">{{ tx({ en: 'Test log', nb: 'Testlogg' }) }}</p>
          <h2 class="mt-4 font-display text-title font-medium text-ink">
            {{ tx({ en: 'Every SPRT run', nb: 'Hver SPRT-kjøring' }) }}
          </h2>
        </div>
        <a
          :href="`${repoUrl}/blob/main/testing/results/history.txt`"
          target="_blank"
          rel="noopener"
          class="link-quiet font-mono text-[0.75rem] uppercase tracking-[0.12em]"
        >
          history.txt ↗
        </a>
      </div>

      <div v-if="log.length" class="mt-8 overflow-x-auto">
        <table class="w-full min-w-[40rem] text-left text-[0.9375rem]">
          <thead>
            <tr class="border-b border-ink/70">
              <th class="eyebrow py-2 pr-6 font-normal">{{ tx({ en: 'Date', nb: 'Dato' }) }}</th>
              <th class="eyebrow py-2 pr-6 font-normal">
                {{ tx({ en: 'Change', nb: 'Endring' }) }}
              </th>
              <th class="eyebrow py-2 pr-6 font-normal">
                {{ tx({ en: 'Result', nb: 'Resultat' }) }}
              </th>
              <th class="eyebrow py-2 pr-6 text-right font-normal">Elo</th>
              <th class="eyebrow py-2 pr-6 text-right font-normal">
                {{ tx({ en: 'Games', nb: 'Partier' }) }}
              </th>
              <th class="eyebrow py-2 font-normal">
                {{ tx({ en: 'Bounds · time', nb: 'Grenser · tid' }) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="result in log"
              :key="result.timestamp + result.dev"
              class="border-b border-line"
            >
              <td class="whitespace-nowrap py-3 pr-6 font-mono text-[0.8125rem] text-muted">
                {{ date(result.timestamp) }}
              </td>
              <td class="py-3 pr-6">
                <span class="text-ink">{{ result.subject ?? shortSha(result.dev) }}</span>
                <span class="mt-0.5 block font-mono text-[0.688rem] text-faint">
                  {{ shortSha(result.dev) }} vs {{ shortSha(result.base) }}
                </span>
              </td>
              <td class="py-3 pr-6">
                <span
                  class="rounded-sm border px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.14em]"
                  :class="verdictClass[result.verdict]"
                >
                  {{ tx(verdictLabel[result.verdict]) }}
                </span>
              </td>
              <td
                class="whitespace-nowrap py-3 pr-6 text-right font-mono text-[0.8125rem] text-ink"
              >
                <template v-if="result.elo !== null">
                  {{ signed(result.elo) }}
                  <span class="text-faint"
                    >± {{ result.eloError === null ? '?' : fmt(result.eloError, 1) }}</span
                  >
                </template>
                <span v-else class="text-faint">—</span>
              </td>
              <td class="py-3 pr-6 text-right font-mono text-[0.8125rem] text-muted">
                {{ result.games === null ? '—' : fmt(result.games) }}
              </td>
              <td class="whitespace-nowrap py-3 font-mono text-[0.75rem] text-faint">
                [{{ result.elo0 }}, {{ result.elo1 }}] · {{ result.tc }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p
        v-else
        class="mt-8 max-w-prose border-l-2 border-line pl-5 text-[0.9375rem] leading-relaxed text-muted"
      >
        {{
          tx({
            en: 'The test harness was finished on 26 November, so the log is still empty. Each run of testing/sprt.sh adds a row here — accepted or not, so the rejected ideas stay on record too.',
            nb: 'Testoppsettet ble ferdig 26. november, så loggen er fortsatt tom. Hver kjøring av testing/sprt.sh legger til en rad her — godkjent eller ikke, så de forkastede ideene også blir stående.',
          })
        }}
      </p>
    </section>

    <!-- ── Roadmap ────────────────────────────────────────────────────── -->
    <section class="border-b border-line py-12">
      <p class="eyebrow">{{ tx({ en: 'Roadmap to 2000+', nb: 'Veikart mot 2000+' }) }}</p>
      <h2 class="mt-4 max-w-2xl font-display text-title font-medium text-ink">
        {{
          tx({
            en: 'One step at a time, each one tested',
            nb: 'Ett steg om gangen, hvert av dem testet',
          })
        }}
      </h2>

      <div class="mt-10 grid gap-x-10 gap-y-12 md:grid-cols-2">
        <div v-for="(phase, phaseIndex) in roadmap" :key="phase.id">
          <h3 class="flex items-baseline gap-3 border-b border-ink/70 pb-2">
            <span class="font-mono text-[0.75rem] text-faint">{{
              String(phaseIndex + 1).padStart(2, '0')
            }}</span>
            <span class="font-display text-xl font-medium text-ink">{{ tx(phase.title) }}</span>
          </h3>
          <ol>
            <li
              v-for="step in phase.steps"
              :key="step.id"
              class="flex gap-4 border-b border-line py-4"
            >
              <span
                class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border"
                :class="
                  step.status === 'done'
                    ? 'border-pine bg-pine'
                    : step.status === 'active'
                      ? 'animate-pulse-dot border-ochre bg-ochre'
                      : 'border-faint'
                "
                aria-hidden="true"
              />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-baseline justify-between gap-x-4">
                  <p class="font-medium text-ink">{{ tx(step.title) }}</p>
                  <p
                    class="font-mono text-[0.688rem] uppercase tracking-[0.12em]"
                    :class="
                      step.status === 'done'
                        ? 'text-pine'
                        : step.status === 'active'
                          ? 'text-ochre'
                          : 'text-faint'
                    "
                  >
                    {{ step.done ? date(step.done) : tx(stepLabel[step.status]) }}
                  </p>
                </div>
                <p class="mt-1 text-[0.9375rem] leading-relaxed text-muted">{{ tx(step.why) }}</p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </section>

    <!-- ── Training runs ──────────────────────────────────────────────── -->
    <section class="grid gap-10 border-b border-line py-12 md:grid-cols-12">
      <div class="md:col-span-4">
        <p class="eyebrow">{{ tx({ en: 'Neural network', nb: 'Nevralt nettverk' }) }}</p>
        <h2 class="mt-4 font-display text-title font-medium text-ink">
          {{ tx({ en: 'Training runs', nb: 'Treningsrunder' }) }}
        </h2>
      </div>
      <div class="md:col-span-8">
        <div v-if="trainingRuns.length" class="overflow-x-auto">
          <table class="w-full min-w-[36rem] text-left text-[0.9375rem]">
            <thead>
              <tr class="border-b border-ink/70">
                <th class="eyebrow py-2 pr-6 font-normal">{{ tx({ en: 'Net', nb: 'Nett' }) }}</th>
                <th class="eyebrow py-2 pr-6 font-normal">{{ tx({ en: 'Shape', nb: 'Form' }) }}</th>
                <th class="eyebrow py-2 pr-6 text-right font-normal">
                  {{ tx({ en: 'Positions', nb: 'Stillinger' }) }}
                </th>
                <th class="eyebrow py-2 pr-6 text-right font-normal">
                  {{ tx({ en: 'Epochs', nb: 'Epoker' }) }}
                </th>
                <th class="eyebrow py-2 pr-6 text-right font-normal">
                  {{ tx({ en: 'Loss', nb: 'Tap' }) }}
                </th>
                <th class="eyebrow py-2 text-right font-normal">Elo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="run in trainingRuns" :key="run.id" class="border-b border-line">
                <td class="py-3 pr-6">
                  <span class="text-ink">{{ run.id }}</span>
                  <span class="block font-mono text-[0.688rem] text-faint">{{
                    date(run.date)
                  }}</span>
                </td>
                <td class="py-3 pr-6 font-mono text-[0.8125rem] text-muted">
                  {{ run.architecture }}
                </td>
                <td class="py-3 pr-6 text-right font-mono text-[0.8125rem] text-muted">
                  {{ fmt(run.positions) }}
                </td>
                <td class="py-3 pr-6 text-right font-mono text-[0.8125rem] text-muted">
                  {{ run.epochs }}
                </td>
                <td class="py-3 pr-6 text-right font-mono text-[0.8125rem] text-muted">
                  {{ fmt(run.loss, 4) }}
                </td>
                <td class="py-3 text-right font-mono text-[0.8125rem] text-ink">
                  {{ run.elo === undefined ? '—' : signed(run.elo) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p
          v-else
          class="max-w-prose border-l-2 border-line pl-5 text-[0.9375rem] leading-relaxed text-muted"
        >
          {{
            tx({
              en: 'None yet. Training starts once the search is strong enough to produce useful self-play data — a weak search makes weak labels. Each net will be listed here with its data size, loss and how much Elo it gained over the evaluation it replaced.',
              nb: 'Ingen ennå. Treningen starter når søket er sterkt nok til å gi nyttige data fra selvspill — et svakt søk gir svake merkelapper. Hvert nett listes her med datamengde, tap og hvor mye Elo det vant over evalueringen det erstattet.',
            })
          }}
        </p>
      </div>
    </section>

    <!-- ── Versions ───────────────────────────────────────────────────── -->
    <section class="grid gap-10 py-12 md:grid-cols-12">
      <div class="md:col-span-4">
        <p class="eyebrow">{{ tx({ en: 'Releases', nb: 'Utgivelser' }) }}</p>
        <h2 class="mt-4 font-display text-title font-medium text-ink">
          {{ tx({ en: 'Engine versions', nb: 'Motorversjoner' }) }}
        </h2>
      </div>
      <ol class="md:col-span-8">
        <li
          v-for="version in engineVersions"
          :key="version.version"
          class="flex gap-6 border-t border-line py-5"
        >
          <span class="w-14 shrink-0 font-display text-2xl font-medium leading-none text-ochre">
            {{ version.version }}
          </span>
          <div>
            <p class="font-mono text-[0.75rem] text-faint">
              {{ date(version.date) }} ·
              <a
                :href="`${repoUrl}/commit/${version.commit}`"
                target="_blank"
                rel="noopener"
                class="link-quiet"
              >
                {{ version.commit }}
              </a>
            </p>
            <p class="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">
              {{ tx(version.notes) }}
            </p>
          </div>
        </li>
      </ol>
      <p class="text-[0.8125rem] leading-relaxed text-faint md:col-span-8 md:col-start-5">
        {{
          tx({
            en: `Bench: ./build/olteng bench searches four fixed positions to depth 6. The node count (${fmt(bench.nodes)}) is a fingerprint of the search and changes with any change to search or evaluation; speed is from ${bench.machine}.`,
            nb: `Bench: ./build/olteng bench søker fire faste stillinger til dybde 6. Nodetallet (${fmt(bench.nodes)}) er et fingeravtrykk av søket og endres ved enhver endring i søk eller evaluering; farten er målt på ${bench.machine}.`,
          })
        }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.grid-line {
  stroke: rgb(var(--c-line));
  stroke-width: 1;
}
.axis {
  fill: rgb(var(--c-faint));
}
.elo-line {
  fill: none;
  stroke: rgb(var(--c-pine));
  stroke-width: 2;
}
.elo-dot {
  fill: rgb(var(--c-surface));
  stroke: rgb(var(--c-pine));
  stroke-width: 2;
}
</style>
