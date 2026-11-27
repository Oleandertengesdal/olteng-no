/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  TEKSTDIFF — Myers' algoritme
 *
 *  Skrevet her framfor hentet fra en pakke, fordi den er rundt seksti linjer og
 *  fordi den er verdt å forstå.
 *
 *  Ideen: se på det som et rutenett der den ene teksten går bortover og den
 *  andre nedover. Å gå til høyre betyr «slett en linje fra a», nedover betyr
 *  «legg til en linje fra b», og diagonalt betyr «linjene er like, gå gratis».
 *  Den korteste veien fra hjørne til hjørne er den minste endringen.
 *
 *  Myers' innsikt er at man ikke trenger å utforske hele rutenettet. Man går
 *  fram i runder etter hvor mange ikke-gratis steg man har brukt — det som
 *  kalles d — og for hver d holder det å vite hvor langt man rakk på hver
 *  diagonal. Da blir arbeidet O((n+m)·d) framfor O(n·m), og for to tekster som
 *  ligner på hverandre er d lite. Det er derfor diff av en fil med én endret
 *  linje er øyeblikkelig.
 *
 *  Implementasjonen under er den rekursive «linear space»-varianten forenklet
 *  til den vanlige: den lagrer et øyeblikksbilde av forkanten per runde og
 *  sporer tilbake gjennom dem. Det bruker O(d²) minne, som for tekst folk
 *  faktisk sammenligner er ingenting.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type Op = 'equal' | 'insert' | 'delete'

export interface Change<T> {
  op: Op
  value: T
  /** Posisjon i den opprinnelige teksten, for linjenummer. */
  aIndex: number | null
  bIndex: number | null
}

/**
 * Myers' algoritme over to lister.
 *
 * `limit` finnes fordi to helt ulike tekster på ti tusen linjer gir d nær
 * 20 000, og da er svaret uansett «alt er endret». Grensen gjør at verktøyet
 * svarer med én gang framfor å låse fanen — og den sier fra at den ble truffet.
 */
export const diff = <T>(
  a: readonly T[],
  b: readonly T[],
  limit = 4000,
): { changes: Change<T>[]; truncated: boolean } => {
  const n = a.length
  const m = b.length

  // Trivielle tilfeller først. De er vanlige nok til å være verdt å ta ut.
  if (n === 0 && m === 0) return { changes: [], truncated: false }
  if (n === 0) {
    return {
      changes: b.map((value, i) => ({ op: 'insert' as const, value, aIndex: null, bIndex: i })),
      truncated: false,
    }
  }
  if (m === 0) {
    return {
      changes: a.map((value, i) => ({ op: 'delete' as const, value, aIndex: i, bIndex: null })),
      truncated: false,
    }
  }

  const max = Math.min(n + m, limit)
  const offset = max

  // v[k + offset] = hvor langt bortover vi rakk på diagonal k.
  let v = new Int32Array(2 * max + 1)
  const trace: Int32Array[] = []

  let found = -1

  for (let d = 0; d <= max; d += 1) {
    trace.push(v.slice())

    for (let k = -d; k <= d; k += 2) {
      // Kom vi hit ved å gå nedover eller til høyre? Velg den som ligger lengst.
      let x: number
      if (k === -d || (k !== d && v[k - 1 + offset]! < v[k + 1 + offset]!)) {
        x = v[k + 1 + offset]!
      } else {
        x = v[k - 1 + offset]! + 1
      }

      let y = x - k

      // Gå så langt det er gratis: like elementer koster ingenting.
      while (x < n && y < m && a[x] === b[y]) {
        x += 1
        y += 1
      }

      v[k + offset] = x

      if (x >= n && y >= m) {
        found = d
        break
      }
    }

    if (found >= 0) break
    v = v.slice()
  }

  if (found < 0) {
    // Grensa ble truffet. Si det, framfor å levere et halvt svar i stillhet.
    return {
      changes: [
        ...a.map((value, i) => ({ op: 'delete' as const, value, aIndex: i, bIndex: null })),
        ...b.map((value, i) => ({ op: 'insert' as const, value, aIndex: null, bIndex: i })),
      ],
      truncated: true,
    }
  }

  /* ── Tilbakesporing ──────────────────────────────────────────────────────
     Gå baklengs gjennom rundene og les av hvilket steg som førte hit. Vi
     bygger listen bakfra og snur den til slutt.                             */

  const changes: Change<T>[] = []
  let x = n
  let y = m

  for (let d = found; d > 0; d -= 1) {
    const previous = trace[d]!
    const k = x - y

    const cameFromBelow =
      k === -d || (k !== d && previous[k - 1 + offset]! < previous[k + 1 + offset]!)
    const prevK = cameFromBelow ? k + 1 : k - 1
    const prevX = previous[prevK + offset]!
    const prevY = prevX - prevK

    // Diagonalene på slutten av steget er like linjer.
    while (x > prevX && y > prevY) {
      x -= 1
      y -= 1
      changes.push({ op: 'equal', value: a[x]!, aIndex: x, bIndex: y })
    }

    if (cameFromBelow) {
      y -= 1
      changes.push({ op: 'insert', value: b[y]!, aIndex: null, bIndex: y })
    } else {
      x -= 1
      changes.push({ op: 'delete', value: a[x]!, aIndex: x, bIndex: null })
    }
  }

  // Det som er igjen helt i starten er like linjer.
  while (x > 0 && y > 0) {
    x -= 1
    y -= 1
    changes.push({ op: 'equal', value: a[x]!, aIndex: x, bIndex: y })
  }

  return { changes: changes.reverse(), truncated: false }
}

/* ── Linjer ────────────────────────────────────────────────────────────────  */

export const splitLines = (text: string): string[] =>
  text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')

export interface DiffStats {
  added: number
  removed: number
  unchanged: number
}

export const stats = <T>(changes: Change<T>[]): DiffStats => {
  let added = 0
  let removed = 0
  let unchanged = 0

  for (const change of changes) {
    if (change.op === 'insert') added += 1
    else if (change.op === 'delete') removed += 1
    else unchanged += 1
  }

  return { added, removed, unchanged }
}

/**
 * Skjuler lange strekk med uendrede linjer.
 *
 * `context` linjer beholdes på hver side av en endring. Uten dette drukner tre
 * endrede linjer i to hundre uendrede, og da er diffen like uleselig som å
 * lese begge tekstene.
 */
export interface Hunk<T> {
  changes: Change<T>[]
  /** Antall uendrede linjer som ble hoppet over rett foran denne blokka. */
  skipped: number
}

export const collapse = <T>(changes: Change<T>[], context = 3): Hunk<T>[] => {
  const interesting = new Set<number>()

  changes.forEach((change, index) => {
    if (change.op === 'equal') return
    for (let i = index - context; i <= index + context; i += 1) {
      if (i >= 0 && i < changes.length) interesting.add(i)
    }
  })

  const hunks: Hunk<T>[] = []
  let current: Change<T>[] = []
  let skipped = 0

  changes.forEach((change, index) => {
    if (interesting.has(index)) {
      current.push(change)
    } else if (current.length > 0) {
      hunks.push({ changes: current, skipped })
      current = []
      skipped = 1
    } else {
      skipped += 1
    }
  })

  if (current.length > 0) hunks.push({ changes: current, skipped })

  return hunks
}
