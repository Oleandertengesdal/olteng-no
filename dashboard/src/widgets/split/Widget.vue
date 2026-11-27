<script setup lang="ts">
/**
 * Spleis.
 *
 * Summeringen er den kjedelige delen. Den interessante er å gjøre «alle
 * skylder alle» om til færrest mulig betalinger — se data/money/split.ts.
 *
 * Delingen skjer med en lenke som koder hele spleisen i adressen, fordi det
 * ikke finnes noen server å legge den på. Det er også hele grunnen til at
 * formatet er så kompakt som det er.
 */

import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/AppIcon.vue'
import WidgetState from '@/components/WidgetState.vue'
import { useWidgetSettings } from '../useWidgetSettings.ts'
import type { WidgetProps } from '../types.ts'
import {
  balances,
  decodeState,
  encodeState,
  formatOre,
  newId,
  parseKroner,
  settle,
  total,
  type Expense,
  type Person,
} from '@/data/money/split.ts'

const props = defineProps<WidgetProps>()
const { t, locale } = useI18n()
const intlLocale = computed(() => (locale.value === 'nb' ? 'nb-NO' : 'en-GB'))

interface SplitSettings {
  people: Person[]
  expenses: Expense[]
}

const DEFAULTS: SplitSettings = { people: [], expenses: [] }

const isSplitSettings = (value: unknown): value is SplitSettings => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  const people = s.people
  const expenses = s.expenses
  return (
    Array.isArray(people) &&
    people.every((p) => typeof p?.id === 'string' && typeof p?.name === 'string') &&
    Array.isArray(expenses) &&
    expenses.every(
      (e) =>
        typeof e?.id === 'string' &&
        typeof e?.what === 'string' &&
        typeof e?.paidBy === 'string' &&
        typeof e?.amountOre === 'number' &&
        Array.isArray(e?.sharedBy),
    )
  )
}

const settings = useWidgetSettings<SplitSettings>(props.instanceId, DEFAULTS, isSplitSettings)

/* ── Avledet ───────────────────────────────────────────────────────────────  */

const nameOf = (id: string) =>
  settings.value.people.find((person) => person.id === id)?.name ?? '?'

const sums = computed(() => balances(settings.value.people, settings.value.expenses))
const transfers = computed(() => settle(sums.value))
const sum = computed(() => total(settings.value.expenses))

/* ── Legge til ─────────────────────────────────────────────────────────────  */

const newName = ref('')
const what = ref('')
const amount = ref('')
const paidBy = ref('')

const addPerson = () => {
  const name = newName.value.trim()
  if (name === '') return
  const person = { id: newId('p'), name }
  settings.value = { ...settings.value, people: [...settings.value.people, person] }
  if (paidBy.value === '') paidBy.value = person.id
  newName.value = ''
}

const removePerson = (id: string) => {
  settings.value = {
    people: settings.value.people.filter((person) => person.id !== id),
    // Utgifter lagt ut av den som fjernes gir ikke lenger mening.
    expenses: settings.value.expenses
      .filter((expense) => expense.paidBy !== id)
      .map((expense) => ({
        ...expense,
        sharedBy: expense.sharedBy.filter((personId) => personId !== id),
      })),
  }
  if (paidBy.value === id) paidBy.value = settings.value.people[0]?.id ?? ''
}

const canAdd = computed(
  () => what.value.trim() !== '' && parseKroner(amount.value) !== null && paidBy.value !== '',
)

const addExpense = () => {
  const ore = parseKroner(amount.value)
  if (!canAdd.value || ore === null) return

  settings.value = {
    ...settings.value,
    expenses: [
      ...settings.value.expenses,
      // Tom sharedBy betyr «alle», som er det vanligste. Å måtte huke av seks
      // personer for en handletur er friksjon uten verdi.
      { id: newId('e'), what: what.value.trim(), paidBy: paidBy.value, amountOre: ore, sharedBy: [] },
    ],
  }
  what.value = ''
  amount.value = ''
}

const removeExpense = (id: string) => {
  settings.value = {
    ...settings.value,
    expenses: settings.value.expenses.filter((expense) => expense.id !== id),
  }
}

/* ── Deling ────────────────────────────────────────────────────────────────  */

const copied = ref(false)

const share = async () => {
  const url = `${window.location.origin}/?spleis=${encodeState(settings.value)}`
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    // Utklippstavla krever tillatelse i noen nettlesere. Da får brukeren
    // lenken i et felt hen kan merke selv.
    window.prompt(t('split.copyManually'), url)
  }
}

const kr = (ore: number) => formatOre(ore, intlLocale.value)

/* ── Innkommende lenke ─────────────────────────────────────────────────────
   En delt spleis ligger i adressen. Den lastes ikke inn av seg selv: den ville
   overskrevet det brukeren allerede har uten å spørre, og en delt lenke kan
   komme fra hvem som helst. Derfor et tilbud, ikke en handling. */

const incoming = ref<SplitSettings | null>(null)

onMounted(() => {
  const encoded = new URLSearchParams(window.location.search).get('spleis')
  if (!encoded) return
  const decoded = decodeState(encoded)
  if (decoded && decoded.people.length > 0) incoming.value = decoded
})

const acceptIncoming = () => {
  if (incoming.value) settings.value = incoming.value
  dismissIncoming()
}

const dismissIncoming = () => {
  incoming.value = null
  // Fjern parameteren, slik at en oppdatering ikke spør på nytt.
  const url = new URL(window.location.href)
  url.searchParams.delete('spleis')
  window.history.replaceState({}, '', url)
}
</script>

<template>
  <div class="flex h-full flex-col overflow-auto">
    <WidgetState
      v-if="settings.people.length === 0"
      kind="empty"
      :title="t('split.empty')"
      :message="t('split.emptyNote')"
    />

    <div class="p-3">
      <!-- Noen har delt en spleis med deg. Et tilbud, ikke en handling. -->
      <div v-if="incoming" class="mb-3 border border-accent px-2.5 py-2">
        <p class="text-sm text-ink">
          {{ t('split.incoming', { people: incoming.people.length, expenses: incoming.expenses.length }) }}
        </p>
        <p class="mt-0.5 text-[0.7rem] leading-relaxed text-muted">{{ t('split.incomingNote') }}</p>
        <div class="mt-2 flex gap-2">
          <button type="button" class="btn btn-primary" @click="acceptIncoming">
            {{ t('split.incomingAccept') }}
          </button>
          <button type="button" class="btn" @click="dismissIncoming">
            {{ t('split.incomingDismiss') }}
          </button>
        </div>
      </div>

      <!-- Personer -->
      <div class="flex flex-wrap items-center gap-1.5">
        <span
          v-for="person in settings.people"
          :key="person.id"
          class="flex items-center gap-1 border border-line px-1.5 py-0.5 text-xs text-ink"
        >
          {{ person.name }}
          <button
            type="button"
            class="text-faint transition-colors duration-150 hover:text-critical"
            :aria-label="t('split.removePerson', { name: person.name })"
            @click="removePerson(person.id)"
          >
            <AppIcon name="close" :size="12" />
          </button>
        </span>

        <form class="flex items-center gap-1" @submit.prevent="addPerson">
          <input
            v-model="newName"
            type="text"
            :placeholder="t('split.namePlaceholder')"
            :aria-label="t('split.addPerson')"
            class="w-24 border border-line bg-paper px-1.5 py-0.5 text-xs text-ink placeholder:text-faint"
          />
          <button
            type="submit"
            class="text-faint transition-colors duration-150 hover:text-accent"
            :aria-label="t('split.addPerson')"
          >
            <AppIcon name="plus" :size="14" />
          </button>
        </form>
      </div>

      <!-- Ny utgift -->
      <form
        v-if="settings.people.length > 0"
        class="mt-3 flex flex-wrap items-end gap-1.5 border-t border-line pt-3"
        @submit.prevent="addExpense"
      >
        <input
          v-model="what"
          type="text"
          :placeholder="t('split.whatPlaceholder')"
          :aria-label="t('split.what')"
          class="min-w-0 flex-1 border border-line bg-paper px-2 py-1 text-sm text-ink placeholder:text-faint"
        />
        <input
          v-model="amount"
          type="text"
          inputmode="decimal"
          placeholder="340,50"
          :aria-label="t('split.amount')"
          class="tnum w-20 border border-line bg-paper px-2 py-1 font-mono text-sm text-ink placeholder:text-faint"
        />
        <select
          v-model="paidBy"
          :aria-label="t('split.paidBy')"
          class="w-24 border border-line bg-paper px-1 py-1 text-sm text-ink"
        >
          <option v-for="person in settings.people" :key="person.id" :value="person.id">
            {{ person.name }}
          </option>
        </select>
        <button type="submit" class="btn" :disabled="!canAdd">
          <AppIcon name="plus" :size="14" />
        </button>
      </form>

      <!-- Utgifter -->
      <ul v-if="settings.expenses.length > 0" role="list" class="mt-2 divide-y divide-line border border-line">
        <li v-for="expense in settings.expenses" :key="expense.id" class="flex items-baseline gap-2 px-2.5 py-1">
          <span class="min-w-0 flex-1 truncate text-sm text-ink">{{ expense.what }}</span>
          <span class="shrink-0 text-xs text-faint">{{ nameOf(expense.paidBy) }}</span>
          <span class="tnum shrink-0 font-mono text-sm text-ink">{{ kr(expense.amountOre) }}</span>
          <button
            type="button"
            class="shrink-0 text-faint transition-colors duration-150 hover:text-critical"
            :aria-label="t('split.removeExpense', { what: expense.what })"
            @click="removeExpense(expense.id)"
          >
            <AppIcon name="close" :size="12" />
          </button>
        </li>
      </ul>

      <!-- Oppgjøret -->
      <div v-if="transfers.length > 0" class="mt-3 border-t border-line pt-3">
        <div class="mb-1.5 flex items-baseline gap-2">
          <h3 class="eyebrow">{{ t('split.settlement') }}</h3>
          <span class="font-mono text-[0.65rem] text-faint">
            {{ t('split.transferCount', { count: transfers.length }) }}
          </span>
          <span class="tnum ml-auto font-mono text-[0.65rem] text-faint">
            {{ t('split.total', { amount: kr(sum) }) }}
          </span>
        </div>

        <ul role="list" class="divide-y divide-line border border-line">
          <li
            v-for="(transfer, index) in transfers"
            :key="index"
            class="flex items-baseline gap-2 px-2.5 py-1.5"
          >
            <span class="text-sm text-ink">{{ nameOf(transfer.from) }}</span>
            <AppIcon name="chevronRight" :size="13" class="shrink-0 text-faint" />
            <span class="text-sm text-ink">{{ nameOf(transfer.to) }}</span>
            <span class="tnum ml-auto font-display text-lg leading-none text-accent">
              {{ kr(transfer.amountOre) }}
            </span>
          </li>
        </ul>
      </div>

      <p
        v-else-if="settings.expenses.length > 0"
        class="mt-3 border-t border-line pt-3 text-sm text-positive"
      >
        {{ t('split.allSettled') }}
      </p>

      <div v-if="settings.people.length > 0" class="mt-3 border-t border-line pt-3">
        <button type="button" class="btn" @click="share">
          <AppIcon name="link" :size="14" />
          {{ copied ? t('split.copied') : t('split.share') }}
        </button>
        <p class="mt-1.5 text-[0.7rem] leading-relaxed text-muted">{{ t('split.shareNote') }}</p>
      </div>
    </div>
  </div>
</template>
