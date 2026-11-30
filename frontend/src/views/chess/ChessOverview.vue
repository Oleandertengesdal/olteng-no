<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import ChessBoard from '@/components/chess/ChessBoard.vue'
import { allSteps, bench, currentEngine, sprtHistory } from '@/data/chess/progress'
import { useTx } from '@/data/chess/text'

const { tx, lang } = useTx()

const KIWIPETE = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'

const done = computed(() => allSteps.filter((step) => step.status === 'done').length)
const active = computed(() => allSteps.find((step) => step.status === 'active'))
const next = computed(() => allSteps.filter((step) => step.status === 'planned').slice(0, 2))

const facts = computed(() => [
  { label: { en: 'Written in', nb: 'Skrevet i' }, value: { en: 'C++20', nb: 'C++20' } },
  {
    label: { en: 'Runs as', nb: 'Kjører som' },
    value: { en: 'Native UCI + WebAssembly', nb: 'Native UCI + WebAssembly' },
  },
  {
    label: { en: 'Searches', nb: 'Søker' },
    value: {
      en: `~${(bench.nps / 1e6).toFixed(1)} M positions/s`,
      nb: `~${(bench.nps / 1e6).toFixed(1).replace('.', ',')} mill. stillinger/s`,
    },
  },
  {
    label: { en: 'Evaluation', nb: 'Evaluering' },
    value: { en: 'Hand-written → NNUE', nb: 'Håndskrevet → NNUE' },
  },
  { label: { en: 'Goal', nb: 'Mål' }, value: { en: '2000+ rating', nb: '2000+ i rating' } },
])

const loops = [
  {
    n: '01',
    hue: 'text-iris',
    title: { en: 'Search', nb: 'Søk' },
    body: {
      en: 'Look ahead through millions of positions, and cut away the lines that cannot matter. Most of an engine’s strength early on comes from searching smarter, not from knowing more chess.',
      nb: 'Se framover gjennom millioner av stillinger, og kutt bort linjene som ikke kan bety noe. Det meste av styrken til en ung motor kommer fra å søke smartere, ikke fra å kunne mer sjakk.',
    },
    anchor: 'search',
  },
  {
    n: '02',
    hue: 'text-clay',
    title: { en: 'Learn', nb: 'Lær' },
    body: {
      en: 'Replace the hand-written evaluation with a small neural network trained on the engine’s own games. Each net plays better games, which train the next one.',
      nb: 'Bytt ut den håndskrevne evalueringen med et lite nevralt nettverk trent på motorens egne partier. Hvert nett spiller bedre partier, som trener det neste.',
    },
    anchor: 'training',
  },
  {
    n: '03',
    hue: 'text-pine',
    title: { en: 'Measure', nb: 'Mål' },
    body: {
      en: 'Nothing is kept on a hunch. Every change plays the previous version until a statistical test says whether it helped — usually hundreds or thousands of games.',
      nb: 'Ingenting beholdes på magefølelse. Hver endring spiller mot forrige versjon til en statistisk test sier om den hjalp — som regel hundrevis eller tusenvis av partier.',
    },
    anchor: 'testing',
  },
]

const fmt = (n: number) => n.toLocaleString(lang() === 'en' ? 'en-GB' : 'nb-NO')
</script>

<template>
  <div>
    <!-- ── Intro + board ──────────────────────────────────────────────── -->
    <section class="grid gap-12 border-b border-line py-12 md:grid-cols-12 md:py-16">
      <div class="md:col-span-6 lg:col-span-7">
        <p class="eyebrow">{{ tx({ en: 'What it is', nb: 'Hva det er' }) }}</p>
        <div class="prose-column mt-5 space-y-5">
          <p>
            {{
              tx({
                en: 'olteng is a chess engine: a program that, given a position, decides on a move. It is written from scratch, without borrowing code from existing engines, because the point is to understand every part of it.',
                nb: 'olteng er en sjakkmotor: et program som får en stilling og bestemmer seg for et trekk. Den er skrevet fra bunnen av, uten å låne kode fra eksisterende motorer, fordi poenget er å forstå hver del av den.',
              })
            }}
          </p>
          <p>
            {{
              tx({
                en: 'The same C++ source is compiled twice. Once as a desktop program that plays matches against older versions of itself, and once as WebAssembly that runs right here in your browser — so you can play it without a server behind the page.',
                nb: 'Den samme C++-koden kompileres to ganger. Én gang som et program for skrivebordet som spiller matcher mot eldre versjoner av seg selv, og én gang som WebAssembly som kjører rett her i nettleseren din — så du kan spille mot den uten en server bak siden.',
              })
            }}
          </p>
          <p>
            {{
              tx({
                en: 'The goal is a rating above 2000. The road there is mapped out on the progress page, and each step is only kept if a match proves it made the engine stronger.',
                nb: 'Målet er en rating over 2000. Veien dit er tegnet opp på fremgangssiden, og hvert steg får bare bli hvis en match beviser at motoren ble sterkere.',
              })
            }}
          </p>
        </div>

        <div class="mt-9 flex flex-wrap gap-3">
          <RouterLink :to="{ name: 'chess-play' }" class="btn btn-solid">
            {{ tx({ en: 'Play against it', nb: 'Spill mot den' }) }} →
          </RouterLink>
          <RouterLink :to="{ name: 'chess-docs' }" class="btn btn-outline">
            {{ tx({ en: 'How it works', nb: 'Slik virker den' }) }}
          </RouterLink>
        </div>
      </div>

      <figure class="md:col-span-6 lg:col-span-5">
        <div class="mx-auto max-w-md">
          <ChessBoard :fen="KIWIPETE" label="Kiwipete" />
        </div>
        <figcaption class="mx-auto mt-4 max-w-md text-[0.8125rem] leading-relaxed text-faint">
          {{
            tx({
              en: `“Kiwipete”, the position engine authors use to catch move-generation bugs: castling both ways, pins, en passant and promotions all at once. Four moves deep there are ${fmt(4_085_603)} positions — olteng finds exactly that many.`,
              nb: `«Kiwipete», stillingen motorskrivere bruker for å finne feil i trekkgenereringen: rokade begge veier, binding, en passant og forvandling på en gang. Fire trekk dypt finnes det ${fmt(4_085_603)} stillinger — olteng finner nøyaktig så mange.`,
            })
          }}
        </figcaption>
      </figure>
    </section>

    <!-- ── Facts ──────────────────────────────────────────────────────── -->
    <section class="border-b border-line py-8">
      <dl class="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
        <div v-for="fact in facts" :key="fact.label.en">
          <dt class="eyebrow">{{ tx(fact.label) }}</dt>
          <dd class="mt-2 font-display text-lg font-medium leading-snug text-ink">
            {{ tx(fact.value) }}
          </dd>
        </div>
      </dl>
    </section>

    <!-- ── Three loops ────────────────────────────────────────────────── -->
    <section class="border-b border-line py-12 md:py-16">
      <p class="eyebrow">{{ tx({ en: 'Three loops', nb: 'Tre sløyfer' }) }}</p>
      <h2 class="mt-4 max-w-2xl font-display text-title font-medium text-ink">
        {{ tx({ en: 'Search, learn, measure — and repeat', nb: 'Søk, lær, mål — og gjenta' }) }}
      </h2>
      <div class="mt-10 grid gap-10 md:grid-cols-3">
        <article v-for="loop in loops" :key="loop.n" class="border-t border-line pt-6">
          <span class="font-display text-4xl font-medium leading-none" :class="loop.hue">
            {{ loop.n }}
          </span>
          <h3 class="mt-4 font-display text-2xl font-medium text-ink">{{ tx(loop.title) }}</h3>
          <p class="mt-3 text-[0.9375rem] leading-relaxed text-muted">{{ tx(loop.body) }}</p>
          <RouterLink
            :to="{ name: 'chess-docs', hash: `#${loop.anchor}` }"
            class="mt-4 inline-block font-mono text-[0.75rem] uppercase tracking-[0.12em] text-faint transition-colors hover:text-accent"
          >
            {{ tx({ en: 'Read more', nb: 'Les mer' }) }} →
          </RouterLink>
        </article>
      </div>
    </section>

    <!-- ── Where it stands ────────────────────────────────────────────── -->
    <section class="grid gap-10 py-12 md:grid-cols-12 md:py-16">
      <div class="md:col-span-5">
        <p class="eyebrow">{{ tx({ en: 'Where it stands', nb: 'Hvor den står' }) }}</p>
        <p
          class="mt-4 font-display text-[clamp(3rem,8vw,4.5rem)] font-medium leading-none text-ochre"
        >
          {{ done }}<span class="text-faint">/{{ allSteps.length }}</span>
        </p>
        <p class="mt-3 text-[0.9375rem] text-muted">
          {{
            tx({
              en: `steps on the roadmap done · ${sprtHistory.length} strength tests logged · engine ${currentEngine.version} live on this page`,
              nb: `steg i veikartet ferdig · ${sprtHistory.length} styrketester logget · motor ${currentEngine.version} på denne siden`,
            })
          }}
        </p>
        <div class="mt-5 flex h-1.5 w-full gap-0.5" aria-hidden="true">
          <span
            v-for="step in allSteps"
            :key="step.id"
            class="flex-1"
            :class="
              step.status === 'done'
                ? 'bg-ochre'
                : step.status === 'active'
                  ? 'animate-pulse-dot bg-ochre/50'
                  : 'bg-raised'
            "
          />
        </div>
      </div>

      <div class="md:col-span-7">
        <ul>
          <li v-if="active" class="flex gap-5 border-t border-line py-4">
            <span
              class="w-24 shrink-0 font-mono text-[0.688rem] uppercase tracking-[0.14em] text-ochre"
            >
              {{ tx({ en: 'Now', nb: 'Nå' }) }}
            </span>
            <div>
              <p class="font-display text-lg font-medium text-ink">{{ tx(active.title) }}</p>
              <p class="mt-1 text-[0.9375rem] text-muted">{{ tx(active.why) }}</p>
            </div>
          </li>
          <li v-for="step in next" :key="step.id" class="flex gap-5 border-t border-line py-4">
            <span
              class="w-24 shrink-0 font-mono text-[0.688rem] uppercase tracking-[0.14em] text-faint"
            >
              {{ tx({ en: 'Next', nb: 'Deretter' }) }}
            </span>
            <div>
              <p class="font-display text-lg font-medium text-ink">{{ tx(step.title) }}</p>
              <p class="mt-1 text-[0.9375rem] text-muted">{{ tx(step.why) }}</p>
            </div>
          </li>
        </ul>
        <RouterLink
          :to="{ name: 'chess-progress' }"
          class="link mt-6 font-mono text-[0.75rem] uppercase tracking-[0.12em]"
        >
          {{ tx({ en: 'Full roadmap and test log', nb: 'Hele veikartet og testloggen' }) }} →
        </RouterLink>
      </div>
    </section>
  </div>
</template>
