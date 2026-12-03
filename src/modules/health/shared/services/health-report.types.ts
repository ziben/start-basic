import type { Prisma } from '~/generated/prisma/client'
import type { ParsedHealthMetricFlag, SkippedLine } from '../ocr/parse-health-report-text'

export type HealthReportTypeValue = 'ANNUAL_EXAM' | 'OUTPATIENT_LAB' | 'IMAGING'
export type HealthFindingSeverityValue = 'NORMAL' | 'WATCH' | 'FOLLOW_UP' | 'URGENT'

export interface CreateHealthReportInput {
  readonly title: string
  readonly personId: string
  readonly examDate?: string
  readonly institution?: string
  readonly reportType?: HealthReportTypeValue
  readonly summaryText?: string
  readonly sourceFileName?: string
  readonly ocrText: string
}

export interface UpdateHealthReportInput {
  readonly title?: string
  readonly personId?: string | null
  readonly examDate?: string | null
  readonly institution?: string | null
  readonly reportType?: HealthReportTypeValue
  readonly summaryText?: string | null
}

export interface AddHealthFindingInput {
  readonly bodyPart: string
  readonly title: string
  readonly detail: string
  readonly severity?: HealthFindingSeverityValue
  readonly followUpMonths?: number
}

export interface AddHealthMetricInput {
  readonly rawName: string
  readonly valueText: string
  readonly unit?: string | null
  readonly referenceRange?: string | null
  readonly flag?: ParsedHealthMetricFlag
}

export interface UpdateHealthMetricInput {
  readonly valueText?: string
  readonly unit?: string | null
  readonly referenceRange?: string | null
  readonly flag?: ParsedHealthMetricFlag
}

export interface ExtractHealthFileTextInput {
  readonly fileName: string
  readonly mimeType?: string
  readonly textContent?: string
  readonly fileBase64?: string
}

export interface PreviewHealthReportInput {
  readonly ocrText: string
  readonly sourceFileName?: string
  readonly personId?: string
  readonly examDate?: string
}

export interface HealthReportPreviewMetric {
  readonly rawLine: string
  readonly rawName: string
  readonly valueText: string
  readonly unit?: string
  readonly referenceRange?: string
  readonly flag: ParsedHealthMetricFlag
}

export interface HealthReportPreview {
  readonly metricCount: number
  readonly metrics: HealthReportPreviewMetric[]
  readonly skippedLines: SkippedLine[]
}

export interface ListHealthReportsInput {
  readonly page?: number
  readonly pageSize?: number
  readonly filter?: string
  readonly personId?: string
}

export interface HealthReportListItem {
  readonly id: string
  readonly title: string
  readonly examDate: Date | null
  readonly institution: string | null
  readonly reportType: string
  readonly summaryText: string | null
  readonly sourceFileName: string | null
  readonly person: { readonly id: string; readonly name: string } | null
  readonly status: string
  readonly metricCount: number
  readonly abnormalCount: number
  readonly createdAt: Date
  readonly updatedAt: Date
}

export interface CompareHealthReportsInput {
  readonly leftReportId: string
  readonly rightReportId: string
}

export type CompareMetricChangeStatus =
  | 'NEW_ABNORMAL'
  | 'PERSISTENT_ABNORMAL'
  | 'RESOLVED'
  | 'STABLE_NORMAL'
  | 'MISSING_SIDE'
  | 'UNKNOWN'

export interface HealthMetricTrendInput {
  readonly personId: string
  readonly metricCode?: string
}

export interface HealthMetricTrendOption {
  readonly code: string
  readonly name: string
  readonly category: string | null
  readonly unit: string | null
  readonly pointCount: number
}

export interface HealthMetricTrendPoint {
  readonly reportId: string
  readonly reportTitle: string
  readonly examDate: Date | null
  readonly dateLabel: string
  readonly valueText: string
  readonly numericValue: number | null
  readonly normalizedValue: number | null
  readonly unitConverted: boolean
  readonly unit: string | null
  readonly referenceRange: string | null
  readonly referenceMin: number | null
  readonly referenceMax: number | null
  readonly flag: string
}

export interface HealthMetricTrendReferenceBand {
  readonly min: number | null
  readonly max: number | null
  readonly unit: string | null
}

export interface HealthTrendMedicationEvent {
  readonly id: string
  readonly name: string
  readonly dosage: string | null
  readonly status: string
  readonly startDate: Date
  readonly endDate: Date | null
  readonly dateLabel: string
}

export interface HealthMetricTrendResult {
  readonly person: { readonly id: string; readonly name: string }
  readonly selectedMetricCode: string | null
  readonly targetUnit: string | null
  readonly referenceBand: HealthMetricTrendReferenceBand
  readonly metrics: HealthMetricTrendOption[]
  readonly points: HealthMetricTrendPoint[]
  readonly medicationEvents: HealthTrendMedicationEvent[]
}

export type HealthMetricCatalogEntity = Prisma.HealthMetricCatalogGetPayload<Record<string, never>>
export type HealthReportFindingEntity = Prisma.HealthReportFindingGetPayload<Record<string, never>>
export type HealthReportWithMetrics = Prisma.HealthReportGetPayload<{
  include: {
    person: true
    metrics: {
      include: {
        metric: true
      }
    }
  }
}> & { findings?: HealthReportFindingEntity[] }

export interface PreviousReportSummary {
  readonly id: string
  readonly title: string
  readonly examDate: Date | null
}
