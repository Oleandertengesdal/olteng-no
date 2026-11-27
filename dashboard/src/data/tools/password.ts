/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  PASSORDGENERATOR
 *
 *  To ting det er lett å gjøre feil, og som begge er gjort riktig her:
 *
 *  1. Tilfeldigheten. Math.random er ikke kryptografisk og skal aldri brukes
 *     til et passord. crypto.getRandomValues er det, og den finnes i alle
 *     nettlesere.
 *
 *  2. Skjevheten. `random % alphabet.length` gir de første tegnene i alfabetet
 *     litt høyere sannsynlighet, fordi 256 sjelden går opp i alfabetstørrelsen.
 *     Skjevheten er liten, men den er målbar, og den betyr at entropien man
 *     oppgir er litt for høy. Løsningen er å forkaste verdier som havner i den
 *     ujevne enden og trekke på nytt.
 *
 *  Om entropitallet: det forutsetter at angriperen kjenner metoden — altså
 *  hvilket alfabet og hvilken lengde som ble brukt — og bare mangler
 *  tilfeldigheten. Det er den riktige antakelsen, og den gjør tallet lavere
 *  enn de fleste «passordstyrke»-målere viser. Grensesnittet forklarer det.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface Alphabet {
  id: 'lower' | 'upper' | 'digits' | 'symbols'
  chars: string
}

/**
 * Ingen l, I, 1, O eller 0 i standardsettet.
 *
 * Et passord man skal skrive av fra en skjerm er et passord man skriver feil,
 * og de fem tegnene er forskjellen på å klare det og ikke. Det koster litt
 * entropi per tegn, og det tas med i regnestykket — vi later ikke som settet
 * er større enn det er.
 */
export const ALPHABETS: Record<Alphabet['id'], string> = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '23456789',
  symbols: '!#$%&()*+-:;=?@[]^_{|}~',
}

export interface PasswordOptions {
  length: number
  lower: boolean
  upper: boolean
  digits: boolean
  symbols: boolean
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
}

export const alphabetFor = (options: PasswordOptions): string =>
  [
    options.lower ? ALPHABETS.lower : '',
    options.upper ? ALPHABETS.upper : '',
    options.digits ? ALPHABETS.digits : '',
    options.symbols ? ALPHABETS.symbols : '',
  ].join('')

/**
 * Et jevnt fordelt tall under `max`, uten skjevhet.
 *
 * Avviser verdier over den største hele multiplumet av `max` som får plass i
 * 256, og trekker på nytt. Andelen som forkastes er alltid under halvparten,
 * så løkka stopper.
 */
const uniformByte = (max: number, bytes: Uint8Array, cursor: { i: number }): number => {
  const limit = Math.floor(256 / max) * max
  for (;;) {
    if (cursor.i >= bytes.length) {
      crypto.getRandomValues(bytes)
      cursor.i = 0
    }
    const value = bytes[cursor.i]!
    cursor.i += 1
    if (value < limit) return value % max
  }
}

export const generate = (options: PasswordOptions): string => {
  const alphabet = alphabetFor(options)
  if (alphabet.length === 0 || options.length <= 0) return ''

  // Hent litt ekstra i én runde, slik at forkastede byter sjelden koster en
  // ny forespørsel til tilfeldighetskilden.
  const bytes = new Uint8Array(Math.max(32, options.length * 2))
  crypto.getRandomValues(bytes)
  const cursor = { i: 0 }

  let password = ''
  for (let i = 0; i < options.length; i += 1) {
    password += alphabet[uniformByte(alphabet.length, bytes, cursor)]
  }
  return password
}

/* ── Entropi ───────────────────────────────────────────────────────────────  */

/** Biter entropi: lengde ganger toerlogaritmen av alfabetstørrelsen. */
export const entropyBits = (options: PasswordOptions): number => {
  const size = alphabetFor(options).length
  if (size <= 1 || options.length <= 0) return 0
  return options.length * Math.log2(size)
}

export type Strength = 'weak' | 'fair' | 'strong' | 'excessive'

/**
 * Terskler, med begrunnelse.
 *
 * Under 60 biter er innenfor rekkevidde for noen som har fått tak i en
 * passordbase og gjetter offline. 80 biter holder mot det. Over 128 biter er
 * mer enn nøkkelen som beskytter forbindelsen passordet sendes over, og da er
 * det ikke passordet som er det svake leddet lenger.
 */
export const strengthOf = (bits: number): Strength => {
  if (bits < 60) return 'weak'
  if (bits < 80) return 'fair'
  if (bits <= 128) return 'strong'
  return 'excessive'
}

/**
 * Hvor lang tid gjetting tar, som en størrelsesorden.
 *
 * Antar hundre milliarder forsøk i sekundet, som er en rimelig antakelse for
 * en angriper med moderne maskinvare og en svak hashfunksjon. Tallet er en
 * størrelsesorden og ikke et anslag — derfor returneres eksponenten, og
 * grensesnittet skriver «år» med ett siffer og ikke to desimaler.
 */
export const secondsToGuess = (bits: number, guessesPerSecond = 1e11): number =>
  2 ** (bits - 1) / guessesPerSecond
