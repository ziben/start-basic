import { describe, expect, it } from 'vitest'
import { convertMetricValue, normalizeUnitKey, parseReferenceRangeBounds } from './unit-normalizer'

describe('unit normalizer and clinical conversion', () => {
  it('normalizes equivalent unit notations', () => {
    expect(normalizeUnitKey('×10^9/L')).toBe('10^9/l')
    expect(normalizeUnitKey('10*9/L')).toBe('10^9/l')
    expect(normalizeUnitKey('μmol/L')).toBe('umol/l')
    expect(normalizeUnitKey('IU/L')).toBe('u/l')
    expect(convertMetricValue(6.2, '×10^9/L', '10^9/L', 'wbc')).toEqual({ value: 6.2, converted: false })
  })

  it('converts clinical units bidirectionally for supported metrics and rejects incompatible pairs', () => {
    const gluToMg = convertMetricValue(5, 'mmol/L', 'mg/dL', 'fpg')
    expect(gluToMg).toEqual({ value: 90.091, converted: true })

    const gluToMmol = convertMetricValue(90.091, 'mg/dL', 'mmol/L', 'fpg')
    expect(gluToMmol).toEqual({ value: 5, converted: true })

    const creaToUmol = convertMetricValue(1, 'mg/dL', 'μmol/L', 'crea')
    expect(creaToUmol).toEqual({ value: 88.4, converted: true })

    const genericMass = convertMetricValue(14, 'g/dL', 'g/L')
    expect(genericMass).toEqual({ value: 140, converted: true })

    expect(convertMetricValue(5, 'mmol/L', 'U/L', 'fpg')).toBeNull()
    expect(convertMetricValue(5, null, 'mmol/L', 'fpg')).toBeNull()
  })

  it('parses reference range bounds across formats', () => {
    expect(parseReferenceRangeBounds('3.9-6.1')).toEqual({ min: 3.9, max: 6.1 })
    expect(parseReferenceRangeBounds('3.5 ~ 9.5')).toEqual({ min: 3.5, max: 9.5 })
    expect(parseReferenceRangeBounds('<1.7')).toEqual({ min: null, max: 1.7 })
    expect(parseReferenceRangeBounds('>= 1.0')).toEqual({ min: 1, max: null })
    expect(parseReferenceRangeBounds('阴性')).toBeNull()
  })
})
