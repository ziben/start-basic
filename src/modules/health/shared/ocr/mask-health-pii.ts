export interface HealthPiiDetectionResult {
  readonly hasPii: boolean
  readonly count: number
  readonly categories: string[]
}

export interface HealthPiiMaskResult {
  readonly maskedText: string
  readonly maskedCount: number
  readonly categories: string[]
}

const ID_CARD_REGEX = /(?<!\d)([1-9]\d{2})\d{11}(\d{3}[\dXx])(?!\d)/g
const MOBILE_REGEX = /(?<!\d)(1[3-9]\d)\d{4}(\d{4})(?!\d)/g
const ADDRESS_REGEX = /(家庭住址|联系地址|住址|地址)([：:])(?!\s*\[已脱敏\])[ \t]*([^\r\n]+)/g

export function detectHealthPii(text: string): HealthPiiDetectionResult {
  if (!text) {
    return { hasPii: false, count: 0, categories: [] }
  }

  const categories: string[] = []
  let count = 0

  const idMatches = text.match(ID_CARD_REGEX)
  if (idMatches && idMatches.length > 0) {
    categories.push('身份证号')
    count += idMatches.length
  }

  const mobileMatches = text.match(MOBILE_REGEX)
  if (mobileMatches && mobileMatches.length > 0) {
    categories.push('手机号')
    count += mobileMatches.length
  }

  const addressMatches = text.match(ADDRESS_REGEX)
  if (addressMatches && addressMatches.length > 0) {
    categories.push('住址')
    count += addressMatches.length
  }

  return {
    hasPii: count > 0,
    count,
    categories,
  }
}

export function maskHealthPiiText(text: string): HealthPiiMaskResult {
  if (!text) {
    return { maskedText: text, maskedCount: 0, categories: [] }
  }

  const categories: string[] = []
  let maskedCount = 0

  let maskedText = text.replace(ID_CARD_REGEX, (_full, head: string, tail: string) => {
    maskedCount += 1
    if (!categories.includes('身份证号')) categories.push('身份证号')
    return `${head}***********${tail}`
  })

  maskedText = maskedText.replace(MOBILE_REGEX, (_full, head: string, tail: string) => {
    maskedCount += 1
    if (!categories.includes('手机号')) categories.push('手机号')
    return `${head}****${tail}`
  })

  maskedText = maskedText.replace(ADDRESS_REGEX, (_full, label: string, colon: string) => {
    maskedCount += 1
    if (!categories.includes('住址')) categories.push('住址')
    return `${label}${colon} [已脱敏]`
  })

  return {
    maskedText,
    maskedCount,
    categories,
  }
}
