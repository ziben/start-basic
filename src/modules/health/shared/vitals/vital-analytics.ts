import type { HealthVitalTypeValue } from '../services/health-care.service'

export const VITAL_TIME_WINDOWS = [7, 30, 90, 180] as const
export type VitalTimeWindow = (typeof VITAL_TIME_WINDOWS)[number]

export interface VitalAnalyticsLog {
  readonly type: string
  readonly measuredAt: Date | string
  readonly context?: string | null
  readonly valuePrimary: number
  readonly valueSecondary?: number | null
}

export interface WeightTargetBand {
  readonly minKg: number
  readonly maxKg: number
}

export interface VitalPeriodStats {
  readonly count: number
  readonly avgPrimary: number | null
  readonly avgSecondary: number | null
  readonly minPrimary: number | null
  readonly maxPrimary: number | null
  readonly inTargetCount: number
  readonly evaluableCount: number
  readonly complianceRate: number | null
  readonly weightTargetBand: WeightTargetBand | null
}

const DAY_MS = 24 * 60 * 60 * 1000

function round1(value: number): number {
  return Number(value.toFixed(1))
}

export function computeNormalWeightBand(heightCm?: number | null): WeightTargetBand | null {
  if (!heightCm || !Number.isFinite(heightCm) || heightCm <= 0) return null
  const heightM = heightCm / 100
  return {
    minKg: round1(18.5 * heightM * heightM),
    maxKg: round1(24.0 * heightM * heightM),
  }
}

export function filterVitalsByWindow<T extends VitalAnalyticsLog>(
  logs: readonly T[],
  type: HealthVitalTypeValue,
  days: number,
  nowMs: number
): T[] {
  const cutoffMs = nowMs - days * DAY_MS
  return logs.filter((log) => {
    if (log.type !== type) return false
    const measuredMs = new Date(log.measuredAt).getTime()
    return Number.isFinite(measuredMs) && measuredMs >= cutoffMs
  })
}

export function isVitalInTarget(log: VitalAnalyticsLog, heightCm?: number | null): boolean | null {
  switch (log.type) {
    case 'BLOOD_PRESSURE':
      if (log.valueSecondary === null || log.valueSecondary === undefined) return null
      return log.valuePrimary < 140 && log.valueSecondary < 90
    case 'BLOOD_GLUCOSE': {
      const ctx = log.context ?? ''
      const isPostprandial = ctx.includes('餐后') || ctx.includes('睡前')
      return isPostprandial ? log.valuePrimary >= 3.9 && log.valuePrimary < 7.8 : log.valuePrimary >= 3.9 && log.valuePrimary <= 6.1
    }
    case 'SPO2':
      return log.valuePrimary >= 95
    case 'HEART_RATE':
      return log.valuePrimary >= 60 && log.valuePrimary <= 100
    case 'WEIGHT': {
      const band = computeNormalWeightBand(heightCm)
      if (!band) return null
      return log.valuePrimary >= band.minKg && log.valuePrimary <= band.maxKg
    }
    default:
      return null
  }
}

export function computeVitalPeriodStats(
  logs: readonly VitalAnalyticsLog[],
  type: HealthVitalTypeValue,
  heightCm?: number | null
): VitalPeriodStats {
  const weightTargetBand = type === 'WEIGHT' ? computeNormalWeightBand(heightCm) : null
  const typedLogs = logs.filter((log) => log.type === type)

  if (typedLogs.length === 0) {
    return {
      count: 0,
      avgPrimary: null,
      avgSecondary: null,
      minPrimary: null,
      maxPrimary: null,
      inTargetCount: 0,
      evaluableCount: 0,
      complianceRate: null,
      weightTargetBand,
    }
  }

  let primarySum = 0
  let minPrimary = Number.POSITIVE_INFINITY
  let maxPrimary = Number.NEGATIVE_INFINITY
  let secondarySum = 0
  let secondaryCount = 0
  let inTargetCount = 0
  let evaluableCount = 0

  for (const log of typedLogs) {
    primarySum += log.valuePrimary
    if (log.valuePrimary < minPrimary) minPrimary = log.valuePrimary
    if (log.valuePrimary > maxPrimary) maxPrimary = log.valuePrimary

    if (typeof log.valueSecondary === 'number' && Number.isFinite(log.valueSecondary)) {
      secondarySum += log.valueSecondary
      secondaryCount += 1
    }

    const inTarget = isVitalInTarget(log, heightCm)
    if (inTarget !== null) {
      evaluableCount += 1
      if (inTarget) inTargetCount += 1
    }
  }

  return {
    count: typedLogs.length,
    avgPrimary: round1(primarySum / typedLogs.length),
    avgSecondary: secondaryCount > 0 ? round1(secondarySum / secondaryCount) : null,
    minPrimary: round1(minPrimary),
    maxPrimary: round1(maxPrimary),
    inTargetCount,
    evaluableCount,
    complianceRate: evaluableCount > 0 ? Math.round((inTargetCount / evaluableCount) * 100) : null,
    weightTargetBand,
  }
}
