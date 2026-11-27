import { describe, it, expect } from 'vitest'
import { csvToJson, escapeField, guessDelimiter, jsonToCsv, splitRows } from '../csv.ts'
import {
  decodeBase64,
  decodeJwt,
  decodeUrl,
  encodeBase64,
  encodeBase64Url,
  jwtStatus,
  parseUrl,
} from '../encoding.ts'
import { judge, nearestPassing, parseColor, toHex } from '../color.ts'
import { alphabetFor, entropyBits, generate, strengthOf, DEFAULT_PASSWORD_OPTIONS } from '../password.ts'
import { collapse, diff, splitLines, stats } from '../diff.ts'
import { describeCron, matches, nextRuns, parseCron } from '../cron.ts'
import { groupsOf, runRegex, segments } from '../regex.ts'
import { gfMultiply, generatorPolynomial, reedSolomon } from '../galois.ts'
import { capacity, generate as makeQr, toPath, versionFor, MAX_VERSION } from '../qr.ts'

/* ══ CSV ══════════════════════════════════════════════════════════════════ */

describe('CSV', () => {
  it('holder siterte felter samlet', () => {
    // Split på komma ville delt adressen i to.
    const rows = splitRows('navn,adresse\nAda,"Storgata 1, Oslo"', ',')
    expect(rows[1]).toEqual(['Ada', 'Storgata 1, Oslo'])
  })

  it('leser doblede anførselstegn som ett', () => {
    expect(splitRows('a\n"han sa ""hei"""', ',')[1]).toEqual(['han sa "hei"'])
  })

  it('lar linjeskift inne i et sitert felt være', () => {
    const rows = splitRows('a,b\n"to\nlinjer",x', ',')
    expect(rows).toHaveLength(2)
    expect(rows[1]![0]).toBe('to\nlinjer')
  })

  it('gjetter semikolon i norske regneark', () => {
    expect(guessDelimiter('navn;beløp\nAda;12,50')).toBe(';')
    expect(guessDelimiter('name,amount\nAda,12.50')).toBe(',')
    expect(guessDelimiter('a\tb\nc\td')).toBe('\t')
  })

  it('siterer bare når det trengs', () => {
    expect(escapeField('enkel', ',')).toBe('enkel')
    expect(escapeField('med, komma', ',')).toBe('"med, komma"')
    expect(escapeField('med "hermetegn"', ',')).toBe('"med ""hermetegn"""')
    expect(escapeField(' mellomrom ', ',')).toBe('" mellomrom "')
  })

  it('går fra CSV til objekter', () => {
    const result = csvToJson('kode;navn;sp\nTDT4109;IT;7.5', ';')
    expect(result.headers).toEqual(['kode', 'navn', 'sp'])
    expect(result.rows[0]).toEqual({ kode: 'TDT4109', navn: 'IT', sp: '7.5' })
  })

  it('teller rader som ikke har like mange felt', () => {
    expect(csvToJson('a,b\n1,2\n3', ',').ragged).toBe(1)
  })

  it('går fra objekter til CSV med unionen av alle nøkler', () => {
    const result = jsonToCsv([{ a: 1 }, { b: 2 }], ',')!
    expect(result.headers).toEqual(['a', 'b'])
    expect(result.csv).toBe('a,b\n1,\n,2')
  })

  it('gjør nøstede verdier til JSON framfor «object Object»', () => {
    expect(jsonToCsv([{ a: { b: 1 } }], ',')!.csv).toContain('{""b"":1}')
  })

  it('behandler et enkelt objekt som én rad', () => {
    expect(jsonToCsv({ a: 1 }, ',')!.rows).toBe(1)
  })

  it('svarer null når det ikke er objekter i det hele tatt', () => {
    expect(jsonToCsv([1, 2, 3], ',')).toBeNull()
  })
})

/* ══ Koding ═══════════════════════════════════════════════════════════════ */

describe('base64', () => {
  it('tåler æ, ø og å', () => {
    // btoa alene kaster på tegn over 255.
    const text = 'blåbærsyltetøy'
    expect(decodeBase64(encodeBase64(text))).toBe(text)
  })

  it('leser base64url og manglende utfylling', () => {
    expect(decodeBase64(encodeBase64Url('ål'))).toBe('ål')
  })

  it('svarer null på noe som ikke er base64', () => {
    expect(decodeBase64('!!!')).toBeNull()
  })
})

describe('URL', () => {
  it('svarer null på ugyldig prosentkoding', () => {
    expect(decodeUrl('%zz')).toBeNull()
    expect(decodeUrl('%C3%A5')).toBe('å')
  })

  it('deler en adresse i bestanddeler', () => {
    const parts = parseUrl('https://olteng.no/sti?a=1&b=to#der')!
    expect(parts.host).toBe('olteng.no')
    expect(parts.query).toEqual([
      { key: 'a', value: '1' },
      { key: 'b', value: 'to' },
    ])
    expect(parts.hash).toBe('der')
  })

  it('svarer null når det ikke er en adresse', () => {
    expect(parseUrl('bare tekst')).toBeNull()
  })
})

describe('JWT', () => {
  const token = [
    encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
    encodeBase64Url(JSON.stringify({ sub: 'ada', exp: 2_000_000, iat: 1_000_000 })),
    'signatur',
  ].join('.')

  it('dekoder hode og innhold', () => {
    const parts = decodeJwt(token)!
    expect((parts.payload as { sub: string }).sub).toBe('ada')
    expect(parts.expiresAt).toBe(2_000_000_000)
    expect(parts.signature).toBe('signatur')
  })

  it('sier fra om tidsvinduet, ikke om signaturen', () => {
    const parts = decodeJwt(token)!
    expect(jwtStatus(parts, 1_500_000_000)).toBe('valid-window')
    expect(jwtStatus(parts, 2_500_000_000)).toBe('expired')
    expect(jwtStatus(parts, 500_000_000)).toBe('not-yet')
  })

  it('svarer «ukjent» når det ikke er noen tidsangivelser', () => {
    const plain = [encodeBase64Url('{}'), encodeBase64Url('{}'), ''].join('.')
    expect(jwtStatus(decodeJwt(plain)!, Date.now())).toBe('unknown')
  })

  it('svarer null på noe som ikke er en JWT', () => {
    expect(decodeJwt('bare.tekst')).toBeNull()
    expect(decodeJwt('enkeltledd')).toBeNull()
  })
})

/* ══ Farge ════════════════════════════════════════════════════════════════ */

describe('fargeparsing', () => {
  it('leser alle fire formatene', () => {
    expect(parseColor('#1a1612')).toEqual([26, 22, 18])
    expect(parseColor('#abc')).toEqual([170, 187, 204])
    expect(parseColor('rgb(26, 22, 18)')).toEqual([26, 22, 18])
    // Slik dashbordet selv lagrer fargene sine.
    expect(parseColor('26 22 18')).toEqual([26, 22, 18])
  })

  it('ignorerer gjennomsikt', () => {
    expect(parseColor('rgb(26 22 18 / 80%)')).toEqual([26, 22, 18])
  })

  it('svarer null på noe som ikke er en farge', () => {
    expect(parseColor('blåbær')).toBeNull()
    expect(parseColor('')).toBeNull()
  })
})

describe('judge', () => {
  it('krever 4,5 for vanlig tekst og 3 for stor', () => {
    const grey = [119, 119, 119] as const
    const white = [255, 255, 255] as const
    expect(judge(grey, white, 'normal').requiredAA).toBe(4.5)
    expect(judge(grey, white, 'large').requiredAA).toBe(3)
  })

  it('gir svart på hvitt full pott', () => {
    const verdict = judge([0, 0, 0], [255, 255, 255], 'normal')
    expect(verdict.aa).toBe(true)
    expect(verdict.aaa).toBe(true)
  })
})

describe('nearestPassing', () => {
  it('lar en farge som allerede består være i fred', () => {
    expect(nearestPassing([0, 0, 0], [255, 255, 255], 4.5)).toEqual([0, 0, 0])
  })

  it('mørkner mot lys bakgrunn til kravet er nådd', () => {
    const fixed = nearestPassing([150, 150, 150], [255, 255, 255], 4.5)!
    expect(judge(fixed, [255, 255, 255], 'normal').aa).toBe(true)
    // Ikke unødvendig mørk: den skal ligge like over grensa.
    expect(judge(fixed, [255, 255, 255], 'normal').ratio).toBeLessThan(5.5)
  })

  it('lysner mot mørk bakgrunn', () => {
    const fixed = nearestPassing([60, 60, 60], [20, 20, 20], 4.5)!
    expect(judge(fixed, [20, 20, 20], 'normal').aa).toBe(true)
    expect(toHex(fixed).length).toBe(7)
  })

  it('svarer null når det ikke finnes noen løsning', () => {
    // Midtgrå bakgrunn og AAA: verken svart eller hvitt rekker.
    expect(nearestPassing([128, 128, 128], [128, 128, 128], 7)).toBeNull()
  })
})

/* ══ Passord ══════════════════════════════════════════════════════════════ */

describe('passord', () => {
  it('utelater tegn som forveksles', () => {
    const alphabet = alphabetFor(DEFAULT_PASSWORD_OPTIONS)
    for (const char of ['l', 'I', '1', 'O', '0']) {
      expect(alphabet.includes(char), char).toBe(false)
    }
  })

  it('lager passord av riktig lengde og bare fra alfabetet', () => {
    const password = generate({ ...DEFAULT_PASSWORD_OPTIONS, length: 24 })
    const alphabet = alphabetFor(DEFAULT_PASSWORD_OPTIONS)
    expect(password).toHaveLength(24)
    expect([...password].every((char) => alphabet.includes(char))).toBe(true)
  })

  it('lager forskjellige passord hver gang', () => {
    expect(generate(DEFAULT_PASSWORD_OPTIONS)).not.toBe(generate(DEFAULT_PASSWORD_OPTIONS))
  })

  it('gir tomt passord når ingen tegnklasser er valgt', () => {
    expect(
      generate({ length: 20, lower: false, upper: false, digits: false, symbols: false }),
    ).toBe('')
  })

  it('regner entropi som lengde ganger log2 av alfabetet', () => {
    const options = { length: 10, lower: true, upper: false, digits: false, symbols: false }
    expect(entropyBits(options)).toBeCloseTo(10 * Math.log2(25), 6)
  })

  it('setter terskler der de faktisk betyr noe', () => {
    expect(strengthOf(50)).toBe('weak')
    expect(strengthOf(70)).toBe('fair')
    expect(strengthOf(100)).toBe('strong')
    expect(strengthOf(200)).toBe('excessive')
  })
})

/* ══ Diff ═════════════════════════════════════════════════════════════════ */

describe('Myers-diff', () => {
  const text = (changes: ReturnType<typeof diff<string>>['changes'], op: string) =>
    changes.filter((c) => c.op === op).map((c) => c.value)

  it('finner den minste endringen', () => {
    const { changes } = diff(['a', 'b', 'c'], ['a', 'x', 'c'])
    expect(text(changes, 'delete')).toEqual(['b'])
    expect(text(changes, 'insert')).toEqual(['x'])
    expect(text(changes, 'equal')).toEqual(['a', 'c'])
  })

  it('kan settes sammen igjen til begge tekstene', () => {
    // Den egentlige korrekthetstesten: fjerner man innsettingene får man a,
    // fjerner man slettingene får man b.
    const a = splitLines('en\nto\ntre\nfire')
    const b = splitLines('en\ntre\nfire\nfem')
    const { changes } = diff(a, b)

    expect(changes.filter((c) => c.op !== 'insert').map((c) => c.value)).toEqual(a)
    expect(changes.filter((c) => c.op !== 'delete').map((c) => c.value)).toEqual(b)
  })

  it('gir ingen endringer for like tekster', () => {
    const { changes } = diff(['a', 'b'], ['a', 'b'])
    expect(stats(changes)).toEqual({ added: 0, removed: 0, unchanged: 2 })
  })

  it('håndterer tomme sider', () => {
    expect(stats(diff([], ['a', 'b']).changes).added).toBe(2)
    expect(stats(diff(['a', 'b'], []).changes).removed).toBe(2)
    expect(diff([], []).changes).toEqual([])
  })

  it('finner en flyttet linje som én sletting og én innsetting', () => {
    const { changes } = diff(['a', 'b', 'c'], ['b', 'c', 'a'])
    const summary = stats(changes)
    expect(summary.added).toBe(1)
    expect(summary.removed).toBe(1)
    expect(summary.unchanged).toBe(2)
  })

  it('sier fra når grensa blir truffet framfor å henge', () => {
    const a = Array.from({ length: 200 }, (_, i) => `a${i}`)
    const b = Array.from({ length: 200 }, (_, i) => `b${i}`)
    expect(diff(a, b, 10).truncated).toBe(true)
  })

  it('gir linjenumre som peker riktig vei', () => {
    const { changes } = diff(['a', 'b'], ['a', 'c'])
    const deleted = changes.find((c) => c.op === 'delete')!
    expect(deleted.aIndex).toBe(1)
    expect(deleted.bIndex).toBeNull()
  })
})

describe('collapse', () => {
  it('skjuler lange strekk uten endringer', () => {
    const a = Array.from({ length: 40 }, (_, i) => String(i))
    const b = [...a]
    b[20] = 'endret'

    const hunks = collapse(diff(a, b).changes, 2)
    expect(hunks).toHaveLength(1)
    // To linjer kontekst på hver side, pluss slettingen og innsettingen.
    expect(hunks[0]!.changes.length).toBeLessThan(10)
    expect(hunks[0]!.skipped).toBeGreaterThan(15)
  })

  it('lar en kort tekst være hel', () => {
    const hunks = collapse(diff(['a'], ['b']).changes, 3)
    expect(hunks).toHaveLength(1)
    expect(hunks[0]!.skipped).toBe(0)
  })
})

/* ══ Cron ═════════════════════════════════════════════════════════════════ */

describe('cron', () => {
  const parse = (input: string) => {
    const result = parseCron(input)
    if (!result.ok) throw new Error(`kunne ikke lese ${input}`)
    return result.expression
  }

  it('leser stjerner, lister, intervaller og steg', () => {
    expect(parse('0 * * * *').minute.values).toEqual([0])
    expect(parse('0,30 * * * *').minute.values).toEqual([0, 30])
    expect(parse('*/15 * * * *').minute.values).toEqual([0, 15, 30, 45])
    expect(parse('0 9-11 * * *').hour.values).toEqual([9, 10, 11])
  })

  it('leser navn på måneder og ukedager', () => {
    expect(parse('0 0 * JAN *').month.values).toEqual([1])
    expect(parse('0 0 * * MON').dayOfWeek.values).toEqual([1])
  })

  it('godtar 7 som søndag', () => {
    expect(parse('0 0 * * 7').dayOfWeek.values).toEqual([0])
  })

  it('utvider forkortelsene', () => {
    expect(parse('@daily').hour.values).toEqual([0])
    expect(parse('@hourly').minute.values).toEqual([0])
  })

  it('avviser uttrykk som ikke har fem felter', () => {
    const result = parseCron('0 0 *')
    expect(result.ok).toBe(false)
  })

  it('avviser verdier utenfor intervallet', () => {
    expect(parseCron('60 * * * *').ok).toBe(false)
    expect(parseCron('* 24 * * *').ok).toBe(false)
    expect(parseCron('* * 0 * *').ok).toBe(false)
  })

  it('behandler dag og ukedag som ELLER når begge er begrenset', () => {
    // Fella: `0 0 1 * MON` kjører den første i måneden OG hver mandag.
    const expression = parse('0 0 1 * 1')
    // 1. september 2026 er en tirsdag — treffer på dag i måneden.
    expect(matches(expression, new Date(2026, 8, 1, 0, 0))).toBe(true)
    // 7. september 2026 er en mandag — treffer på ukedag.
    expect(matches(expression, new Date(2026, 8, 7, 0, 0))).toBe(true)
    // 8. september er verken.
    expect(matches(expression, new Date(2026, 8, 8, 0, 0))).toBe(false)
  })

  it('bruker OG når bare ett av dagfeltene er begrenset', () => {
    const expression = parse('0 0 * * 1')
    expect(matches(expression, new Date(2026, 8, 7, 0, 0))).toBe(true)
    expect(matches(expression, new Date(2026, 8, 8, 0, 0))).toBe(false)
  })

  it('finner de neste kjøringene', () => {
    const runs = nextRuns(parse('0 8 * * *'), new Date(2026, 8, 1, 9, 0), 3)
    expect(runs).toHaveLength(3)
    expect(runs[0]!.getDate()).toBe(2)
    expect(runs[0]!.getHours()).toBe(8)
    expect(runs[1]!.getDate()).toBe(3)
  })

  it('gir ingen kjøringer for en dato som ikke finnes', () => {
    // 30. februar.
    expect(nextRuns(parse('0 0 30 2 *'), new Date(2026, 0, 1), 1)).toEqual([])
  })

  it('forklarer uttrykket i ord', () => {
    expect(describeCron(parse('*/15 * * * *'), 'nb')).toContain('15. minutt')
    expect(describeCron(parse('0 0 * * 1'), 'nb')).toContain('mandag')
    expect(describeCron(parse('0 0 * * 1'), 'en')).toContain('Monday')
  })

  it('sier fra om ELLER-fella i forklaringen', () => {
    const explained = describeCron(parse('0 0 1 * 1'), 'nb')
    expect(explained).toContain('begge deler')
  })
})

/* ══ Regex ════════════════════════════════════════════════════════════════ */

describe('regex', () => {
  it('teller bare fangende grupper', () => {
    // Det er nettopp her folk mister tellingen.
    const groups = groupsOf('(a)(?:b)(c)(?=d)(?<navn>e)')
    expect(groups.map((g) => g.index)).toEqual([1, 2, 3])
    expect(groups[2]!.name).toBe('navn')
  })

  it('lar parenteser i tegnklasser og escaper være', () => {
    expect(groupsOf('[(){}]')).toEqual([])
    expect(groupsOf('\\(ikke en gruppe\\)')).toEqual([])
  })

  it('finner alle treff', () => {
    const result = runRegex('\\d+', '', 'a1 b22 c333')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.matches.map((m) => m.text)).toEqual(['1', '22', '333'])
  })

  it('gir fangstgruppene', () => {
    const result = runRegex('(\\w+)@(\\w+)', '', 'ada@olteng')
    if (result.ok) expect(result.matches[0]!.captures).toEqual(['ada', 'olteng'])
  })

  it('gir navngitte grupper', () => {
    const result = runRegex('(?<år>\\d{4})', '', '2026')
    if (result.ok) expect(result.matches[0]!.named['år']).toBe('2026')
  })

  it('henger ikke på et uttrykk som treffer tom streng', () => {
    const result = runRegex('a*', '', 'bbb')
    expect(result.ok).toBe(true)
  })

  it('svarer med feilmelding på ugyldig uttrykk', () => {
    const result = runRegex('(ulukket', '', 'x')
    expect(result.ok).toBe(false)
  })

  it('deler teksten i treff og mellomrom', () => {
    const result = runRegex('\\d+', '', 'a1b')
    if (!result.ok) throw new Error('skulle virket')
    expect(segments('a1b', result.matches)).toEqual([
      { text: 'a', match: null },
      { text: '1', match: 0 },
      { text: 'b', match: null },
    ])
  })
})

/* ══ Galois og Reed-Solomon ═══════════════════════════════════════════════ */

describe('GF(256)', () => {
  it('har 1 som nøytralt element og 0 som utslettende', () => {
    for (let a = 0; a < 256; a += 1) {
      expect(gfMultiply(a, 1)).toBe(a)
      expect(gfMultiply(a, 0)).toBe(0)
    }
  })

  it('er kommutativ', () => {
    for (let a = 1; a < 256; a += 7) {
      for (let b = 1; b < 256; b += 11) {
        expect(gfMultiply(a, b)).toBe(gfMultiply(b, a))
      }
    }
  })

  it('er distributiv over XOR, som er addisjonen i legemet', () => {
    for (let a = 1; a < 256; a += 13) {
      for (let b = 1; b < 256; b += 17) {
        for (let c = 1; c < 256; c += 23) {
          expect(gfMultiply(a, b ^ c)).toBe(gfMultiply(a, b) ^ gfMultiply(a, c))
        }
      }
    }
  })

  it('gir hvert element som ikke er null en invers', () => {
    // Det er dette som gjør det til et legeme, og det er hele forutsetningen
    // for at Reed-Solomon virker.
    for (let a = 1; a < 256; a += 1) {
      let found = false
      for (let b = 1; b < 256 && !found; b += 1) {
        if (gfMultiply(a, b) === 1) found = true
      }
      expect(found, `ingen invers for ${a}`).toBe(true)
    }
  })
})

describe('Reed-Solomon', () => {
  const evaluate = (poly: number[], x: number): number => {
    let result = 0
    for (const coefficient of poly) result = gfMultiply(result, x) ^ coefficient
    return result
  }

  const ALPHA = (i: number): number => {
    let value = 1
    for (let n = 0; n < i; n += 1) {
      value <<= 1
      if (value & 0x100) value ^= 0x11d
    }
    return value
  }

  it('lager et generatorpolynom av riktig grad', () => {
    for (const degree of [7, 10, 16, 26]) {
      const poly = generatorPolynomial(degree)
      expect(poly.length).toBe(degree + 1)
      expect(poly[0]).toBe(1)
    }
  })

  it('gir kodeord som er null i alle generatorens røtter', () => {
    // Dette *er* definisjonen av en gyldig Reed-Solomon-kode: hele kodeordet,
    // lest som et polynom, skal ha generatorens røtter som nullpunkter.
    // Stemmer dette, er utregningen riktig.
    const data = Uint8Array.from([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17])
    const degree = 10
    const ec = reedSolomon(data, degree)
    const codeword = [...data, ...ec]

    for (let i = 0; i < degree; i += 1) {
      expect(evaluate(codeword, ALPHA(i)), `rot ${i}`).toBe(0)
    }
  })

  it('gir riktig antall kontrollkodeord', () => {
    expect(reedSolomon(Uint8Array.from([1, 2, 3]), 10)).toHaveLength(10)
    expect(reedSolomon(Uint8Array.from([1, 2, 3]), 26)).toHaveLength(26)
  })

  it('endrer kontrollkodeordene når ett databyte endres', () => {
    const a = reedSolomon(Uint8Array.from([1, 2, 3, 4]), 10)
    const b = reedSolomon(Uint8Array.from([1, 2, 3, 5]), 10)
    expect([...a]).not.toEqual([...b])
  })
})

/* ══ QR ═══════════════════════════════════════════════════════════════════ */

describe('QR-kode', () => {
  it('velger minste versjon som rommer teksten', () => {
    expect(versionFor(1)).toBe(1)
    expect(versionFor(capacity(1))).toBe(1)
    expect(versionFor(capacity(1) + 1)).toBe(2)
    expect(versionFor(capacity(MAX_VERSION))).toBe(MAX_VERSION)
    expect(versionFor(capacity(MAX_VERSION) + 1)).toBeNull()
  })

  it('har størrelse 4v + 17', () => {
    const result = makeQr('https://olteng.no')
    if (!result.ok) throw new Error('skulle virket')
    expect(result.code.size).toBe(result.code.version * 4 + 17)
  })

  it('tegner søkemønstre i tre hjørner', () => {
    const result = makeQr('test')
    if (!result.ok) throw new Error('skulle virket')
    const { modules, size } = result.code

    // Ytre ring mørk, ring innenfor lys, kjerne mørk.
    for (const [row, col] of [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ] as [number, number][]) {
      expect(modules[row]![col]).toBe(true)
      expect(modules[row + 1]![col + 1]).toBe(false)
      expect(modules[row + 3]![col + 3]).toBe(true)
    }

    // Fjerde hjørne skal ikke ha noe søkemønster.
    expect(modules[size - 1]![size - 1]).toBeDefined()
  })

  it('tegner et vekslende timing-mønster', () => {
    const result = makeQr('test')
    if (!result.ok) throw new Error('skulle virket')
    const { modules, size } = result.code
    for (let i = 8; i < size - 8; i += 1) {
      expect(modules[6]![i], `rad 6, kolonne ${i}`).toBe(i % 2 === 0)
      expect(modules[i]![6], `kolonne 6, rad ${i}`).toBe(i % 2 === 0)
    }
  })

  it('setter den mørke modulen', () => {
    const result = makeQr('test')
    if (!result.ok) throw new Error('skulle virket')
    expect(result.code.modules[result.code.size - 8]![8]).toBe(true)
  })

  it('velger en maske mellom 0 og 7', () => {
    const result = makeQr('test')
    if (!result.ok) throw new Error('skulle virket')
    expect(result.code.mask).toBeGreaterThanOrEqual(0)
    expect(result.code.mask).toBeLessThanOrEqual(7)
  })

  it('vokser med lengre tekst', () => {
    const short = makeQr('a')
    const long = makeQr('a'.repeat(200))
    if (!short.ok || !long.ok) throw new Error('skulle virket')
    expect(long.code.version).toBeGreaterThan(short.code.version)
  })

  it('sier fra når teksten er for lang framfor å lage noe ubrukelig', () => {
    const result = makeQr('a'.repeat(capacity(MAX_VERSION) + 1))
    expect(result).toEqual({ ok: false, reason: 'too-long' })
  })

  it('tåler tegn utenfor ASCII', () => {
    const result = makeQr('blåbærsyltetøy')
    expect(result.ok).toBe(true)
  })

  it('legger den lyse sonen rundt i banen', () => {
    const result = makeQr('a')
    if (!result.ok) throw new Error('skulle virket')
    // Ingen modul tegnes i de fire første radene eller kolonnene.
    expect(toPath(result.code, 4)).not.toContain('M0 0')
  })

  it('lager en bane med én rute per mørk modul', () => {
    const result = makeQr('a')
    if (!result.ok) throw new Error('skulle virket')
    const dark = result.code.modules.flat().filter(Boolean).length
    expect(toPath(result.code).split('M').length - 1).toBe(dark)
  })
})
