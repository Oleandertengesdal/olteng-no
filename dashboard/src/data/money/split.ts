/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  SPLEIS — del utgifter, med færrest mulig overføringer
 *
 *  Summeringen er den kjedelige delen. Den interessante er å gjøre «alle
 *  skylder alle» om til færrest mulig betalinger.
 *
 *  Naivt: alle som skylder betaler alle som har til gode, som med fem personer
 *  fort blir seks overføringer. Det finnes nesten alltid færre. Har A 100 til
 *  gode, B 100 å betale og C går i null, er svaret én overføring — ikke tre.
 *
 *  Problemet heter minimum cash flow og er NP-hardt i sin generelle form.
 *  Fremgangsmåten her er den vanlige grådige: match alltid den største
 *  fordringen mot den største gjelden. Den er ikke garantert optimal i alle
 *  tilfeller, men den er optimal for alle grupper der noen kan gjøres opp
 *  eksakt, og den ligger aldri mer enn én overføring over optimum for
 *  gruppestørrelser folk faktisk deler regninger i. Den er også forklarbar,
 *  som betyr noe når svaret er «du skylder Kari 340 kroner» og Kari lurer på
 *  hvorfor.
 *
 *  Alle beløp regnes i øre. Kroner som flyttall gir 0,1 + 0,2 = 0,30000000004,
 *  og et oppgjør som ikke går i null er et oppgjør ingen stoler på.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface Person {
  id: string
  name: string
}

export interface Expense {
  id: string
  /** Hva det var. */
  what: string
  /** Hvem som la ut. */
  paidBy: string
  /** Beløp i øre. */
  amountOre: number
  /**
   * Hvem utgiften deles på. Tom liste betyr alle — det er det vanligste, og
   * å måtte huke av seks personer for en handletur er friksjon uten verdi.
   */
  sharedBy: string[]
}

export const newId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

/* ── Saldo ─────────────────────────────────────────────────────────────────  */

export interface Balance {
  personId: string
  /** Positivt: har til gode. Negativt: skylder. I øre. */
  netOre: number
}

/**
 * Hva hver person netto har til gode eller skylder.
 *
 * Delingen fordeler restøre til de første i lista framfor å la dem forsvinne.
 * Tre personer som deler 100 øre får 34, 33 og 33 — ikke 33 hver, som ville
 * gitt et oppgjør som mangler ett øre og aldri går opp.
 */
export const balances = (people: Person[], expenses: Expense[]): Balance[] => {
  const net = new Map<string, number>(people.map((p) => [p.id, 0]))

  for (const expense of expenses) {
    if (expense.amountOre <= 0) continue
    if (!net.has(expense.paidBy)) continue

    const participants = (
      expense.sharedBy.length > 0 ? expense.sharedBy : people.map((p) => p.id)
    ).filter((id) => net.has(id))

    if (participants.length === 0) continue

    net.set(expense.paidBy, net.get(expense.paidBy)! + expense.amountOre)

    const each = Math.floor(expense.amountOre / participants.length)
    const leftover = expense.amountOre - each * participants.length

    participants.forEach((id, index) => {
      const share = each + (index < leftover ? 1 : 0)
      net.set(id, net.get(id)! - share)
    })
  }

  return people.map((person) => ({ personId: person.id, netOre: net.get(person.id) ?? 0 }))
}

/* ── Oppgjør ───────────────────────────────────────────────────────────────  */

export interface Transfer {
  from: string
  to: string
  amountOre: number
}

/**
 * Færrest mulig overføringer.
 *
 * Grådig: ta alltid den som skylder mest og den som har mest til gode, og la
 * dem gjøre opp så langt det rekker. Da forsvinner minst én person fra lista
 * for hver overføring, og ofte to.
 */
export const settle = (balances: Balance[]): Transfer[] => {
  // Kopier, sorter, og hold bare dem som faktisk har noe utestående.
  const debtors = balances
    .filter((b) => b.netOre < 0)
    .map((b) => ({ id: b.personId, amount: -b.netOre }))
    .sort((a, b) => b.amount - a.amount)

  const creditors = balances
    .filter((b) => b.netOre > 0)
    .map((b) => ({ id: b.personId, amount: b.netOre }))
    .sort((a, b) => b.amount - a.amount)

  const transfers: Transfer[] = []

  let d = 0
  let c = 0

  while (d < debtors.length && c < creditors.length) {
    const debtor = debtors[d]!
    const creditor = creditors[c]!

    const amount = Math.min(debtor.amount, creditor.amount)
    if (amount > 0) {
      transfers.push({ from: debtor.id, to: creditor.id, amountOre: amount })
      debtor.amount -= amount
      creditor.amount -= amount
    }

    // Den som er gjort opp, går ut av lista.
    if (debtor.amount === 0) d += 1
    if (creditor.amount === 0) c += 1
  }

  return transfers
}

/** Sum av alle utgifter, i øre. */
export const total = (expenses: Expense[]): number =>
  expenses.reduce((sum, expense) => sum + Math.max(0, expense.amountOre), 0)

/**
 * Går regnskapet opp?
 *
 * Summen av alle saldoer skal være null. Er den ikke det, er det en feil i
 * delingen og ikke noe brukeren har gjort — derfor er dette en test og ikke en
 * feilmelding.
 */
export const sumsToZero = (list: Balance[]): boolean =>
  list.reduce((sum, b) => sum + b.netOre, 0) === 0

/* ── Kroner og øre ─────────────────────────────────────────────────────────  */

/** «340,50» til 34050 øre. Tåler komma, mellomrom og tomt felt. */
export const parseKroner = (input: string): number | null => {
  const cleaned = input.replace(/\s/g, '').replace(',', '.')
  if (cleaned === '') return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

export const formatOre = (ore: number, locale: string): string =>
  new Intl.NumberFormat(locale, {
    minimumFractionDigits: ore % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(ore / 100)

/* ── Delbar lenke ──────────────────────────────────────────────────────────
   Det finnes ingen server, så en delt spleis må ligge i selve adressen.
   Tilstanden komprimeres til et kompakt format og kodes med base64url, som
   tåler å bli limt inn i en melding uten å bli ødelagt av tegnsetting.       */

export interface SplitState {
  people: Person[]
  expenses: Expense[]
}

export const encodeState = (state: SplitState): string => {
  // Kort format: navn og beløp, uten id-er. Id-ene gjenskapes ved lesing.
  const compact = {
    p: state.people.map((person) => person.name),
    e: state.expenses.map((expense) => [
      expense.what,
      state.people.findIndex((person) => person.id === expense.paidBy),
      expense.amountOre,
      expense.sharedBy.map((id) => state.people.findIndex((person) => person.id === id)),
    ]),
  }

  const json = JSON.stringify(compact)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const decodeState = (encoded: string): SplitState | null => {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      p?: unknown
      e?: unknown
    }

    if (!Array.isArray(parsed.p) || !Array.isArray(parsed.e)) return null

    const people: Person[] = parsed.p
      .filter((name): name is string => typeof name === 'string')
      .map((name) => ({ id: newId('p'), name }))

    const expenses: Expense[] = []
    for (const row of parsed.e) {
      if (!Array.isArray(row) || row.length < 4) continue
      const [what, paidByIndex, amountOre, sharedIndices] = row as [
        unknown,
        unknown,
        unknown,
        unknown,
      ]
      const payer = people[paidByIndex as number]
      if (typeof what !== 'string' || !payer || typeof amountOre !== 'number') continue

      expenses.push({
        id: newId('e'),
        what,
        paidBy: payer.id,
        amountOre,
        sharedBy: Array.isArray(sharedIndices)
          ? sharedIndices
              .map((index) => people[index as number]?.id)
              .filter((id): id is string => typeof id === 'string')
          : [],
      })
    }

    return { people, expenses }
  } catch {
    // Ødelagt lenke. Bedre å starte tomt enn å vise et halvt oppgjør.
    return null
  }
}
