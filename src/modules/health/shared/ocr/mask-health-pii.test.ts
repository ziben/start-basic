import { describe, expect, it } from 'vitest'
import { detectHealthPii, maskHealthPiiText } from './mask-health-pii'

describe('health OCR PII masking', () => {
  it('detects and masks Chinese ID cards, mobile phones, and address lines idempotently', () => {
    const raw = [
      '姓名：张三 身份证号：110101199001011234',
      '联系电话：13812345678',
      '家庭住址：北京市朝阳区建国路88号',
      '空腹血糖 5.4 mmol/L 3.9-6.1 正常',
    ].join('\n')

    const detection = detectHealthPii(raw)
    expect(detection).toEqual({
      hasPii: true,
      count: 3,
      categories: ['身份证号', '手机号', '住址'],
    })

    const masked = maskHealthPiiText(raw)
    expect(masked.maskedCount).toBe(3)
    expect(masked.maskedText).toContain('110***********1234')
    expect(masked.maskedText).toContain('138****5678')
    expect(masked.maskedText).toContain('家庭住址： [已脱敏]')
    expect(masked.maskedText).toContain('空腹血糖 5.4 mmol/L 3.9-6.1 正常')

    expect(detectHealthPii(masked.maskedText).hasPii).toBe(false)
    expect(maskHealthPiiText(masked.maskedText).maskedCount).toBe(0)
  })
})
