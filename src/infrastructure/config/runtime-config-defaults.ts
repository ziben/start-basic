export type RuntimeConfigShape = {
  'log.requestBody.enabled': boolean
  'log.dir': string
  'log.system.sampleRate': number
  'log.system.sampleLevels': string[]
  'log.maxBodyBytes': number
  'auth.trustedOrigins': string[]
  homeRoute_mobile: string
  'module.payment.enabled': boolean
  'module.health.enabled': boolean
  'module.question-bank.enabled': boolean
  'health.ocr.endpoint': string
  'health.ocr.apiKey': string
  'health.ocr.timeoutMs': number
}

export type RuntimeConfigKey = keyof RuntimeConfigShape

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value == null) return fallback
  return value === 'true'
}

function parseNumber(value: string | undefined, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function parseStringArray(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function buildRuntimeConfigDefaults(
  env: NodeJS.ProcessEnv = process.env,
): RuntimeConfigShape {
  return {
    'log.requestBody.enabled': parseBoolean(env.LOG_REQUEST_BODY, false),
    'log.dir': env.LOG_DIR || 'logs',
    'log.system.sampleRate': parseNumber(env.SYSTEM_LOG_SAMPLE_RATE, 1),
    'log.system.sampleLevels': parseStringArray(env.SYSTEM_LOG_SAMPLE_LEVELS, ['info']),
    'log.maxBodyBytes': parseNumber(env.LOG_MAX_BODY_BYTES, 8 * 1024),
    'auth.trustedOrigins': parseStringArray(env.BETTER_AUTH_TRUSTED_ORIGINS, []),
    homeRoute_mobile: env.HOME_ROUTE_MOBILE || '/m',
    'module.payment.enabled': parseBoolean(env.MODULE_PAYMENT_ENABLED, true),
    'module.health.enabled': parseBoolean(env.MODULE_HEALTH_ENABLED, true),
    'module.question-bank.enabled': parseBoolean(env.MODULE_QUESTION_BANK_ENABLED, true),
    'health.ocr.endpoint': env.HEALTH_OCR_ENDPOINT || '',
    'health.ocr.apiKey': env.HEALTH_OCR_API_KEY || '',
    'health.ocr.timeoutMs': parseNumber(env.HEALTH_OCR_TIMEOUT_MS, 20_000),
  }
}

export function normalizeRuntimeConfigValue<K extends RuntimeConfigKey>(
  key: K,
  raw: unknown,
  defaults: RuntimeConfigShape,
): RuntimeConfigShape[K] {
  switch (key) {
    case 'log.requestBody.enabled':
    case 'module.payment.enabled':
    case 'module.health.enabled':
    case 'module.question-bank.enabled': {
      if (typeof raw === 'boolean') return raw as RuntimeConfigShape[K]
      if (typeof raw === 'string') return (raw === 'true') as RuntimeConfigShape[K]
      return defaults[key]
    }
    case 'log.system.sampleRate':
    case 'log.maxBodyBytes':
    case 'health.ocr.timeoutMs': {
      if (typeof raw === 'number' && Number.isFinite(raw)) return raw as RuntimeConfigShape[K]
      if (typeof raw === 'string') {
        const n = Number(raw)
        if (Number.isFinite(n)) return n as RuntimeConfigShape[K]
      }
      return defaults[key]
    }
    case 'log.system.sampleLevels':
    case 'auth.trustedOrigins': {
      const fallback = defaults[key] as string[]
      if (Array.isArray(raw)) {
        return raw.map(String) as RuntimeConfigShape[K]
      }
      if (typeof raw === 'string') {
        return parseStringArray(raw, fallback) as RuntimeConfigShape[K]
      }
      return fallback as RuntimeConfigShape[K]
    }
    case 'log.dir':
    case 'homeRoute_mobile':
    case 'health.ocr.endpoint':
    case 'health.ocr.apiKey': {
      if (typeof raw === 'string' && raw.length > 0) return raw as RuntimeConfigShape[K]
      return defaults[key]
    }
    default:
      return defaults[key]
  }
}
