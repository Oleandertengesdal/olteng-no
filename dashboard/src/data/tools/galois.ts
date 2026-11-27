/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  GF(256) OG REED-SOLOMON
 *
 *  Dette er den interessante delen av en QR-kode, og grunnen til at den er
 *  skrevet her framfor hentet fra en pakke.
 *
 *  Reed-Solomon lar en kode leses selv om en fjerdedel av den er borte. Det
 *  virker fordi kodeordene ikke er tall, men elementer i et endelig legeme med
 *  256 elementer — GF(256). I et legeme kan man addere, subtrahere, multiplisere
 *  og dividere, og alt går opp. Poenget er at et polynom av grad n er entydig
 *  bestemt av n+1 punkter: legger man til flere punkter enn nødvendig, kan man
 *  regne seg tilbake til polynomet selv om noen av punktene er ødelagt.
 *
 *  Addisjon i GF(256) er XOR. Det er ikke en snarvei — det *er* addisjonen,
 *  fordi hvert element er et polynom over GF(2) der koeffisientene regnes
 *  modulo 2. Derfor er addisjon og subtraksjon den samme operasjonen, som er
 *  hvorfor koden under aldri trekker fra.
 *
 *  Multiplikasjon gjøres med logaritmetabeller: a·b = antilog(log a + log b).
 *  Generatoren 2 er en primitiv rot, altså gir potensene av 2 alle 255
 *  elementene som ikke er null før den gjentar seg. Reduksjonspolynomet
 *  0x11D er det QR-spesifikasjonen bruker.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)

{
  let value = 1
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = value
    LOG[value] = i
    // Multipliser med 2, og reduser modulo 0x11D når det renner over.
    value <<= 1
    if (value & 0x100) value ^= 0x11d
  }
  // Doble tabellen, slik at log a + log b kan slås opp uten modulo.
  for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255]!
}

export const gfMultiply = (a: number, b: number): number =>
  a === 0 || b === 0 ? 0 : EXP[LOG[a]! + LOG[b]!]!

/**
 * Generatorpolynomet for `degree` kontrollkodeord.
 *
 * Det er produktet (x − 2⁰)(x − 2¹)…(x − 2^(degree−1)). Røttene er nettopp de
 * punktene mottakeren kan bruke til å oppdage og rette feil.
 */
export const generatorPolynomial = (degree: number): Uint8Array => {
  let poly = new Uint8Array([1])

  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1)
    for (let j = 0; j < poly.length; j += 1) {
      next[j] = (next[j] ?? 0) ^ poly[j]!
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMultiply(poly[j]!, EXP[i]!)
    }
    poly = next
  }

  return poly
}

/**
 * Kontrollkodeordene for en blokk.
 *
 * Polynomdivisjon: dividend er dataene skjøvet opp med `degree` plasser, og
 * resten etter divisjon med generatorpolynomet er svaret. Løkka er den vanlige
 * synteiske divisjonen, med XOR i stedet for subtraksjon.
 */
export const reedSolomon = (data: Uint8Array, degree: number): Uint8Array => {
  const generator = generatorPolynomial(degree)
  const remainder = new Uint8Array(data.length + degree)
  remainder.set(data)

  for (let i = 0; i < data.length; i += 1) {
    const factor = remainder[i]!
    if (factor === 0) continue
    for (let j = 0; j < generator.length; j += 1) {
      remainder[i + j] = remainder[i + j]! ^ gfMultiply(generator[j]!, factor)
    }
  }

  return remainder.slice(data.length)
}
