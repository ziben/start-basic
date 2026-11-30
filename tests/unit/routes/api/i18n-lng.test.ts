import { describe, expect, it } from 'vitest'
import { isValidLocaleParam, resolveFallbackBundle } from '~/routes/api/i18n/$lng'

describe('/api/i18n/$lng safety helpers', () => {
  it('accepts standard locale tags and rejects prototype/path payloads', () => {
    expect(isValidLocaleParam('zh-CN')).toBe(true)
    expect(isValidLocaleParam('en')).toBe(true)
    expect(isValidLocaleParam('constructor')).toBe(false)
    expect(isValidLocaleParam('toString')).toBe(false)
    expect(isValidLocaleParam('../etc/passwd')).toBe(false)
    expect(isValidLocaleParam('')).toBe(false)
  })

  it('never leaks Object.prototype properties from fallback bundles', () => {
    expect(resolveFallbackBundle('constructor')).toEqual({})
    expect(resolveFallbackBundle('__proto__')).toEqual({})
    expect(typeof resolveFallbackBundle('en')).toBe('object')
  })
})
