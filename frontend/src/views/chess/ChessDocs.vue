<script setup lang="ts">
import DocFigure from '@/components/chess/DocFigure.vue'
import { docSections } from '@/data/chess/docs'
import { repoUrl } from '@/data/chess/progress'
import { useTx } from '@/data/chess/text'

const { tx } = useTx()

const statusLabel = {
  built: { en: 'Built', nb: 'Bygget' },
  planned: { en: 'Planned', nb: 'Planlagt' },
}
</script>

<template>
  <div class="grid gap-10 py-12 md:py-16 lg:grid-cols-12 lg:gap-14">
    <!-- ── Table of contents ──────────────────────────────────────────── -->
    <nav class="lg:col-span-3" :aria-label="tx({ en: 'Contents', nb: 'Innhold' })">
      <div class="lg:sticky lg:top-28">
        <p class="eyebrow">{{ tx({ en: 'Contents', nb: 'Innhold' }) }}</p>
        <ol class="mt-4 space-y-0.5">
          <li v-for="(section, index) in docSections" :key="section.id">
            <a
              :href="`#${section.id}`"
              class="group flex items-baseline gap-3 py-1.5 text-[0.9375rem] text-muted transition-colors hover:text-ink"
            >
              <span
                class="w-5 shrink-0 font-mono text-[0.688rem] text-faint group-hover:text-ochre"
              >
                {{ String(index + 1).padStart(2, '0') }}
              </span>
              <span>{{ tx(section.title) }}</span>
            </a>
          </li>
        </ol>
        <a
          :href="repoUrl"
          target="_blank"
          rel="noopener"
          class="link mt-8 font-mono text-[0.75rem] uppercase tracking-[0.12em]"
        >
          {{ tx({ en: 'Read the code', nb: 'Les koden' }) }} ↗
        </a>
      </div>
    </nav>

    <!-- ── Sections ───────────────────────────────────────────────────── -->
    <div class="min-w-0 lg:col-span-9">
      <section
        v-for="(section, index) in docSections"
        :id="section.id"
        :key="section.id"
        class="scroll-mt-28 border-t border-line pb-14 pt-8 first:border-t-0 first:pt-0"
      >
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span class="font-mono text-[0.75rem] text-faint">
            {{ String(index + 1).padStart(2, '0') }}
          </span>
          <span
            class="rounded-sm border px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.14em]"
            :class="
              section.status === 'built' ? 'border-pine/40 text-pine' : 'border-clay/40 text-clay'
            "
          >
            {{ tx(statusLabel[section.status]) }}
          </span>
        </div>
        <h2 class="mt-3 font-display text-title font-medium text-ink">{{ tx(section.title) }}</h2>

        <div class="mt-6 space-y-6">
          <template v-for="(block, blockIndex) in section.blocks" :key="blockIndex">
            <p v-if="block.kind === 'p'" class="prose-column">{{ tx(block.text) }}</p>

            <ul v-else-if="block.kind === 'list'" class="max-w-prose space-y-3">
              <li
                v-for="(item, itemIndex) in block.items"
                :key="itemIndex"
                class="relative pl-6 text-[1.0625rem] leading-[1.7] text-muted"
              >
                <span class="absolute left-0 top-[0.8em] h-px w-3 bg-ochre" aria-hidden="true" />
                {{ tx(item) }}
              </li>
            </ul>

            <figure v-else-if="block.kind === 'code'" class="max-w-3xl">
              <pre
                class="overflow-x-auto rounded-sm border border-line bg-raised/60 px-5 py-4 font-mono text-[0.8125rem] leading-relaxed text-ink"
              ><code>{{ block.code }}</code></pre>
              <figcaption
                v-if="block.caption"
                class="mt-3 max-w-prose text-[0.8125rem] leading-relaxed text-faint"
              >
                {{ tx(block.caption) }}
              </figcaption>
            </figure>

            <figure v-else-if="block.kind === 'figure'" class="max-w-3xl">
              <div class="rounded-sm border border-line bg-surface p-4 sm:p-6">
                <DocFigure :figure="block.figure" />
              </div>
              <figcaption class="mt-3 max-w-prose text-[0.8125rem] leading-relaxed text-faint">
                {{ tx(block.caption) }}
              </figcaption>
            </figure>

            <figure v-else-if="block.kind === 'formula'" class="max-w-3xl">
              <p
                class="overflow-x-auto border-l-2 border-clay bg-raised/50 px-5 py-4 font-mono text-[0.9375rem] text-ink"
              >
                {{ block.tex }}
              </p>
              <figcaption class="mt-3 max-w-prose text-[0.8125rem] leading-relaxed text-faint">
                {{ tx(block.caption) }}
              </figcaption>
            </figure>

            <div v-else-if="block.kind === 'table'" class="max-w-3xl overflow-x-auto">
              <table class="w-full text-left text-[0.9375rem]">
                <thead>
                  <tr class="border-b border-ink/70">
                    <th
                      v-for="(cell, cellIndex) in block.head"
                      :key="cellIndex"
                      class="eyebrow py-2 pr-6 font-normal"
                    >
                      {{ tx(cell) }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in block.rows"
                    :key="rowIndex"
                    class="border-b border-line"
                  >
                    <td
                      v-for="(cell, cellIndex) in row"
                      :key="cellIndex"
                      class="py-2.5 pr-6 align-top"
                      :class="cellIndex === 0 ? 'text-ink' : 'text-muted'"
                    >
                      {{ tx(cell) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>
      </section>
    </div>
  </div>
</template>
