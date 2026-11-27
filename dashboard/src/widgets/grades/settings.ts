import { isCourse, type Course } from '@/data/study/grades.ts'

export interface GradesSettings {
  courses: Course[]
  /** Ta med stryk i snittet. Noen søknadsprosesser regner med alle forsøk. */
  includeFailed: boolean
  /** Studiepoeng som gjenstår i graden. Brukes av målkalkulatoren. */
  remainingCredits: number
  /** Ønsket sluttsnitt på skalaen 0–5. */
  target: number
}

export const DEFAULT_GRADES_SETTINGS: GradesSettings = {
  courses: [],
  includeFailed: false,
  remainingCredits: 60,
  target: 4,
}

export const isGradesSettings = (value: unknown): value is GradesSettings => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  return (
    Array.isArray(s.courses) &&
    s.courses.every(isCourse) &&
    typeof s.includeFailed === 'boolean' &&
    typeof s.remainingCredits === 'number' &&
    Number.isFinite(s.remainingCredits) &&
    (s.remainingCredits as number) >= 0 &&
    typeof s.target === 'number' &&
    Number.isFinite(s.target) &&
    (s.target as number) >= 0 &&
    (s.target as number) <= 5
  )
}
