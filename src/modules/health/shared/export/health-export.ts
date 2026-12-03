export interface ExportableReportMetric {
  readonly rawName: string
  readonly valueText: string
  readonly unit: string | null
  readonly referenceRange: string | null
  readonly flag: string
  readonly metric?: { readonly category: string | null } | null
}

export interface ExportableVitalLog {
  readonly id?: string
  readonly type: string
  readonly measuredAt: Date | string
  readonly context: string | null
  readonly valuePrimary: number
  readonly valueSecondary: number | null
  readonly heartRate: number | null
  readonly unit: string
  readonly note?: string | null
}

export interface ExportableFollowUp {
  readonly id: string
  readonly title: string
  readonly dueDate: Date | string
  readonly status: string
  readonly note?: string | null
}

const FLAG_LABELS: Record<string, string> = {
  NORMAL: '正常',
  HIGH: '偏高',
  LOW: '偏低',
  ABNORMAL: '异常',
  UNKNOWN: '未知',
}

const VITAL_LABELS: Record<string, string> = {
  BLOOD_PRESSURE: '血压',
  BLOOD_GLUCOSE: '血糖',
  WEIGHT: '体重',
  HEART_RATE: '心率',
  SPO2: '血氧',
}

export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

export function sanitizeFileName(name: string, fallback = 'health-export'): string {
  const cleaned = name.replace(/[\\/:*?"<>|]/g, '_').trim()
  return cleaned || fallback
}

export function triggerTextDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function buildReportMetricsCsv(metrics: readonly ExportableReportMetric[]): string {
  const header = ['分类', '指标名称', '结果', '单位', '参考范围', '状态标记'].map(escapeCsvCell).join(',')
  const rows = metrics.map((metric) =>
    [
      metric.metric?.category ?? '未分类',
      metric.rawName,
      metric.valueText,
      metric.unit ?? '',
      metric.referenceRange ?? '',
      FLAG_LABELS[metric.flag] ?? metric.flag,
    ]
      .map(escapeCsvCell)
      .join(',')
  )
  return `\uFEFF${[header, ...rows].join('\r\n')}`
}

export function buildVitalsCsv(logs: readonly ExportableVitalLog[]): string {
  const header = ['时间', '类型', '场景', '主值', '次值', '脉搏', '单位', '备注'].map(escapeCsvCell).join(',')
  const rows = logs.map((log) => {
    const measuredIso = new Date(log.measuredAt).toISOString().replace('T', ' ').slice(0, 16)
    return [
      measuredIso,
      VITAL_LABELS[log.type] ?? log.type,
      log.context ?? '',
      String(log.valuePrimary),
      log.valueSecondary !== null ? String(log.valueSecondary) : '',
      log.heartRate !== null ? String(log.heartRate) : '',
      log.unit,
      log.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  })
  return `\uFEFF${[header, ...rows].join('\r\n')}`
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

function formatUtcDateYmd(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}${month}${day}`
}

function formatUtcTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

export function buildFollowUpsIcs(personName: string, followUps: readonly ExportableFollowUp[]): string {
  const pending = followUps.filter((item) => item.status === 'PENDING')
  const dtStamp = formatUtcTimestamp(new Date())

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StartBasic//FamilyHealth//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]

  for (const item of pending) {
    const due = new Date(item.dueDate)
    if (Number.isNaN(due.getTime())) continue
    const startDate = new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate()))
    const endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000)

    lines.push(
      'BEGIN:VEVENT',
      `UID:health-followup-${item.id}@start-basic.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${formatUtcDateYmd(startDate)}`,
      `DTEND;VALUE=DATE:${formatUtcDateYmd(endDate)}`,
      `SUMMARY:${escapeIcsText(`[健康复查] ${personName} - ${item.title}`)}`
    )
    if (item.note) {
      lines.push(`DESCRIPTION:${escapeIcsText(item.note)}`)
    }
    lines.push(
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`${personName} 明日复查提醒：${item.title}`)}`,
      'END:VALARM',
      'END:VEVENT'
    )
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}
