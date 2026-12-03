import type { ParsedHealthMetricFlag } from '../../../shared/ocr/parse-health-report-text'
import type { HealthFindingSeverityValue } from '../../../shared/services/health-report.service'
import type { HealthReportTypeOption } from '../../../shared/hooks/use-health-reports'

export interface ReportEditDraft {
  readonly title: string
  readonly personId: string
  readonly examDate: string
  readonly institution: string
  readonly reportType: HealthReportTypeOption
  readonly summaryText: string
}

export interface MetricEditDraft {
  readonly id: string
  readonly rawName: string
  readonly valueText: string
  readonly unit: string
  readonly referenceRange: string
  readonly flag: ParsedHealthMetricFlag
}

export interface MetricAddDraft {
  readonly rawName: string
  readonly valueText: string
  readonly unit: string
  readonly referenceRange: string
  readonly flag: ParsedHealthMetricFlag
}

export interface FindingAddDraft {
  readonly bodyPart: string
  readonly title: string
  readonly detail: string
  readonly severity: HealthFindingSeverityValue
  readonly followUpMonths: string
}

export interface ReportMetricRow {
  readonly id: string
  readonly rawName: string
  readonly valueText: string
  readonly unit: string | null
  readonly referenceRange: string | null
  readonly flag: string
  readonly metric?: { readonly category: string | null } | null
}

export interface ReportFindingRow {
  readonly id: string
  readonly bodyPart: string
  readonly title: string
  readonly detail: string
  readonly severity: string
  readonly followUpMonths: number | null
}

export const ABNORMAL_SET = new Set(['LOW', 'HIGH', 'ABNORMAL'])
export const UNCATEGORIZED = '__UNCATEGORIZED__'

export function computeDueDateIso(baseDate: Date | string | null | undefined, months?: number | null): string {
  const date = baseDate ? new Date(baseDate) : new Date()
  const addMonths = months && months > 0 ? months : 6
  date.setMonth(date.getMonth() + addMonths)
  return date.toISOString().slice(0, 10)
}

export function flagVariant(flag: string): 'outline' | 'secondary' | 'destructive' {
  if (flag === 'NORMAL') return 'outline'
  if (flag === 'UNKNOWN') return 'secondary'
  return 'destructive'
}

export function formatDate(value: Date | string | null): string {
  if (!value) return '未填写体检日期'
  return new Date(value).toLocaleDateString('zh-CN')
}

export function formatFlag(flag: string): string {
  const labels: Record<string, string> = {
    LOW: '偏低',
    NORMAL: '正常',
    HIGH: '偏高',
    ABNORMAL: '异常',
    UNKNOWN: '未识别',
  }
  return labels[flag] ?? flag
}

export function severityVariant(severity: string): 'outline' | 'destructive' {
  return severity === 'NORMAL' ? 'outline' : 'destructive'
}

export function formatSeverity(severity: string): string {
  const labels: Record<string, string> = {
    NORMAL: '未见异常',
    WATCH: '观察',
    FOLLOW_UP: '建议复查',
    URGENT: '优先就诊',
  }
  return labels[severity] ?? severity
}

export function formatReportType(type: string): string {
  const labels: Record<string, string> = {
    ANNUAL_EXAM: '年度体检',
    OUTPATIENT_LAB: '门诊化验',
    IMAGING: '影像超声',
  }
  return labels[type] ?? type
}
