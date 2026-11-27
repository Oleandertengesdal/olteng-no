import { isZoneId, type ZoneId } from '@/data/money/power.ts'

export interface PowerSettings {
  zone: ZoneId
  /** Vis prisen med mva, slik den står på fakturaen. */
  withVat: boolean
  /** Hvor mange av de billigste timene som markeres. */
  cheapestCount: number
}

export const DEFAULT_POWER_SETTINGS: PowerSettings = {
  zone: 'NO1',
  withVat: true,
  cheapestCount: 3,
}

export const isPowerSettings = (value: unknown): value is PowerSettings => {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  return (
    isZoneId(s.zone) &&
    typeof s.withVat === 'boolean' &&
    Number.isInteger(s.cheapestCount) &&
    (s.cheapestCount as number) >= 1 &&
    (s.cheapestCount as number) <= 8
  )
}
