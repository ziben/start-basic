import { describe, expect, it } from 'vitest'
import { buildFollowUpsIcs, buildReportMetricsCsv, buildVitalsCsv, escapeCsvCell, sanitizeFileName } from './health-export'

describe('health-export', () => {
  it('escapes formula prefixes and builds BOM-prefixed report metrics CSV', () => {
    expect(escapeCsvCell('=SUM(A1)')).toBe('"\'=SUM(A1)"')
    expect(sanitizeFileName('2026/体检:报告*')).toBe('2026_体检_报告_')

    const csv = buildReportMetricsCsv([
      {
        rawName: '空腹血糖',
        valueText: '6.8',
        unit: 'mmol/L',
        referenceRange: '3.9-6.1',
        flag: 'HIGH',
        metric: { category: '血糖代谢' },
      },
    ])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"分类","指标名称","结果","单位","参考范围","状态标记"')
    expect(csv).toContain('"血糖代谢","空腹血糖","6.8","mmol/L","3.9-6.1","偏高"')
  })

  it('builds vitals CSV with primary, secondary, and heart rate columns', () => {
    const csv = buildVitalsCsv([
      {
        type: 'BLOOD_PRESSURE',
        measuredAt: '2026-05-30T08:15:00.000Z',
        context: '晨起',
        valuePrimary: 130,
        valueSecondary: 82,
        heartRate: 70,
        unit: 'mmHg',
        note: '静息测量',
      },
    ])
    expect(csv).toContain('"2026-05-30 08:15","血压","晨起","130","82","70","mmHg","静息测量"')
  })

  it('exports only pending follow-ups into RFC 5545 ICS calendar with VALARM', () => {
    const ics = buildFollowUpsIcs('父亲', [
      {
        id: 'fu-1',
        title: '复查甲状腺,超声;随访',
        dueDate: '2026-12-20T00:00:00.000Z',
        status: 'PENDING',
        note: '空腹\n携带旧片',
      },
      {
        id: 'fu-2',
        title: '已完成复查',
        dueDate: '2026-10-01T00:00:00.000Z',
        status: 'COMPLETED',
      },
    ])

    expect(ics).toContain('BEGIN:VCALENDAR\r\n')
    expect(ics).toContain('UID:health-followup-fu-1@start-basic.local')
    expect(ics).toContain('DTSTART;VALUE=DATE:20261220')
    expect(ics).toContain('DTEND;VALUE=DATE:20261221')
    expect(ics).toContain('SUMMARY:[健康复查] 父亲 - 复查甲状腺\\,超声\\;随访')
    expect(ics).toContain('DESCRIPTION:空腹\\n携带旧片')
    expect(ics).toContain('TRIGGER:-P1D')
    expect(ics).not.toContain('fu-2')
  })
})
