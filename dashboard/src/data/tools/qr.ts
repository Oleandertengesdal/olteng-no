/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  QR-KODE
 *
 *  Spesifikasjonen (ISO/IEC 18004) implementert her, ikke hentet fra en pakke.
 *  Feilrettingen ligger i galois.ts og er den delen som er verdt å lese.
 *
 *  Omfang: byte-modus, feilrettingsnivå M, versjon 1 til 10 — opptil 213 byte,
 *  som holder til enhver nettadresse og de fleste tekster. Numerisk og
 *  alfanumerisk modus ville gitt bedre pakking for rene tall og store
 *  bokstaver, men koster tre tabeller til for en gevinst ingen merker.
 *  Begrensningen står i grensesnittet framfor å gi en uforklarlig feil.
 *
 *  Rekkefølgen i en QR-kode:
 *    1. Kod dataene til bits, del i blokker, regn ut kontrollkodeord
 *    2. Flett blokkene sammen — feil kommer i klumper, og fletting sprer dem
 *    3. Tegn de faste mønstrene: søkere, timing, justering
 *    4. Legg dataene i sikksakk fra nede til høyre
 *    5. Prøv åtte masker, straff hver etter fire regler, velg den beste
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { reedSolomon } from './galois.ts'

/* ── Tabeller ──────────────────────────────────────────────────────────────
   Versjon 1–10 på nivå M. Tallene er fra spesifikasjonen og kan ikke utledes;
   de er den ene delen av en QR-kode som må skrives av.                       */

interface VersionSpec {
  /** Kontrollkodeord per blokk. */
  ecPerBlock: number
  /** [antall blokker, datakodeord per blokk] for hver gruppe. */
  groups: [number, number][]
}

const VERSIONS: Record<number, VersionSpec> = {
  1: { ecPerBlock: 10, groups: [[1, 16]] },
  2: { ecPerBlock: 16, groups: [[1, 28]] },
  3: { ecPerBlock: 26, groups: [[1, 44]] },
  4: { ecPerBlock: 18, groups: [[2, 32]] },
  5: { ecPerBlock: 24, groups: [[2, 43]] },
  6: { ecPerBlock: 16, groups: [[4, 27]] },
  7: { ecPerBlock: 18, groups: [[4, 31]] },
  8: { ecPerBlock: 22, groups: [[2, 38], [2, 39]] },
  9: { ecPerBlock: 22, groups: [[3, 36], [2, 37]] },
  10: { ecPerBlock: 26, groups: [[4, 43], [1, 44]] },
}

/** Sentre for justeringsmønstrene. Versjon 1 har ingen. */
const ALIGNMENT: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
}

export const MAX_VERSION = 10

const dataCodewords = (version: number): number =>
  VERSIONS[version]!.groups.reduce((sum, [blocks, size]) => sum + blocks * size, 0)

/** Hvor mange byte som får plass. Tellerfeltet er 8 bits til og med versjon 9. */
export const capacity = (version: number): number => {
  const bits = dataCodewords(version) * 8
  const countBits = version >= 10 ? 16 : 8
  return Math.floor((bits - 4 - countBits) / 8)
}

export const MAX_BYTES = capacity(MAX_VERSION)

/** Minste versjon som rommer teksten, eller null når den er for lang. */
export const versionFor = (byteLength: number): number | null => {
  for (let version = 1; version <= MAX_VERSION; version += 1) {
    if (byteLength <= capacity(version)) return version
  }
  return null
}

/* ── Bits ──────────────────────────────────────────────────────────────────  */

class BitBuffer {
  private bits: number[] = []

  push(value: number, length: number): void {
    for (let i = length - 1; i >= 0; i -= 1) this.bits.push((value >> i) & 1)
  }

  get length(): number {
    return this.bits.length
  }

  padToBytes(): void {
    while (this.bits.length % 8 !== 0) this.bits.push(0)
  }

  toBytes(): Uint8Array {
    const bytes = new Uint8Array(this.bits.length / 8)
    for (let i = 0; i < bytes.length; i += 1) {
      let byte = 0
      for (let j = 0; j < 8; j += 1) byte = (byte << 1) | this.bits[i * 8 + j]!
      bytes[i] = byte
    }
    return bytes
  }
}

/**
 * Koder teksten til datakodeord.
 *
 * Etter selve dataene kommer et terminatorfelt på inntil fire nuller, utfylling
 * til hel byte, og deretter 0xEC og 0x11 om hverandre til blokka er full.
 * De to tallene er ikke tilfeldige — de er valgt fordi de gir et bitmønster
 * som ikke ligner på de faste mønstrene i koden.
 */
const encodeData = (bytes: Uint8Array, version: number): Uint8Array => {
  const buffer = new BitBuffer()

  buffer.push(0b0100, 4) // byte-modus
  buffer.push(bytes.length, version >= 10 ? 16 : 8)
  for (const byte of bytes) buffer.push(byte, 8)

  const total = dataCodewords(version) * 8
  buffer.push(0, Math.min(4, total - buffer.length))
  buffer.padToBytes()

  const out = new Uint8Array(dataCodewords(version))
  out.set(buffer.toBytes())

  const written = buffer.toBytes().length
  for (let i = written; i < out.length; i += 1) {
    out[i] = (i - written) % 2 === 0 ? 0xec : 0x11
  }

  return out
}

/**
 * Deler i blokker, regner ut kontrollkodeord, og fletter.
 *
 * Flettingen er poenget: en QR-kode blir ødelagt av flekker og fingre, altså
 * av feil som kommer i klumper. Ligger en blokk samlet, kan én flekk ta hele
 * blokka. Flettet ligger nabokodeord i hver sin blokk, og da fordeler klumpen
 * seg som enkeltfeil hver blokk kan rette selv.
 */
const buildCodewords = (data: Uint8Array, version: number): Uint8Array => {
  const spec = VERSIONS[version]!

  const dataBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []

  let offset = 0
  for (const [count, size] of spec.groups) {
    for (let i = 0; i < count; i += 1) {
      const block = data.slice(offset, offset + size)
      offset += size
      dataBlocks.push(block)
      ecBlocks.push(reedSolomon(block, spec.ecPerBlock))
    }
  }

  const out: number[] = []

  const longest = Math.max(...dataBlocks.map((block) => block.length))
  for (let i = 0; i < longest; i += 1) {
    for (const block of dataBlocks) if (i < block.length) out.push(block[i]!)
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const block of ecBlocks) out.push(block[i]!)
  }

  return Uint8Array.from(out)
}

/* ── Matrisen ──────────────────────────────────────────────────────────────  */

export interface QrCode {
  size: number
  /** Rad for rad. true er mørk. */
  modules: boolean[][]
  version: number
  mask: number
}

const size = (version: number): number => version * 4 + 17

const emptyMatrix = (n: number) => ({
  modules: Array.from({ length: n }, () => Array<boolean>(n).fill(false)),
  reserved: Array.from({ length: n }, () => Array<boolean>(n).fill(false)),
})

const placeFinder = (m: ReturnType<typeof emptyMatrix>, row: number, col: number, n: number) => {
  // Søkemønsteret er 7×7, med en separator på én modul rundt.
  for (let r = -1; r <= 7; r += 1) {
    for (let c = -1; c <= 7; c += 1) {
      const y = row + r
      const x = col + c
      if (y < 0 || y >= n || x < 0 || x >= n) continue
      const inner = r >= 0 && r <= 6 && c >= 0 && c <= 6
      const dark =
        inner &&
        ((r === 0 || r === 6 || c === 0 || c === 6) || (r >= 2 && r <= 4 && c >= 2 && c <= 4))
      m.modules[y]![x] = dark
      m.reserved[y]![x] = true
    }
  }
}

const placeAlignment = (m: ReturnType<typeof emptyMatrix>, version: number, n: number) => {
  const centers = ALIGNMENT[version]!
  for (const row of centers) {
    for (const col of centers) {
      // Hopp over der søkemønstrene allerede står.
      if ((row === 6 && col === 6) || (row === 6 && col === n - 7) || (row === n - 7 && col === 6)) {
        continue
      }
      for (let r = -2; r <= 2; r += 1) {
        for (let c = -2; c <= 2; c += 1) {
          m.modules[row + r]![col + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1
          m.reserved[row + r]![col + c] = true
        }
      }
    }
  }
}

/** BCH(15,5) for formatinformasjonen, med den faste masken fra spesifikasjonen. */
const formatBits = (mask: number): number => {
  // 00 er nivå M i formatfeltets egen koding.
  let value = (0b00 << 3) | mask
  let rest = value << 10
  for (let i = 14; i >= 10; i -= 1) {
    if ((rest >> i) & 1) rest ^= 0b10100110111 << (i - 10)
  }
  value = ((value << 10) | rest) ^ 0b101010000010010
  return value
}

const MASKS: ((row: number, col: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

/**
 * Straffepoeng etter de fire reglene i spesifikasjonen.
 *
 * De finnes for å unngå mønstre som forvirrer en leser: lange like striper,
 * store ensfargede felt, noe som ligner på et søkemønster, og en skjev
 * fordeling mellom lyst og mørkt. Lavest straff vinner.
 */
const penalty = (modules: boolean[][], n: number): number => {
  let score = 0

  // Regel 1: fem eller flere like på rad, vannrett og loddrett.
  for (let i = 0; i < n; i += 1) {
    for (const horizontal of [true, false]) {
      let run = 1
      for (let j = 1; j < n; j += 1) {
        const current = horizontal ? modules[i]![j]! : modules[j]![i]!
        const previous = horizontal ? modules[i]![j - 1]! : modules[j - 1]![i]!
        if (current === previous) {
          run += 1
        } else {
          if (run >= 5) score += run - 2
          run = 1
        }
      }
      if (run >= 5) score += run - 2
    }
  }

  // Regel 2: ensfargede 2×2-felt.
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const first = modules[r]![c]!
      if (
        first === modules[r]![c + 1] &&
        first === modules[r + 1]![c] &&
        first === modules[r + 1]![c + 1]
      ) {
        score += 3
      }
    }
  }

  // Regel 3: mønsteret 1011101 med fire lyse på én side.
  const pattern = [true, false, true, true, true, false, true]
  const check = (line: boolean[]) => {
    for (let i = 0; i + 7 <= line.length; i += 1) {
      if (!pattern.every((value, j) => line[i + j] === value)) continue
      const before = line.slice(Math.max(0, i - 4), i)
      const after = line.slice(i + 7, i + 11)
      if (before.length === 4 && before.every((v) => !v)) score += 40
      if (after.length === 4 && after.every((v) => !v)) score += 40
    }
  }
  for (let i = 0; i < n; i += 1) {
    check(modules[i]!)
    check(modules.map((row) => row[i]!))
  }

  // Regel 4: avvik fra femti prosent mørkt.
  const dark = modules.flat().filter(Boolean).length
  const ratio = (dark * 100) / (n * n)
  score += Math.floor(Math.abs(ratio - 50) / 5) * 10

  return score
}

export type QrResult = { ok: true; code: QrCode } | { ok: false; reason: 'too-long' }

export const generate = (text: string): QrResult => {
  const bytes = new TextEncoder().encode(text)
  const version = versionFor(bytes.length)
  if (version === null) return { ok: false, reason: 'too-long' }

  const n = size(version)
  const codewords = buildCodewords(encodeData(bytes, version), version)

  const m = emptyMatrix(n)

  placeFinder(m, 0, 0, n)
  placeFinder(m, 0, n - 7, n)
  placeFinder(m, n - 7, 0, n)
  placeAlignment(m, version, n)

  // Timing: annenhver modul langs rad og kolonne 6.
  for (let i = 8; i < n - 8; i += 1) {
    const dark = i % 2 === 0
    m.modules[6]![i] = dark
    m.reserved[6]![i] = true
    m.modules[i]![6] = dark
    m.reserved[i]![6] = true
  }

  // Den mørke modulen. Den er alltid mørk, og ingen vet helt hvorfor.
  m.modules[n - 8]![8] = true
  m.reserved[n - 8]![8] = true

  // Plassen til formatinformasjonen reserveres før dataene legges ut.
  for (let i = 0; i < 9; i += 1) {
    if (!m.reserved[8]![i]) m.reserved[8]![i] = true
    if (!m.reserved[i]![8]) m.reserved[i]![8] = true
  }
  for (let i = 0; i < 8; i += 1) {
    m.reserved[8]![n - 1 - i] = true
    m.reserved[n - 1 - i]![8] = true
  }

  /* Dataene legges i sikksakk: to kolonner om gangen, fra høyre mot venstre,
     oppover og nedover annenhver gang. Kolonne 6 hoppes over fordi
     timing-mønsteret står der. */
  let bitIndex = 0
  const nextBit = (): boolean => {
    const byte = codewords[bitIndex >> 3]
    if (byte === undefined) return false
    const bit = (byte >> (7 - (bitIndex & 7))) & 1
    bitIndex += 1
    return bit === 1
  }

  let upward = true
  for (let right = n - 1; right >= 1; right -= 2) {
    const column = right === 6 ? right - 1 : right
    for (let step = 0; step < n; step += 1) {
      const row = upward ? n - 1 - step : step
      for (const offset of [0, 1]) {
        const col = column - offset
        if (m.reserved[row]![col]) continue
        m.modules[row]![col] = nextBit()
      }
    }
    upward = !upward
  }

  /* Åtte masker, fire straffregler, lavest vinner. Masken legges bare på
     modulene som bærer data — de faste mønstrene skal stå som de er. */
  let best = 0
  let bestScore = Infinity
  let bestModules: boolean[][] = m.modules

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = m.modules.map((row, r) =>
      row.map((value, c) => (m.reserved[r]![c] ? value : value !== MASKS[mask]!(r, c))),
    )

    const bits = formatBits(mask)
    applyFormat(candidate, bits, n)

    const score = penalty(candidate, n)
    if (score < bestScore) {
      bestScore = score
      best = mask
      bestModules = candidate
    }
  }

  return { ok: true, code: { size: n, modules: bestModules, version, mask: best } }
}

/** Formatinformasjonen står to steder, slik at koden kan leses om et hjørne er borte. */
const applyFormat = (modules: boolean[][], bits: number, n: number): void => {
  const bit = (i: number) => ((bits >> i) & 1) === 1

  for (let i = 0; i <= 5; i += 1) {
    modules[8]![i] = bit(i)
    modules[i]![8] = bit(14 - i)
  }
  modules[8]![7] = bit(6)
  modules[8]![8] = bit(7)
  modules[7]![8] = bit(8)

  for (let i = 9; i <= 14; i += 1) modules[14 - i]![8] = bit(i)
  for (let i = 0; i <= 7; i += 1) modules[8]![n - 1 - i] = bit(i)
  for (let i = 8; i <= 14; i += 1) modules[n - 15 + i]![8] = bit(i)
}

/* ── Tegning ───────────────────────────────────────────────────────────────  */

/**
 * Koden som SVG-bane.
 *
 * Én bane for alle mørke moduler framfor ett rektangel hver. En versjon
 * 10-kode har over tre tusen moduler, og tre tusen elementer i DOM-en er noe
 * nettleseren merker.
 *
 * Den lyse sonen på fire moduler rundt er ikke pynt — den er en del av
 * spesifikasjonen, og uten den greier mange lesere ikke å finne koden.
 */
export const toPath = (code: QrCode, quietZone = 4): string => {
  const parts: string[] = []
  for (let r = 0; r < code.size; r += 1) {
    for (let c = 0; c < code.size; c += 1) {
      if (code.modules[r]![c]) parts.push(`M${c + quietZone} ${r + quietZone}h1v1h-1z`)
    }
  }
  return parts.join('')
}

export const totalSize = (code: QrCode, quietZone = 4): number => code.size + quietZone * 2
