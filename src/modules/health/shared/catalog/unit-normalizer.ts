export interface UnitConversionResult {
  readonly value: number
  readonly converted: boolean
}

export interface ReferenceRangeBounds {
  readonly min: number | null
  readonly max: number | null
}

interface ConversionRule {
  readonly metrics: readonly string[] | '*'
  readonly from: string
  readonly to: string
  readonly factor: number
}

const CONVERSION_RULES: readonly ConversionRule[] = [
  // 血糖：1 mmol/L = 18.0182 mg/dL
  { metrics: ['fpg', 'ppg_2h', 'glucose'], from: 'mmol/l', to: 'mg/dl', factor: 18.0182 },
  // 胆固醇：1 mmol/L = 38.67 mg/dL
  { metrics: ['tc', 'hdl_c', 'ldl_c'], from: 'mmol/l', to: 'mg/dl', factor: 38.67 },
  // 甘油三酯：1 mmol/L = 88.57 mg/dL
  { metrics: ['tg'], from: 'mmol/l', to: 'mg/dl', factor: 88.57 },
  // 胆红素：1 mg/dL = 17.104 μmol/L
  { metrics: ['tbil', 'dbil', 'ibil'], from: 'mg/dl', to: 'umol/l', factor: 17.104 },
  // 肌酐：1 mg/dL = 88.4 μmol/L
  { metrics: ['crea'], from: 'mg/dl', to: 'umol/l', factor: 88.4 },
  // 尿酸：1 mg/dL = 59.48 μmol/L
  { metrics: ['ua'], from: 'mg/dl', to: 'umol/l', factor: 59.48 },
  // 尿素氮：1 mmol/L = 2.801 mg/dL
  { metrics: ['bun'], from: 'mmol/l', to: 'mg/dl', factor: 2.801 },
  // 通用质量浓度换算
  { metrics: '*', from: 'g/dl', to: 'g/l', factor: 10 },
  { metrics: '*', from: 'mg/dl', to: 'mg/l', factor: 10 },
  { metrics: '*', from: 'ug/l', to: 'ng/ml', factor: 1 },
]

export function normalizeUnitKey(unit: string | null | undefined): string {
  if (!unit) return ''
  let normalized = unit.replace(/\s+/g, '').toLowerCase()
  normalized = normalized.replace(/[µμ]/g, 'u')
  normalized = normalized.replace(/^[×✕*x]+(?=10\^)/, '')
  normalized = normalized.replace(/10\*(?=\d)/g, '10^')
  normalized = normalized.replace(/10\^(\d+)/g, '10^$1')
  if (normalized === 'iu/l') {
    normalized = 'u/l'
  }
  return normalized
}

function roundToFour(value: number): number {
  return Number(value.toFixed(4))
}

export function convertMetricValue(
  value: number,
  fromUnit: string | null | undefined,
  toUnit: string | null | undefined,
  metricCode?: string
): UnitConversionResult | null {
  if (!Number.isFinite(value)) return null

  const fromKey = normalizeUnitKey(fromUnit)
  const toKey = normalizeUnitKey(toUnit)

  if (!fromKey || !toKey) {
    if (!fromKey && !toKey) return { value, converted: false }
    return null
  }

  if (fromKey === toKey) {
    return { value, converted: false }
  }

  const normalizedMetric = metricCode?.trim().toLowerCase()
  for (const rule of CONVERSION_RULES) {
    if (rule.metrics !== '*' && (!normalizedMetric || !rule.metrics.includes(normalizedMetric))) {
      continue
    }
    if (rule.from === fromKey && rule.to === toKey) {
      return { value: roundToFour(value * rule.factor), converted: true }
    }
    if (rule.to === fromKey && rule.from === toKey) {
      return { value: roundToFour(value / rule.factor), converted: true }
    }
  }

  return null
}

const MIN_MAX_PATTERN = /^(-?\d+(?:\.\d+)?)\s*[-~—至]\s*(-?\d+(?:\.\d+)?)$/
const UPPER_PATTERN = /^(?:<|<=|≤)\s*(-?\d+(?:\.\d+)?)$/
const LOWER_PATTERN = /^(?:>|>=|≥)\s*(-?\d+(?:\.\d+)?)$/

export function parseReferenceRangeBounds(referenceRange: string | null | undefined): ReferenceRangeBounds | null {
  if (!referenceRange) return null
  const clean = referenceRange.replace(/\s+/g, '')
  if (!clean) return null

  const minMax = clean.match(MIN_MAX_PATTERN)
  if (minMax) {
    const min = Number(minMax[1])
    const max = Number(minMax[2])
    if (Number.isFinite(min) && Number.isFinite(max) && min <= max) {
      return { min, max }
    }
  }

  const upper = clean.match(UPPER_PATTERN)
  if (upper) {
    const max = Number(upper[1])
    if (Number.isFinite(max)) {
      return { min: null, max }
    }
  }

  const lower = clean.match(LOWER_PATTERN)
  if (lower) {
    const min = Number(lower[1])
    if (Number.isFinite(min)) {
      return { min, max: null }
    }
  }

  return null
}
