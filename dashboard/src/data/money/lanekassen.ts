/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  LÅNEKASSEN — hvor mye av basislånet blir stipend
 *
 *  ALLE SATSER STÅR SAMLET I `RATES` NEDENFOR, med årstall og kildelenke. De
 *  endres hvert eneste studieår, så det er den ene blokken som skal oppdateres
 *  — resten av koden trenger ikke røres. Står det feil tall der, er hele
 *  kalkulatoren feil, og en kalkulator med utdaterte tall er verre enn ingen
 *  kalkulator.
 *
 *  Reglene:
 *
 *    · Basislånet utbetales over elleve måneder, august til juni.
 *    · Inntil 40 % kan gjøres om til stipend, delt i to:
 *        15 % for beståtte studiepoeng, forholdsmessig etter hvor mange
 *        25 % når du fullfører en grad
 *    · Bor du hos foreldrene, får du ikke omgjøring i det hele tatt.
 *    · Tjener du over fribeløpet, reduseres stipendet — lånet består.
 *
 *  DETTE ER ET ANSLAG. Lånekassen har flere ordninger enn dette
 *  (forsørgerstipend, sykestipend, tilleggslån, utenlandsstudier), formue
 *  behovsprøves i tillegg til inntekt, og selve reduksjonssatsen er ikke
 *  publisert av Lånekassen på en side vi kan vise til — se `incomeReduction`.
 *  Kalkulatoren sier fra om dette i grensesnittet, ikke bare her.
 *
 *  Portert fra olteng.no, med satser for 2026–2027 lagt til.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface RateSet {
  /** Studieåret satsene gjelder for. */
  year: string
  /** Basislån for hele studieåret, i kroner. */
  basicLoanPerYear: number
  /** Antall måneder støtten utbetales over. */
  months: number
  /** Andel som gjøres om for beståtte studiepoeng. */
  creditShare: number
  /** Andel som gjøres om når en grad fullføres. */
  degreeShare: number
  /** Studiepoeng et fullt studieår normalt gir. */
  fullYearCredits: number
  /** Inntektsgrense for året, når man har støtte i åtte måneder eller mer. */
  incomeLimit: number
  /** Inntektsgrensen når man har støtte i sju måneder eller mindre. */
  incomeLimitShortYear: number
  /**
   * Andel av inntekt over grensa som trekkes fra stipendet.
   *
   * Dette tallet er det eneste i settet som ikke er hentet fra en publisert
   * sats. Lånekassen skriver at stipendet «reduseres gradvis» uten å oppgi
   * prosenten, og henviser til sin egen kalkulator. Fem prosent er den
   * etablerte antakelsen, og den er merket som anslag i grensesnittet.
   */
  incomeReduction: number
  /** Kalenderåret inntektsgrensen gjelder for. */
  incomeYear: number
  source: string
}

/**
 * Satsene. Nytt år legges øverst, og de gamle blir stående — da kan man
 * fortsatt regne på et tidligere studieår.
 */
export const RATES: RateSet[] = [
  {
    year: '2026–2027',
    // 166 859 × 1,021 = 170 361. Lånekassen oppgir 170 368.
    basicLoanPerYear: 170_368,
    months: 11,
    creditShare: 0.15,
    degreeShare: 0.25,
    fullYearCredits: 60,
    // 224 709 × 1,045 = 234 821. Stemmer på kronen.
    incomeLimit: 234_821,
    incomeLimitShortYear: 587_053,
    incomeReduction: 0.05,
    incomeYear: 2026,
    source: 'https://lanekassen.no/nb-NO/presse-og-samfunnskontakt/nyheter/forslag-til-statsbudsjett-for-2026/',
  },
  {
    year: '2025–2026',
    basicLoanPerYear: 166_859,
    months: 11,
    creditShare: 0.15,
    degreeShare: 0.25,
    fullYearCredits: 60,
    incomeLimit: 224_709,
    incomeLimitShortYear: 561_773,
    incomeReduction: 0.05,
    incomeYear: 2025,
    source:
      'https://lanekassen.no/nb-NO/presse-og-samfunnskontakt/nyheter/endringer-for-elever-og-studenter-for-studiearet-2025-2026/',
  },
]

export const defaultRates = (): RateSet => RATES[0]!

export const ratesForYear = (year: string): RateSet =>
  RATES.find((set) => set.year === year) ?? defaultRates()

/* ── Inndata ───────────────────────────────────────────────────────────────  */

export interface LoanInput {
  rates: RateSet
  /** Bor du hos foreldrene? Da faller omgjøringen bort. */
  livesAtHome: boolean
  /** Studiepoeng bestått i løpet av året. */
  creditsPassed: number
  /** Fullførte du en grad dette året? */
  completedDegree: boolean
  /** Brutto personinntekt i kalenderåret. */
  income: number
  /** Har du støtte i åtte måneder eller mer? Da gjelder den lave grensa. */
  fullYearSupport: boolean
}

export interface LoanResult {
  /** Utbetalt basislån for året. */
  paidOut: number
  /** Utbetaling per måned. */
  perMonth: number
  /** Omgjøring for beståtte studiepoeng. */
  creditGrant: number
  /** Omgjøring for fullført grad. */
  degreeGrant: number
  /** Trekk fordi inntekten er over fribeløpet. */
  incomeCut: number
  /** Stipend etter trekk. */
  grant: number
  /** Det som blir stående som gjeld. */
  remainingLoan: number
  /** Hvor stor andel av basislånet som ble stipend. */
  grantShare: number
  /** Andel av et fullt studieår du besto. */
  creditProgress: number
  /** Grensa som gjelder for dette året, gitt hvor mange måneder man har støtte. */
  incomeLimit: number
}

/** Grensa som gjelder, gitt hvor lenge man har hatt støtte i kalenderåret. */
export const limitFor = (rates: RateSet, fullYearSupport: boolean): number =>
  fullYearSupport ? rates.incomeLimit : rates.incomeLimitShortYear

/**
 * Omgjøringen for studiepoeng er forholdsmessig: består du 45 av 60 poeng, får
 * du tre firedeler av de 15 prosentene. Gradsomgjøringen er derimot alt eller
 * ingenting — den utløses når graden er fullført.
 */
export const calculate = (input: LoanInput): LoanResult => {
  const { rates } = input

  const paidOut = rates.basicLoanPerYear
  const perMonth = paidOut / rates.months

  const creditProgress = Math.min(
    1,
    Math.max(0, input.creditsPassed) / Math.max(1, rates.fullYearCredits),
  )

  // Bor du hos foreldrene, faller hele omgjøringen bort.
  const eligible = !input.livesAtHome

  const creditGrant = eligible ? paidOut * rates.creditShare * creditProgress : 0
  const degreeGrant = eligible && input.completedDegree ? paidOut * rates.degreeShare : 0

  const grossGrant = creditGrant + degreeGrant

  // Over fribeløpet reduseres stipendet, ikke lånet. Trekket kan aldri bli
  // større enn stipendet — man skylder ikke Lånekassen penger for å ha jobbet.
  const incomeLimit = limitFor(rates, input.fullYearSupport)
  const excess = Math.max(0, input.income - incomeLimit)
  const incomeCut = Math.min(grossGrant, excess * rates.incomeReduction)

  const grant = Math.max(0, grossGrant - incomeCut)

  return {
    paidOut,
    perMonth,
    creditGrant,
    degreeGrant,
    incomeCut,
    grant,
    remainingLoan: paidOut - grant,
    grantShare: paidOut > 0 ? grant / paidOut : 0,
    creditProgress,
    incomeLimit,
  }
}

/** Inntekten der hele stipendet er spist opp av trekket. */
export const incomeWhereGrantIsGone = (input: LoanInput): number | null => {
  const withoutIncome = calculate({ ...input, income: 0 })
  if (withoutIncome.grant <= 0) return null
  return limitFor(input.rates, input.fullYearSupport) + withoutIncome.grant / input.rates.incomeReduction
}

/**
 * Hva skiller det å bo hjemme fra å bo borte?
 *
 * Dette er tallet folk faktisk er ute etter, og det er verdt å vise for seg.
 */
export const homeVersusAway = (input: LoanInput): number => {
  const away = calculate({ ...input, livesAtHome: false })
  const home = calculate({ ...input, livesAtHome: true })
  return away.grant - home.grant
}

/* ── Fribeløp-teller ───────────────────────────────────────────────────────
   Det andre spørsmålet: hvor mye kan jeg tjene resten av året før stipendet
   begynner å bli mindre. Her er grensa den eneste satsen som brukes, og den
   er verifisert — så dette svaret er sikrere enn selve stipendberegningen.   */

export interface HeadroomInput {
  rates: RateSet
  fullYearSupport: boolean
  /** Inntekt så langt i kalenderåret. */
  earnedSoFar: number
  /** Hva du tjener i måneden framover. Null hvis du ikke vet. */
  monthlyIncome: number
  /** Måneder igjen av kalenderåret. */
  monthsLeft: number
}

export interface Headroom {
  limit: number
  /** Igjen av fribeløpet. Negativt tall betyr at grensa er passert. */
  remaining: number
  /** Måneder til grensa nås med dagens inntekt, eller null når den aldri nås. */
  monthsUntilLimit: number | null
  /** Anslått inntekt ved årets slutt. */
  projected: number
  /** Anslått overskridelse ved årets slutt. */
  projectedExcess: number
  /** Hva overskridelsen koster i stipend, med anslått reduksjonssats. */
  projectedCost: number
}

export const headroom = (input: HeadroomInput): Headroom => {
  const limit = limitFor(input.rates, input.fullYearSupport)
  const remaining = limit - input.earnedSoFar

  const monthly = Math.max(0, input.monthlyIncome)
  const months = Math.max(0, input.monthsLeft)

  const projected = input.earnedSoFar + monthly * months
  const projectedExcess = Math.max(0, projected - limit)

  // Aldri null måneder når grensa allerede er passert — da er svaret null,
  // ikke «uendelig».
  const monthsUntilLimit =
    remaining <= 0 ? 0 : monthly <= 0 ? null : Math.floor(remaining / monthly)

  return {
    limit,
    remaining,
    monthsUntilLimit,
    projected,
    projectedExcess,
    projectedCost: projectedExcess * input.rates.incomeReduction,
  }
}

/* ── Formatering ───────────────────────────────────────────────────────────  */

export const formatKr = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(value))

export const formatPercent = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value * 100)
