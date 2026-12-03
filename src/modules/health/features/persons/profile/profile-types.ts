import type { HealthCareService } from '../../../shared/services/health-care.service'
import type { HealthPersonService } from '../../../shared/services/health-person.service'

export type HealthPersonProfileData = Awaited<ReturnType<typeof HealthPersonService.getProfileForUser>>
export type HealthVitalTypeValue = Parameters<typeof HealthCareService.createVitalForUser>[1]['type']

export const VITAL_OPTIONS: Array<{ value: HealthVitalTypeValue; label: string; unit: string }> = [
  { value: 'BLOOD_PRESSURE', label: '血压', unit: 'mmHg' },
  { value: 'BLOOD_GLUCOSE', label: '血糖', unit: 'mmol/L' },
  { value: 'WEIGHT', label: '体重', unit: 'kg' },
  { value: 'HEART_RATE', label: '心率', unit: '次/分' },
  { value: 'SPO2', label: '血氧', unit: '%' },
]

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
