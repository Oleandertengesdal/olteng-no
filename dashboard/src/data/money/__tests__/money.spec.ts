import { describe, it, expect } from 'vitest'
import {
  RATES,
  calculate,
  defaultRates,
  headroom,
  homeVersusAway,
  incomeWhereGrantIsGone,
  limitFor,
  ratesForYear,
  type LoanInput,
} from '../lanekassen.ts'
import {
  balances,
  decodeState,
  encodeState,
  formatOre as formatKronerOre,
  parseKroner,
  settle,
  sumsToZero,
  total,
  type Expense,
  type Person,
} from '../split.ts'
import {
  ZONES,
  bars,
  currentPrice,
  isZoneId,
  osloDate,
  parsePrices,
  priceUrl,
  summarise,
  withVat,
  zoneById,
} from '../power.ts'

/* ══ Lånekassen ═══════════════════════════════════════════════════════════ */

const base: LoanInput = {
  rates: defaultRates(),
  livesAtHome: false,
  creditsPassed: 60,
  completedDegree: false,
  income: 0,
  fullYearSupport: true,
}

describe('satsene', () => {
  it('har 2026–2027 øverst', () => {
    expect(defaultRates().year).toBe('2026–2027')
  })

  it('stemmer med de vedtatte økningene', () => {
    // Støttesatsene opp 2,1 %, inntektsgrensene opp 4,5 %. Begge tallene skal
    // kunne regnes ut fra fjorårets, ellers er ett av dem skrevet feil.
    const now = ratesForYear('2026–2027')
    const before = ratesForYear('2025–2026')

    expect(now.basicLoanPerYear / before.basicLoanPerYear).toBeCloseTo(1.021, 3)
    expect(now.incomeLimit).toBe(Math.round(before.incomeLimit * 1.045))
    expect(now.incomeLimitShortYear).toBe(Math.round(before.incomeLimitShortYear * 1.045))
  })

  it('har kildelenke på hvert år', () => {
    for (const set of RATES) {
      expect(set.source.startsWith('https://lanekassen.no/'), set.year).toBe(true)
    }
  })

  it('har 40 prosent samlet omgjøring', () => {
    for (const set of RATES) {
      expect(set.creditShare + set.degreeShare, set.year).toBeCloseTo(0.4, 10)
    }
  })
})

describe('calculate', () => {
  it('gir 15 prosent for et fullt studieår uten grad', () => {
    const result = calculate(base)
    expect(result.grant).toBeCloseTo(base.rates.basicLoanPerYear * 0.15, 6)
    expect(result.grantShare).toBeCloseTo(0.15, 6)
  })

  it('gir 40 prosent når graden er fullført', () => {
    const result = calculate({ ...base, completedDegree: true })
    expect(result.grantShare).toBeCloseTo(0.4, 6)
  })

  it('gjør omgjøringen forholdsmessig etter studiepoeng', () => {
    // 45 av 60 poeng gir tre firedeler av de 15 prosentene.
    const result = calculate({ ...base, creditsPassed: 45 })
    expect(result.creditProgress).toBeCloseTo(0.75, 6)
    expect(result.grantShare).toBeCloseTo(0.15 * 0.75, 6)
  })

  it('gir ingenting til den som bor hjemme hos foreldrene', () => {
    const result = calculate({ ...base, livesAtHome: true, completedDegree: true })
    expect(result.grant).toBe(0)
    expect(result.remainingLoan).toBe(base.rates.basicLoanPerYear)
  })

  it('lar ikke flere studiepoeng enn et fullt år telle mer', () => {
    expect(calculate({ ...base, creditsPassed: 90 }).grantShare).toBeCloseTo(0.15, 6)
  })

  it('trekker fra stipendet over fribeløpet, ikke fra lånet', () => {
    const overBy = 100_000
    const result = calculate({ ...base, income: base.rates.incomeLimit + overBy })
    expect(result.incomeCut).toBeCloseTo(overBy * base.rates.incomeReduction, 6)
    expect(result.paidOut).toBe(base.rates.basicLoanPerYear)
  })

  it('lar aldri trekket bli større enn stipendet', () => {
    // Man skylder ikke Lånekassen penger for å ha jobbet.
    const result = calculate({ ...base, income: 5_000_000 })
    expect(result.grant).toBe(0)
    expect(result.incomeCut).toBeLessThanOrEqual(base.rates.basicLoanPerYear * 0.15)
  })

  it('bruker den høye grensa for den som har støtte i under åtte måneder', () => {
    const short = calculate({ ...base, fullYearSupport: false, income: 300_000 })
    expect(short.incomeLimit).toBe(base.rates.incomeLimitShortYear)
    expect(short.incomeCut).toBe(0)
  })

  it('fordeler utbetalingen over elleve måneder', () => {
    expect(calculate(base).perMonth).toBeCloseTo(base.rates.basicLoanPerYear / 11, 6)
  })
})

describe('incomeWhereGrantIsGone', () => {
  it('finner inntekten der hele stipendet er spist opp', () => {
    const point = incomeWhereGrantIsGone(base)!
    expect(calculate({ ...base, income: point }).grant).toBeCloseTo(0, 6)
  })

  it('svarer null når det ikke er noe stipend å miste', () => {
    expect(incomeWhereGrantIsGone({ ...base, livesAtHome: true })).toBeNull()
  })
})

describe('homeVersusAway', () => {
  it('viser hva det koster å bo hjemme', () => {
    expect(homeVersusAway({ ...base, completedDegree: true })).toBeCloseTo(
      base.rates.basicLoanPerYear * 0.4,
      6,
    )
  })
})

describe('headroom', () => {
  const rates = defaultRates()

  it('regner ut hvor mye som er igjen av fribeløpet', () => {
    const result = headroom({
      rates,
      fullYearSupport: true,
      earnedSoFar: 100_000,
      monthlyIncome: 0,
      monthsLeft: 5,
    })
    expect(result.remaining).toBe(rates.incomeLimit - 100_000)
    expect(result.limit).toBe(rates.incomeLimit)
  })

  it('anslår når grensa nås med dagens inntekt', () => {
    const result = headroom({
      rates,
      fullYearSupport: true,
      earnedSoFar: rates.incomeLimit - 30_000,
      monthlyIncome: 10_000,
      monthsLeft: 6,
    })
    expect(result.monthsUntilLimit).toBe(3)
    expect(result.projectedExcess).toBe(30_000)
    expect(result.projectedCost).toBeCloseTo(30_000 * rates.incomeReduction, 6)
  })

  it('svarer null måneder når grensa allerede er passert', () => {
    const result = headroom({
      rates,
      fullYearSupport: true,
      earnedSoFar: rates.incomeLimit + 1,
      monthlyIncome: 5_000,
      monthsLeft: 3,
    })
    expect(result.monthsUntilLimit).toBe(0)
    expect(result.remaining).toBeLessThan(0)
  })

  it('svarer null — altså «aldri» — uten inntekt framover', () => {
    const result = headroom({
      rates,
      fullYearSupport: true,
      earnedSoFar: 10_000,
      monthlyIncome: 0,
      monthsLeft: 6,
    })
    expect(result.monthsUntilLimit).toBeNull()
    expect(result.projectedExcess).toBe(0)
  })
})

describe('limitFor', () => {
  it('velger grense etter hvor mange måneder man har støtte', () => {
    const rates = defaultRates()
    expect(limitFor(rates, true)).toBe(rates.incomeLimit)
    expect(limitFor(rates, false)).toBe(rates.incomeLimitShortYear)
  })
})

/* ══ Spleis ═══════════════════════════════════════════════════════════════ */

const people: Person[] = [
  { id: 'a', name: 'Ada' },
  { id: 'b', name: 'Bo' },
  { id: 'c', name: 'Cato' },
]

const expense = (id: string, paidBy: string, kr: number, sharedBy: string[] = []): Expense => ({
  id,
  what: id,
  paidBy,
  amountOre: kr * 100,
  sharedBy,
})

describe('balances', () => {
  it('deler en utgift likt på alle når ingen er valgt', () => {
    const result = balances(people, [expense('handel', 'a', 300)])
    expect(result).toEqual([
      { personId: 'a', netOre: 20_000 },
      { personId: 'b', netOre: -10_000 },
      { personId: 'c', netOre: -10_000 },
    ])
  })

  it('deler bare på dem som var med', () => {
    const result = balances(people, [expense('taxi', 'a', 200, ['a', 'b'])])
    expect(result.find((b) => b.personId === 'c')!.netOre).toBe(0)
  })

  it('lar ikke restøre forsvinne', () => {
    // Tre personer som deler én krone: 34, 33, 33 — ikke 33 hver, som ville
    // gitt et oppgjør som mangler ett øre og aldri går opp.
    const result = balances(people, [{ id: 'x', what: 'x', paidBy: 'a', amountOre: 100, sharedBy: [] }])
    expect(sumsToZero(result)).toBe(true)
  })

  it('går alltid opp i null', () => {
    const result = balances(people, [
      expense('a1', 'a', 137.5),
      expense('b1', 'b', 64.33),
      expense('c1', 'c', 999.99, ['a', 'c']),
    ])
    expect(sumsToZero(result)).toBe(true)
  })

  it('hopper over utgifter fra noen som ikke er i gruppa', () => {
    const result = balances(people, [expense('x', 'ukjent', 100)])
    expect(result.every((b) => b.netOre === 0)).toBe(true)
  })
})

describe('settle', () => {
  it('gjør en enkel gjeld opp med én overføring', () => {
    // Ada har 100 til gode, Bo skylder 100, Cato går i null. Svaret er én
    // overføring, ikke tre.
    const transfers = settle([
      { personId: 'a', netOre: 10_000 },
      { personId: 'b', netOre: -10_000 },
      { personId: 'c', netOre: 0 },
    ])
    expect(transfers).toEqual([{ from: 'b', to: 'a', amountOre: 10_000 }])
  })

  it('bruker færre overføringer enn alle-mot-alle', () => {
    const list = balances(people, [expense('a1', 'a', 300), expense('b1', 'b', 300)])
    const transfers = settle(list)
    // To som har til gode og én som skylder gir høyst to overføringer.
    expect(transfers.length).toBeLessThanOrEqual(2)
  })

  it('får oppgjøret til å gå opp', () => {
    const list = balances(people, [
      expense('a1', 'a', 512.4),
      expense('b1', 'b', 88.1),
      expense('c1', 'c', 240, ['b', 'c']),
    ])
    const transfers = settle(list)

    const after = new Map(list.map((b) => [b.personId, b.netOre]))
    for (const transfer of transfers) {
      after.set(transfer.from, after.get(transfer.from)! + transfer.amountOre)
      after.set(transfer.to, after.get(transfer.to)! - transfer.amountOre)
    }
    expect([...after.values()].every((value) => value === 0)).toBe(true)
  })

  it('gir ingen overføringer når alt allerede er i null', () => {
    expect(settle([{ personId: 'a', netOre: 0 }])).toEqual([])
  })
})

describe('kroner og øre', () => {
  it('leser komma, punktum og mellomrom', () => {
    expect(parseKroner('340,50')).toBe(34_050)
    expect(parseKroner('340.50')).toBe(34_050)
    expect(parseKroner('1 200')).toBe(120_000)
  })

  it('avviser det som ikke er et beløp', () => {
    expect(parseKroner('')).toBeNull()
    expect(parseKroner('mye')).toBeNull()
    expect(parseKroner('-50')).toBeNull()
  })

  it('viser hele kroner uten desimaler', () => {
    expect(formatKronerOre(34_000, 'nb-NO')).toBe('340')
    expect(formatKronerOre(34_050, 'nb-NO')).toBe('340,50')
  })
})

describe('total', () => {
  it('summerer utgiftene', () => {
    expect(total([expense('a', 'a', 100), expense('b', 'b', 50)])).toBe(15_000)
  })
})

describe('delbar lenke', () => {
  it('koder og leser tilbake en spleis', () => {
    const state = {
      people,
      expenses: [expense('handel', 'a', 300), expense('taxi', 'b', 200, ['a', 'b'])],
    }
    const decoded = decodeState(encodeState(state))!

    expect(decoded.people.map((p) => p.name)).toEqual(['Ada', 'Bo', 'Cato'])
    expect(decoded.expenses).toHaveLength(2)
    expect(decoded.expenses[0]!.amountOre).toBe(30_000)
    // Saldoene skal bli de samme, selv om id-ene er nye.
    expect(balances(decoded.people, decoded.expenses).map((b) => b.netOre)).toEqual(
      balances(state.people, state.expenses).map((b) => b.netOre),
    )
  })

  it('gir en lenke som tåler å bli limt inn i en melding', () => {
    const encoded = encodeState({ people, expenses: [expense('æøå', 'a', 100)] })
    expect(/^[A-Za-z0-9_-]+$/.test(encoded)).toBe(true)
  })

  it('svarer null på en ødelagt lenke', () => {
    expect(decodeState('dette er ikke base64!!!')).toBeNull()
    expect(decodeState('')).toBeNull()
  })
})

/* ══ Strømpris ════════════════════════════════════════════════════════════ */

const point = (hour: number, kr: number) => ({
  NOK_per_kWh: kr,
  EUR_per_kWh: kr / 11,
  EXR: 11,
  time_start: `2026-08-09T${String(hour).padStart(2, '0')}:00:00+02:00`,
  time_end: `2026-08-09T${String(hour + 1).padStart(2, '0')}:00:00+02:00`,
})

describe('prisområdene', () => {
  it('går nord til sør', () => {
    expect(ZONES.map((z) => z.id)).toEqual(['NO4', 'NO3', 'NO5', 'NO1', 'NO2'])
  })

  it('gir bare NO4 mva-fritak', () => {
    expect(ZONES.filter((z) => z.vatExempt).map((z) => z.id)).toEqual(['NO4'])
  })

  it('kjenner igjen gyldige soner', () => {
    expect(isZoneId('NO1')).toBe(true)
    expect(isZoneId('NO9')).toBe(false)
    expect(zoneById('NO2').city).toBe('Kristiansand')
    expect(zoneById('tull').id).toBe('NO1')
  })
})

describe('withVat', () => {
  it('legger til mva overalt unntatt i Nord-Norge', () => {
    expect(withVat(100, zoneById('NO1'))).toBeCloseTo(125, 6)
    expect(withVat(100, zoneById('NO4'))).toBe(100)
  })
})

describe('priceUrl', () => {
  it('bygger adressen slik API-et vil ha den', () => {
    expect(priceUrl('2026-08-09', 'NO1')).toBe(
      'https://www.hvakosterstrommen.no/api/v1/prices/2026/08-09_NO1.json',
    )
  })
})

describe('parsePrices', () => {
  it('regner kroner om til øre', () => {
    const points = parsePrices([point(0, 0.4523)])!
    expect(points[0]!.oreExVat).toBeCloseTo(45.23, 6)
  })

  it('antar ikke 24 timer', () => {
    // Ved overgang til sommertid har døgnet 23 timer.
    const short = Array.from({ length: 23 }, (_, i) => point(i, 0.5))
    expect(parsePrices(short)).toHaveLength(23)
  })

  it('svarer null når svaret ikke er priser', () => {
    expect(parsePrices(null)).toBeNull()
    expect(parsePrices({ error: 'not found' })).toBeNull()
    expect(parsePrices([])).toBeNull()
  })

  it('hopper over punkter uten pris', () => {
    const points = parsePrices([point(0, 0.5), { time_start: 'x' }, point(1, 0.6)])!
    expect(points).toHaveLength(2)
  })

  it('sorterer stigende etter tid', () => {
    const points = parsePrices([point(5, 0.5), point(1, 0.6)])!
    expect(points[0]!.start).toBeLessThan(points[1]!.start)
  })
})

describe('summarise', () => {
  const points = parsePrices([point(0, 0.2), point(1, 0.8), point(2, 0.5)])!

  it('finner billigste og dyreste time', () => {
    const summary = summarise(points)!
    expect(summary.min.hour).toBe(0)
    expect(summary.max.hour).toBe(1)
    expect(summary.average).toBeCloseTo(50, 6)
  })

  it('lister de billigste timene i stigende rekkefølge', () => {
    const summary = summarise(points, 2)!
    expect(summary.cheapest.map((p) => p.hour)).toEqual([0, 2])
  })

  it('rapporterer antall timer, ikke antatt 24', () => {
    expect(summarise(points)!.hours).toBe(3)
  })

  it('svarer null for en tom liste', () => {
    expect(summarise([])).toBeNull()
  })
})

describe('currentPrice', () => {
  it('finner punktet for inneværende norske time', () => {
    const points = parsePrices([point(9, 0.3), point(10, 0.4)])!
    // 10:30 norsk tid.
    const at = new Date('2026-08-09T10:30:00+02:00')
    expect(currentPrice(points, at)?.hour).toBe(10)
  })
})

describe('bars', () => {
  const points = parsePrices([point(0, 0.2), point(1, 0.8)])!

  it('begynner aksen på null', () => {
    // En strømprisgraf med avkuttet akse forstørrer fem øre til noe dramatisk.
    const result = bars(points, 100, 50, [], 0)
    expect(result[0]!.height / result[1]!.height).toBeCloseTo(0.25, 6)
  })

  it('markerer de billigste timene og timen vi er i', () => {
    const summary = summarise(points, 1)!
    const result = bars(points, 100, 50, summary.cheapest, 1)
    expect(result[0]!.cheap).toBe(true)
    expect(result[1]!.cheap).toBe(false)
    expect(result[1]!.now).toBe(true)
  })

  it('tegner ingen søyle for negativ pris framfor å gå under aksen', () => {
    const negative = parsePrices([point(0, -0.1), point(1, 0.5)])!
    expect(bars(negative, 100, 50, [], 0)[0]!.height).toBe(0)
  })
})

describe('osloDate', () => {
  it('gir den norske datoen uansett hvor leseren sitter', () => {
    // 23:30 UTC den 8. er allerede den 9. i Norge.
    expect(osloDate(new Date('2026-08-08T23:30:00Z'))).toBe('2026-08-09')
  })
})
