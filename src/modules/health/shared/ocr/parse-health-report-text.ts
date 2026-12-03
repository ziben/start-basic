export type ParsedHealthMetricFlag = 'LOW' | 'NORMAL' | 'HIGH' | 'ABNORMAL' | 'UNKNOWN'

export interface ParsedHealthMetric {
  readonly rawName: string
  readonly valueText: string
  readonly numericValue?: number
  readonly unit?: string
  readonly referenceRange?: string
  readonly flag: ParsedHealthMetricFlag
  readonly rawLine: string
  readonly orderIndex: number
}

const knownFlags = new Map<string, ParsedHealthMetricFlag>([
  ['低', 'LOW'],
  ['偏低', 'LOW'],
  ['↓', 'LOW'],
  ['L', 'LOW'],
  ['高', 'HIGH'],
  ['偏高', 'HIGH'],
  ['↑', 'HIGH'],
  ['H', 'HIGH'],
  ['正常', 'NORMAL'],
  ['阴性', 'NORMAL'],
  ['阴性(-)', 'NORMAL'],
  ['阳性', 'ABNORMAL'],
  ['阳性(+)', 'ABNORMAL'],
  ['弱阳性', 'ABNORMAL'],
  ['±', 'ABNORMAL'],
  ['+-', 'ABNORMAL'],
  ['+', 'ABNORMAL'],
  ['++', 'ABNORMAL'],
  ['+++', 'ABNORMAL'],
  ['异常', 'ABNORMAL'],
])

const ignoredLinePattern = /^(项目|指标|名称|参考范围|单位|结果|检验|报告|姓名|性别|年龄|科室|医生|样本)/i
const valueTokenPattern = /^([<>≤≥]?\s*-?\d+(?:\.\d+)?|阴性\(-\)|阴性|弱阳性|阳性\(\+\)|阳性|未见异常|正常|异常|±|\+-|\+{1,3})$/
const valuePattern = /^(.+?)\s+([<>≤≥]?\s*-?\d+(?:\.\d+)?|阴性\(-\)|阴性|弱阳性|阳性\(\+\)|阳性|未见异常|正常|异常|±|\+-|\+{1,3})\s*(.*)$/
const rangePattern = /^[<>≤≥]?\s*-?\d+(?:\.\d+)?\s*(?:[-~—至]\s*[<>≤≥]?\s*-?\d+(?:\.\d+)?)$/
const minMaxRangePattern = /^(-?\d+(?:\.\d+)?)\s*[-~—至]\s*(-?\d+(?:\.\d+)?)$/
const upperBoundRangePattern = /^(<|<=|≤)\s*(-?\d+(?:\.\d+)?)$/
const lowerBoundRangePattern = /^(>|>=|≥)\s*(-?\d+(?:\.\d+)?)$/

function isReferenceRangeToken(part: string): boolean {
  const clean = part.replace(/\s+/g, '')
  return rangePattern.test(clean) || upperBoundRangePattern.test(clean) || lowerBoundRangePattern.test(clean)
}

export function parseHealthReportText(text: string): ParsedHealthMetric[] {
  return parseHealthReportTextDetailed(text).metrics
}

export type SkippedLineReason = '非指标行' | '无法识别数值'

export interface SkippedLine {
  readonly rawLine: string
  readonly reason: SkippedLineReason
}

export interface HealthReportParseResult {
  readonly metrics: ParsedHealthMetric[]
  readonly skippedLines: SkippedLine[]
}

export function parseHealthReportTextDetailed(text: string): HealthReportParseResult {
  const metrics: ParsedHealthMetric[] = []
  const skippedLines: SkippedLine[] = []

  for (const rawLine of text.split(/\r?\n/)) {
    const trimmedRaw = rawLine.trim()
    if (!trimmedRaw) continue

    const normalizedForHeader = trimmedRaw.replace(/[\t,]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (ignoredLinePattern.test(normalizedForHeader)) {
      skippedLines.push({ rawLine: normalizedForHeader, reason: '非指标行' })
      continue
    }

    const metric =
      parseDelimitedLine(trimmedRaw, metrics.length) ??
      parseMetricLine(normalizedForHeader, metrics.length)

    if (!metric) {
      skippedLines.push({ rawLine: normalizedForHeader, reason: '无法识别数值' })
      continue
    }

    metrics.push(metric)
  }

  return { metrics, skippedLines }
}

function splitCsvColumns(line: string): string[] | null {
  const delimiter = line.includes('\t') ? '\t' : line.includes(',') ? ',' : null
  if (!delimiter) return null

  const columns: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
      continue
    }
    if (char === delimiter && !inQuotes) {
      columns.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  columns.push(current.trim())

  return columns.filter((col) => col.length > 0)
}

function parseDelimitedLine(rawLine: string, orderIndex: number): ParsedHealthMetric | null {
  const cols = splitCsvColumns(rawLine)
  if (!cols || cols.length < 2) return null

  const rawName = cleanupName(cols[0])
  if (!rawName || rawName.length > 40) return null

  const valueCandidate = cols[1].replace(/\s+/g, '')
  if (!valueTokenPattern.test(cols[1].trim()) && !valueTokenPattern.test(valueCandidate)) {
    return null
  }

  const valueText = valueCandidate
  const tail = cols.slice(2).join(' ').trim()
  const numericValue = parseNumericValue(valueText)
  const unit = extractUnit(tail)
  const referenceRange = extractReferenceRange(tail)
  const explicitFlag = extractFlag(tail, valueText)
  const flag = explicitFlag !== 'UNKNOWN' ? explicitFlag : inferFlagFromRange(numericValue, referenceRange)

  return {
    rawName,
    valueText,
    numericValue,
    unit,
    referenceRange,
    flag,
    rawLine: cols.join(' '),
    orderIndex,
  }
}

function parseMetricLine(line: string, orderIndex: number): ParsedHealthMetric | null {
  const match = line.match(valuePattern)
  if (!match) return null

  const rawName = cleanupName(match[1])
  const valueText = match[2].replace(/\s+/g, '')
  const tail = match[3]?.trim() ?? ''

  if (!rawName || rawName.length > 40) return null

  const numericValue = parseNumericValue(valueText)
  const unit = extractUnit(tail)
  const referenceRange = extractReferenceRange(tail)
  const explicitFlag = extractFlag(tail, valueText)
  const flag = explicitFlag !== 'UNKNOWN' ? explicitFlag : inferFlagFromRange(numericValue, referenceRange)

  return {
    rawName,
    valueText,
    numericValue,
    unit,
    referenceRange,
    flag,
    rawLine: line,
    orderIndex,
  }
}

export function inferFlagFromRange(
  numericValue: number | undefined,
  referenceRange: string | undefined
): ParsedHealthMetricFlag {
  if (numericValue === undefined || !Number.isFinite(numericValue) || !referenceRange) {
    return 'UNKNOWN'
  }

  const clean = referenceRange.replace(/\s+/g, '')
  const minMax = clean.match(minMaxRangePattern)
  if (minMax) {
    const min = Number(minMax[1])
    const max = Number(minMax[2])
    if (Number.isFinite(min) && Number.isFinite(max) && min <= max) {
      if (numericValue < min) return 'LOW'
      if (numericValue > max) return 'HIGH'
      return 'NORMAL'
    }
  }

  const upper = clean.match(upperBoundRangePattern)
  if (upper) {
    const max = Number(upper[2])
    if (Number.isFinite(max)) {
      const strict = upper[1] === '<'
      const isNormal = strict ? numericValue < max : numericValue <= max
      return isNormal ? 'NORMAL' : 'HIGH'
    }
  }

  const lower = clean.match(lowerBoundRangePattern)
  if (lower) {
    const min = Number(lower[2])
    if (Number.isFinite(min)) {
      const strict = lower[1] === '>'
      const isNormal = strict ? numericValue > min : numericValue >= min
      return isNormal ? 'NORMAL' : 'LOW'
    }
  }

  return 'UNKNOWN'
}

function cleanupName(name: string): string {
  return name
    .replace(/^[\d.、\s]+/, '')
    .replace(/[:：]$/, '')
    .trim()
}

export function parseNumericValue(valueText: string): number | undefined {
  const match = valueText.match(/-?\d+(?:\.\d+)?/)
  if (!match) return undefined

  const value = Number(match[0])
  return Number.isFinite(value) ? value : undefined
}

function extractFlag(tail: string, valueText: string): ParsedHealthMetricFlag {
  const valueFlag = matchFlag(valueText)
  if (valueFlag !== 'UNKNOWN') return valueFlag

  const tailFlag = tail
    .split(/\s+/)
    .map(matchFlag)
    .find((flag) => flag !== 'UNKNOWN')

  return tailFlag ?? 'UNKNOWN'
}

function extractReferenceRange(tail: string): string | undefined {
  return splitTail(tail)
    .find((part) => isReferenceRangeToken(part))
    ?.replace(/\s+/g, '')
}

function extractUnit(tail: string): string | undefined {
  const unit = splitTail(tail).find((part) => isUnitToken(part))
  return unit || undefined
}

function splitTail(tail: string): string[] {
  return tail
    .replace(/[()（）]/g, ' ')
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

function isUnitToken(part: string): boolean {
  if (isReferenceRangeToken(part)) return false
  if (matchFlag(part) !== 'UNKNOWN') return false
  return /[/%a-zA-Zμµ]/.test(part)
}

function matchFlag(token: string): ParsedHealthMetricFlag {
  const trimmed = token.trim()

  for (const [keyword, flag] of knownFlags) {
    if (trimmed === keyword) return flag
  }

  if (trimmed.includes('偏高')) return 'HIGH'
  if (trimmed.includes('偏低')) return 'LOW'
  if (trimmed.includes('异常')) return 'ABNORMAL'
  if (trimmed.includes('正常')) return 'NORMAL'

  return 'UNKNOWN'
}
