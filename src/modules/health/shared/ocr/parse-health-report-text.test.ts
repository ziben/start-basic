import { describe, expect, it } from 'vitest'
import { ManualTextOcrProvider } from './manual-text-ocr-provider'
import { inferFlagFromRange, parseHealthReportText } from './parse-health-report-text'

describe('parseHealthReportText', () => {
  it('extracts numeric health metrics from common OCR lines', () => {
    const metrics = parseHealthReportText(`
      项目 结果 单位 参考范围
      白细胞 6.21 10^9/L 3.5-9.5 正常
      谷丙转氨酶 58 U/L 0-40 偏高
      血红蛋白 118 g/L 130-175 偏低
    `)

    expect(metrics).toHaveLength(3)
    expect(metrics[0]).toMatchObject({
      rawName: '白细胞',
      valueText: '6.21',
      numericValue: 6.21,
      unit: '10^9/L',
      referenceRange: '3.5-9.5',
      flag: 'NORMAL',
    })
    expect(metrics[1]).toMatchObject({ rawName: '谷丙转氨酶', flag: 'HIGH' })
    expect(metrics[2]).toMatchObject({ rawName: '血红蛋白', flag: 'LOW' })
  })

  it('supports qualitative results', () => {
    const metrics = parseHealthReportText('尿蛋白 阴性 阴性 正常\n幽门螺杆菌 阳性 阴性 异常')

    expect(metrics).toHaveLength(2)
    expect(metrics[0]).toMatchObject({ rawName: '尿蛋白', valueText: '阴性', flag: 'NORMAL' })
    expect(metrics[1]).toMatchObject({ rawName: '幽门螺杆菌', valueText: '阳性', flag: 'ABNORMAL' })
  })

  it('supports semi-quantitative results and multiplication unit notation', () => {
    const metrics = parseHealthReportText(`
      尿隐血 ± 阴性
      尿白细胞 ++ 阴性
      尿糖 弱阳性 阴性
      白细胞 5.8 ×10^9/L 3.5-9.5 正常
    `)

    expect(metrics).toHaveLength(4)
    expect(metrics[0]).toMatchObject({ rawName: '尿隐血', valueText: '±', flag: 'ABNORMAL' })
    expect(metrics[1]).toMatchObject({ rawName: '尿白细胞', valueText: '++', flag: 'ABNORMAL' })
    expect(metrics[2]).toMatchObject({ rawName: '尿糖', valueText: '弱阳性', flag: 'ABNORMAL' })
    expect(metrics[3]).toMatchObject({ rawName: '白细胞', unit: '×10^9/L', flag: 'NORMAL' })
  })

  it('parses CSV and TSV lines and infers flags from reference ranges', () => {
    const metrics = parseHealthReportText(`
      项目,结果,单位,参考范围
      "总胆固醇",5.8,mmol/L,2.8-5.2
      空腹血糖\t4.9\tmmol/L\t3.9-6.1
      甘油三酯,1.9,mmol/L,<1.7
    `)

    expect(metrics).toHaveLength(3)
    expect(metrics[0]).toMatchObject({
      rawName: '总胆固醇',
      valueText: '5.8',
      numericValue: 5.8,
      unit: 'mmol/L',
      referenceRange: '2.8-5.2',
      flag: 'HIGH',
    })
    expect(metrics[1]).toMatchObject({
      rawName: '空腹血糖',
      numericValue: 4.9,
      flag: 'NORMAL',
    })
    expect(metrics[2]).toMatchObject({
      rawName: '甘油三酯',
      numericValue: 1.9,
      referenceRange: '<1.7',
      flag: 'HIGH',
    })
  })

  it('infers low, normal, and high flags across range formats', () => {
    expect(inferFlagFromRange(120, '130-175')).toBe('LOW')
    expect(inferFlagFromRange(150, '130-175')).toBe('NORMAL')
    expect(inferFlagFromRange(190, '130-175')).toBe('HIGH')
    expect(inferFlagFromRange(1.7, '<1.7')).toBe('HIGH')
    expect(inferFlagFromRange(1.7, '<=1.7')).toBe('NORMAL')
    expect(inferFlagFromRange(0.9, '>=1.0')).toBe('LOW')
  })
})

describe('ManualTextOcrProvider', () => {
  it('returns trimmed manual OCR text', async () => {
    const provider = new ManualTextOcrProvider()

    await expect(provider.extractText({ text: ' 白细胞 6.21 ' })).resolves.toEqual({
      text: '白细胞 6.21',
      sourceFileName: undefined,
    })
  })

  it('rejects empty OCR text', async () => {
    const provider = new ManualTextOcrProvider()

    await expect(provider.extractText({ text: '   ' })).rejects.toThrow('请粘贴体检报告 OCR 文本')
  })
})
