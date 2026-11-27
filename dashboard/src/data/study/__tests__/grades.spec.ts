import { describe, it, expect } from 'vitest'
import {
  distribution,
  emptyCourse,
  formatAverage,
  formatCredits,
  isCourse,
  letterFor,
  parseCourses,
  requiredForTarget,
  summarise,
  type Course,
} from '../grades.ts'

const course = (code: string, credits: number, grade: Course['grade']): Course => ({
  id: code,
  code,
  name: code,
  credits,
  grade,
})

describe('summarise', () => {
  it('vekter etter studiepoeng, ikke etter antall emner', () => {
    // Et rent gjennomsnitt av bokstavene ville gitt 3,5. Vektet gir 4,0, fordi
    // det store emnet gikk best. Dette er den vanligste feilen, og den slår ut
    // i din disfavør.
    const summary = summarise([course('STOR', 15, 'A'), course('LITEN', 7.5, 'C')])
    expect(summary.average).toBeCloseTo((5 * 15 + 3 * 7.5) / 22.5, 10)
    expect(summary.average).toBeCloseTo(4.333, 3)
    expect(summary.weightedCredits).toBe(22.5)
    expect(summary.counted).toBe(2)
  })

  it('holder bestått utenfor snittet, men teller studiepoengene', () => {
    // Slik lærestedene selv regner.
    const summary = summarise([course('A1', 7.5, 'A'), course('B1', 15, 'pass')])
    expect(summary.average).toBe(5)
    expect(summary.weightedCredits).toBe(7.5)
    expect(summary.passedCredits).toBe(22.5)
  })

  it('holder stryk utenfor snittet som standard', () => {
    const courses = [course('A1', 7.5, 'B'), course('F1', 7.5, 'F')]
    expect(summarise(courses).average).toBe(4)
    expect(summarise(courses, true).average).toBe(2)
  })

  it('gir ikke studiepoeng for stryk', () => {
    expect(summarise([course('F1', 7.5, 'F'), course('X', 7.5, 'fail')]).passedCredits).toBe(0)
  })

  it('svarer null når ingenting teller', () => {
    expect(summarise([]).average).toBeNull()
    expect(summarise([course('P', 7.5, 'pass')]).average).toBeNull()
  })

  it('hopper over emner uten studiepoeng', () => {
    expect(summarise([course('A1', 0, 'A'), course('B1', 7.5, 'C')]).counted).toBe(1)
  })
})

describe('letterFor', () => {
  it('runder til nærmeste hele trinn', () => {
    expect(letterFor(5)).toBe('A')
    expect(letterFor(4.5)).toBe('A')
    expect(letterFor(4.49)).toBe('B')
    expect(letterFor(0.4)).toBe('F')
  })
})

describe('distribution', () => {
  it('summerer studiepoeng bak hver bokstav', () => {
    const result = distribution([course('A1', 7.5, 'A'), course('A2', 15, 'A'), course('C1', 7.5, 'C')])
    expect(result.find((d) => d.grade === 'A')?.credits).toBe(22.5)
    expect(result.find((d) => d.grade === 'C')?.credits).toBe(7.5)
    expect(result.find((d) => d.grade === 'B')?.credits).toBe(0)
  })

  it('har med alle seks bokstavene, også de tomme', () => {
    expect(distribution([]).map((d) => d.grade)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
  })
})

describe('requiredForTarget', () => {
  const summary = summarise([course('A1', 60, 'C')])

  it('regner ut hva som må til på resten', () => {
    // 60 sp med C (3) bak seg, 60 sp igjen, mål 4: trenger 5 på resten.
    const result = requiredForTarget(summary, 60, 4)
    expect(result?.requiredAverage).toBeCloseTo(5, 10)
    expect(result?.requiredLetter).toBe('A')
    expect(result?.achievable).toBe(true)
  })

  it('sier fra når målet ikke er mulig lenger', () => {
    // «Du trenger 5,4» er informasjon. Å klemme tallet ned til 5 ville skjult
    // at målet er ute av rekkevidde.
    const result = requiredForTarget(summary, 30, 4)
    expect(result!.requiredAverage).toBeGreaterThan(5)
    expect(result!.achievable).toBe(false)
  })

  it('sier fra når målet er nådd uansett', () => {
    const result = requiredForTarget(summarise([course('A1', 60, 'A')]), 30, 3)
    expect(result?.alreadyReached).toBe(true)
  })

  it('svarer null uten gjenstående studiepoeng', () => {
    expect(requiredForTarget(summary, 0, 4)).toBeNull()
  })

  it('tåler at ingenting er tatt ennå', () => {
    const result = requiredForTarget(summarise([]), 60, 4)
    expect(result?.requiredAverage).toBeCloseTo(4, 10)
  })
})

describe('parseCourses', () => {
  it('leser en tabulatordelt linje fra et regneark', () => {
    const { courses } = parseCourses('TDT4109\tInformasjonsteknologi\t7.5\tB')
    expect(courses).toHaveLength(1)
    expect(courses[0]).toMatchObject({
      code: 'TDT4109',
      name: 'Informasjonsteknologi',
      credits: 7.5,
      grade: 'B',
    })
  })

  it('finner felt etter form, ikke etter kolonnerekkefølge', () => {
    // Studentweb, Excel og et håndskrevet notat har tre forskjellige
    // rekkefølger, og ingen av dem er den man antok.
    const { courses } = parseCourses('B;7,5;TDT4109;Informasjonsteknologi')
    expect(courses[0]).toMatchObject({ code: 'TDT4109', credits: 7.5, grade: 'B' })
  })

  it('godtar komma som desimaltegn', () => {
    expect(parseCourses('MA0001 Matte 7,5 A').courses[0]!.credits).toBe(7.5)
  })

  it('kjenner igjen bestått og ikke bestått på flere måter', () => {
    const { courses } = parseCourses(
      ['EXPH0004;7.5;bestått', 'EXFAC0003;7.5;godkjent', 'X1;7.5;ikke bestått'].join('\n'),
    )
    expect(courses.map((c) => c.grade)).toEqual(['pass', 'pass', 'fail'])
  })

  it('leser flere linjer og hopper over det som ikke gir mening', () => {
    const { courses, skipped } = parseCourses(
      ['TDT4109\t7.5\tB', '', 'bare noe tekst', 'MA0001\t7.5\tA'].join('\n'),
    )
    expect(courses).toHaveLength(2)
    expect(skipped).toEqual(['bare noe tekst'])
  })

  it('lar årstall være i fred', () => {
    // 2024 er over 60 studiepoeng og kan ikke være et emne.
    const { courses } = parseCourses('TDT4109\t2024\t7.5\tB')
    expect(courses[0]!.credits).toBe(7.5)
  })

  it('tåler emner uten kode', () => {
    const { courses } = parseCourses('Examen philosophicum;7.5;bestått')
    expect(courses[0]!.code).toBe('')
    expect(courses[0]!.name).toBe('Examen philosophicum')
  })

  it('gir hver linje sin egen id', () => {
    const { courses } = parseCourses(['TDT4109\t7.5\tB', 'MA0001\t7.5\tA'].join('\n'))
    expect(courses[0]!.id).not.toBe(courses[1]!.id)
  })

  it('gir tomt resultat for tom tekst', () => {
    expect(parseCourses('')).toEqual({ courses: [], skipped: [] })
  })
})

describe('isCourse', () => {
  it('godtar et gyldig emne', () => {
    expect(isCourse(course('TDT4109', 7.5, 'B'))).toBe(true)
    expect(isCourse(emptyCourse())).toBe(true)
  })

  it('avviser ugyldige karakterer og studiepoeng', () => {
    expect(isCourse(null)).toBe(false)
    expect(isCourse({ ...course('X', 7.5, 'B'), grade: 'G' })).toBe(false)
    expect(isCourse({ ...course('X', -1, 'B') })).toBe(false)
  })
})

describe('formatering', () => {
  it('følger språket, ikke en hardkodet norsk lokal', () => {
    expect(formatAverage(4.333, 'nb-NO')).toBe('4,33')
    expect(formatAverage(4.333, 'en-GB')).toBe('4.33')
    expect(formatCredits(7.5, 'nb-NO')).toBe('7,5')
    expect(formatCredits(7.5, 'en-GB')).toBe('7.5')
  })
})
