<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import { currentEngine, repoUrl } from '@/data/chess/progress'
import { ui, useTx } from '@/data/chess/text'

const { tx } = useTx()

const tabs = [
  { to: { name: 'chess' }, label: ui.tabs.overview, exact: true },
  { to: { name: 'chess-play' }, label: ui.tabs.play },
  { to: { name: 'chess-docs' }, label: ui.tabs.docs },
  { to: { name: 'chess-progress' }, label: ui.tabs.progress },
]
</script>

<template>
  <div class="shell pt-14 md:pt-20">
    <header class="border-b border-line">
      <span class="block h-1 w-16 bg-ochre" aria-hidden="true" />
      <div class="mt-6 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <p class="eyebrow text-ochre">{{ tx(ui.eyebrow) }}</p>
        <p class="font-mono text-[0.688rem] uppercase tracking-[0.14em] text-faint">
          {{ currentEngine.version }} ·
          <a :href="repoUrl" target="_blank" rel="noopener" class="link-quiet">
            {{ tx(ui.github) }} ↗
          </a>
        </p>
      </div>
      <h1 class="mt-4 font-display text-display font-medium text-ink">olteng</h1>
      <p class="prose-column mt-5 max-w-2xl">{{ tx(ui.tagline) }}</p>

      <nav
        class="-mb-px mt-10 flex gap-6 overflow-x-auto sm:gap-9"
        :aria-label="tx(ui.sectionLabel)"
      >
        <RouterLink
          v-for="tab in tabs"
          :key="tab.label.en"
          :to="tab.to"
          class="tab whitespace-nowrap border-b-2 border-transparent pb-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted transition-colors duration-200 hover:text-ink"
          :active-class="tab.exact ? '' : 'is-active'"
          :exact-active-class="'is-active'"
        >
          {{ tx(tab.label) }}
        </RouterLink>
      </nav>
    </header>

    <RouterView v-slot="{ Component }">
      <Transition
        mode="out-in"
        enter-active-class="transition-opacity duration-200 ease-out"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-100 ease-in"
        leave-to-class="opacity-0"
      >
        <component :is="Component" />
      </Transition>
    </RouterView>
  </div>
</template>

<style scoped>
.tab.is-active {
  color: rgb(var(--c-ink));
  border-color: rgb(var(--c-ochre));
}
</style>
