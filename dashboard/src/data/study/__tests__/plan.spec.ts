import { describe, it, expect } from 'vitest'
import {
  addDays,
  allocateBlocks,
  buildPlan,
  daysBetween,
  isExam,
  newExamId,
  planForDate,
  sortExams,
  toIsoDate,
  totalBlocksPerExam,
  type Exam,
} from '../plan.ts'

const exam = (id: string, subject: string, date: string, credits: number): Exam => ({
  id,
  subject,
  date,
  credits,
})

describe('datoer', () => {
  it('gir lokal dato, ikke UTC-dato', () => {
    // Klokka 23 om kvelden er UTC allerede i morgen i norsk tid. En plan som
    // hopper over en dag om kvelden ville vært vanskelig å forstå.
    expect(toIsoDate(new Date(2026, 11, 12, 23, 30))).toBe('2026-12-12')
    expect(toIsoDate(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01')
  })

  it('legger til dager over månedsskiftet', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('bommer ikke over sommertidsovergangene', () => {
    // Klokka tolv er man like langt fra begge overgangene.
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(daysBetween('2026-03-27', '2026-03-31')).toBe(4)
    expect(daysBetween('2026-10-23', '2026-10-27')).toBe(4)
  })

  it('teller negativt bakover', () => {
    expect(daysBetween('2026-12-12', '2026-12-10')).toBe(-2)
  })
})

describe('allocateBlocks', () => {
  it('deler ut nøyaktig så mange bolker som det er plass til', () => {
    const result = allocateBlocks(
      [
        { id: 'a', subject: 'A', weight: 1 },
        { id: 'b', subject: 'B', weight: 1 },
        { id: 'c', subject: 'C', weight: 1 },
      ],
      4,
    )
    // Runder man hvert emne for seg, blir summen fort fem av fire.
    expect(result.reduce((sum, item) => sum + item.blocks, 0)).toBe(4)
  })

  it('gir resten til dem som tapte mest på avrundingen', () => {
    // Vekt 5, 3, 2 av 10 bolker gir 2,5 / 1,5 / 1. A og B har rest 0,5, C har 0.
    const result = allocateBlocks(
      [
        { id: 'a', subject: 'A', weight: 5 },
        { id: 'b', subject: 'B', weight: 3 },
        { id: 'c', subject: 'C', weight: 2 },
      ],
      5,
    )
    const blocks = Object.fromEntries(result.map((r) => [r.examId, r.blocks]))
    expect(blocks.a).toBe(3)
    expect(blocks.b).toBe(1)
    expect(blocks.c).toBe(1)
  })

  it('lar det tyngste emnet få mest', () => {
    const result = allocateBlocks(
      [
        { id: 'tung', subject: 'Tung', weight: 3 },
        { id: 'lett', subject: 'Lett', weight: 1 },
      ],
      4,
    )
    const blocks = Object.fromEntries(result.map((r) => [r.examId, r.blocks]))
    expect(blocks.tung).toBe(3)
    expect(blocks.lett).toBe(1)
  })

  it('utelater emner som ikke fikk noen bolk', () => {
    const result = allocateBlocks(
      [
        { id: 'stor', subject: 'Stor', weight: 100 },
        { id: 'liten', subject: 'Liten', weight: 1 },
      ],
      1,
    )
    expect(result).toHaveLength(1)
    expect(result[0]!.examId).toBe('stor')
  })

  it('tåler tomme lister og null bolker', () => {
    expect(allocateBlocks([], 4)).toEqual([])
    expect(allocateBlocks([{ id: 'a', subject: 'A', weight: 1 }], 0)).toEqual([])
    expect(allocateBlocks([{ id: 'a', subject: 'A', weight: 0 }], 4)).toEqual([])
  })
})

describe('buildPlan', () => {
  const today = '2026-11-30'

  it('flytter tyngdepunktet mot eksamen som nærmer seg', () => {
    // To like store emner, men det ene har eksamen om fem dager og det andre om
    // tjue. Det nære skal få mest i dag — og det fjerne skal ta over etterpå.
    const exams = [
      exam('nær', 'Nær', addDays(today, 5), 7.5),
      exam('fjern', 'Fjern', addDays(today, 20), 7.5),
    ]
    const plan = buildPlan(exams, 4, today)

    const first = Object.fromEntries(plan[0]!.allocation.map((a) => [a.examId, a.blocks]))
    expect(first['nær']).toBeGreaterThan(first['fjern'] ?? 0)

    // Dagen etter den nære eksamenen får det fjerne emnet alt.
    const after = plan.find((day) => day.offset === 6)!
    expect(after.allocation.map((a) => a.examId)).toEqual(['fjern'])
  })

  it('lar studiepoeng veie når fristene er like', () => {
    const exams = [
      exam('stor', 'Stor', addDays(today, 10), 15),
      exam('liten', 'Liten', addDays(today, 10), 7.5),
    ]
    const first = buildPlan(exams, 3, today)[0]!
    const blocks = Object.fromEntries(first.allocation.map((a) => [a.examId, a.blocks]))
    expect(blocks.stor).toBe(2)
    expect(blocks.liten).toBe(1)
  })

  it('slutter å gi bolker til et emne på selve eksamensdagen', () => {
    // Da er løpet kjørt, og timene bør gå til det som gjenstår.
    const exams = [exam('a', 'A', addDays(today, 2), 7.5), exam('b', 'B', addDays(today, 9), 7.5)]
    const plan = buildPlan(exams, 2, today)
    const examDay = plan.find((day) => day.offset === 2)!
    expect(examDay.examsToday.map((e) => e.id)).toEqual(['a'])
    expect(examDay.allocation.some((a) => a.examId === 'a')).toBe(false)
  })

  it('hopper over eksamener som allerede er holdt', () => {
    const exams = [exam('gammel', 'Gammel', addDays(today, -3), 7.5)]
    expect(buildPlan(exams, 4, today)).toEqual([])
  })

  it('går fra i dag til siste eksamen', () => {
    const plan = buildPlan([exam('a', 'A', addDays(today, 7), 7.5)], 4, today)
    expect(plan).toHaveLength(8)
    expect(plan[0]!.date).toBe(today)
    expect(plan[plan.length - 1]!.date).toBe(addDays(today, 7))
  })

  it('stopper etter maksgrensen framfor å planlegge ni måneder fram', () => {
    const plan = buildPlan([exam('a', 'A', addDays(today, 300), 7.5)], 4, today, 30)
    expect(plan).toHaveLength(31)
  })

  it('gir ingen plan uten eksamener', () => {
    expect(buildPlan([], 4, today)).toEqual([])
  })
})

describe('planForDate', () => {
  it('finner dagen som gjelder', () => {
    const today = '2026-11-30'
    const plan = buildPlan([exam('a', 'A', addDays(today, 4), 7.5)], 3, today)
    expect(planForDate(plan, today)?.offset).toBe(0)
    expect(planForDate(plan, addDays(today, 2))?.offset).toBe(2)
    expect(planForDate(plan, '2030-01-01')).toBeNull()
  })
})

describe('totalBlocksPerExam', () => {
  it('summerer bolkene over hele planen', () => {
    const today = '2026-11-30'
    const plan = buildPlan([exam('a', 'A', addDays(today, 4), 7.5)], 3, today)
    const totals = totalBlocksPerExam(plan)
    // Fire dager med lesing, tre bolker hver.
    expect(totals.a).toBe(12)
  })
})

describe('sortExams', () => {
  it('setter nærmeste eksamen først og passerte sist', () => {
    const today = '2026-11-30'
    const exams = [
      exam('sen', 'Sen', '2026-12-20', 7.5),
      exam('passert', 'Passert', '2026-11-20', 7.5),
      exam('snart', 'Snart', '2026-12-02', 7.5),
    ]
    expect(sortExams(exams, today).map((e) => e.id)).toEqual(['snart', 'sen', 'passert'])
  })

  it('endrer ikke listen som ble sendt inn', () => {
    const exams = [exam('b', 'B', '2026-12-20', 7.5), exam('a', 'A', '2026-12-02', 7.5)]
    const before = exams.map((e) => e.id).join('')
    sortExams(exams, '2026-11-30')
    expect(exams.map((e) => e.id).join('')).toBe(before)
  })
})

describe('isExam', () => {
  it('godtar en gyldig eksamen', () => {
    expect(isExam(exam('a', 'TDT4109', '2026-12-12', 7.5))).toBe(true)
  })

  it('avviser det som ikke kan planlegges', () => {
    expect(isExam(null)).toBe(false)
    expect(isExam({ ...exam('a', 'A', '12.12.2026', 7.5) })).toBe(false)
    expect(isExam({ ...exam('a', 'A', '2026-12-12', 0) })).toBe(false)
    expect(isExam({ ...exam('', 'A', '2026-12-12', 7.5) })).toBe(false)
  })
})

describe('newExamId', () => {
  it('gir unike id-er', () => {
    expect(newExamId()).not.toBe(newExamId())
  })
})
