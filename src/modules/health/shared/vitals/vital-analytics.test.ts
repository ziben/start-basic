import { describe, expect, it } from 'vitest'
import {
  computeNormalWeightBand,
  computeVitalPeriodStats,
  filterVitalsByWindow,
  isVitalInTarget,
} from './vital-analytics'

describe('vital-analytics', () => {
  const nowMs = new Date('2026-06-01T12:00:00.000Z').getTime()

  it('filters vital logs by type and time window', () => {
    const logs = [
      { id: '1', type: 'BLOOD_PRESSURE', measuredAt: '2026-05-30T08:00:00.000Z', valuePrimary: 128, valueSecondary: 82 },
      { id: '2', type: 'BLOOD_PRESSURE', measuredAt: '2026-05-01T08:00:00.000Z', valuePrimary: 138, valueSecondary: 88 },
      { id: '3', type: 'WEIGHT', measuredAt: '2026-05-30T08:00:00.000Z', valuePrimary: 68 },
    ]

    expect(filterVitalsByWindow(logs, 'BLOOD_PRESSURE', 7, nowMs).map((l) => l.id)).toEqual(['1'])
    expect(filterVitalsByWindow(logs, 'BLOOD_PRESSURE', 60, nowMs).map((l) => l.id)).toEqual(['1', '2'])
  })

  it('evaluates clinical target thresholds across vital types', () => {
    expect(isVitalInTarget({ type: 'BLOOD_PRESSURE', measuredAt: '', valuePrimary: 135, valueSecondary: 85 })).toBe(true)
    expect(isVitalInTarget({ type: 'BLOOD_PRESSURE', measuredAt: '', valuePrimary: 142, valueSecondary: 85 })).toBe(false)

    expect(isVitalInTarget({ type: 'BLOOD_GLUCOSE', measuredAt: '', context: '空腹', valuePrimary: 5.8 })).toBe(true)
    expect(isVitalInTarget({ type: 'BLOOD_GLUCOSE', measuredAt: '', context: '空腹', valuePrimary: 6.5 })).toBe(false)
    expect(isVitalInTarget({ type: 'BLOOD_GLUCOSE', measuredAt: '', context: '餐后2小时', valuePrimary: 7.4 })).toBe(true)

    expect(isVitalInTarget({ type: 'SPO2', measuredAt: '', valuePrimary: 97 })).toBe(true)
    expect(isVitalInTarget({ type: 'SPO2', measuredAt: '', valuePrimary: 93 })).toBe(false)

    expect(isVitalInTarget({ type: 'HEART_RATE', measuredAt: '', valuePrimary: 72 })).toBe(true)
    expect(isVitalInTarget({ type: 'HEART_RATE', measuredAt: '', valuePrimary: 112 })).toBe(false)

    expect(computeNormalWeightBand(170)).toEqual({ minKg: 53.5, maxKg: 69.4 })
    expect(isVitalInTarget({ type: 'WEIGHT', measuredAt: '', valuePrimary: 65 }, 170)).toBe(true)
    expect(isVitalInTarget({ type: 'WEIGHT', measuredAt: '', valuePrimary: 65 }, null)).toBeNull()
  })

  it('computes averages, extremes, and compliance rate for a period', () => {
    const stats = computeVitalPeriodStats(
      [
        { type: 'BLOOD_PRESSURE', measuredAt: '2026-05-29T08:00:00Z', valuePrimary: 130, valueSecondary: 80 },
        { type: 'BLOOD_PRESSURE', measuredAt: '2026-05-30T08:00:00Z', valuePrimary: 144, valueSecondary: 92 },
        { type: 'BLOOD_PRESSURE', measuredAt: '2026-05-31T08:00:00Z', valuePrimary: 125, valueSecondary: 78 },
      ],
      'BLOOD_PRESSURE'
    )

    expect(stats).toMatchObject({
      count: 3,
      avgPrimary: 133,
      avgSecondary: 83.3,
      minPrimary: 125,
      maxPrimary: 144,
      inTargetCount: 2,
      evaluableCount: 3,
      complianceRate: 67,
      weightTargetBand: null,
    })
  })
})
