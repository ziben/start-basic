import { getRuntimeConfig } from '~/infrastructure/config/runtime-config'
import type { HealthOcrInput, HealthOcrProvider, HealthOcrResult } from './health-ocr-provider'
import { ManualTextOcrProvider } from './manual-text-ocr-provider'

const DEFAULT_TIMEOUT_MS = 20_000

export interface HttpOcrConfig {
  readonly endpoint: string
  readonly apiKey?: string
  readonly timeoutMs: number
}

export function getHttpOcrConfig(): HttpOcrConfig | null {
  const endpoint = getRuntimeConfig('health.ocr.endpoint')?.trim()
  if (!endpoint) return null

  let parsedUrl: URL
  try {
    parsedUrl = new URL(endpoint)
  } catch {
    throw new Error('health.ocr.endpoint 配置格式无效')
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('health.ocr.endpoint 仅支持 HTTP(S) 协议')
  }

  const apiKey = getRuntimeConfig('health.ocr.apiKey')?.trim() || undefined
  const rawTimeout = Number(getRuntimeConfig('health.ocr.timeoutMs'))
  const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout >= 1000 ? Math.min(rawTimeout, 120_000) : DEFAULT_TIMEOUT_MS

  return { endpoint: parsedUrl.toString(), apiKey, timeoutMs }
}

export class HttpOcrProvider implements HealthOcrProvider {
  constructor(private readonly config: HttpOcrConfig) {}

  async extractText(input: HealthOcrInput): Promise<HealthOcrResult> {
    if (!input.fileBase64 && !input.text?.trim()) {
      throw new Error('请上传体检报告文件或粘贴 OCR 文本')
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (this.config.apiKey) {
      headers.Authorization = `Bearer ${this.config.apiKey}`
    }

    let response: Response
    try {
      response = await fetch(this.config.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fileName: input.sourceFileName,
          mimeType: input.mimeType,
          fileBase64: input.fileBase64,
          text: input.text,
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      })
    } catch (error) {
      throw new Error(error instanceof Error ? `OCR 服务请求失败：${error.message}` : 'OCR 服务请求失败')
    }

    if (!response.ok) {
      throw new Error(`OCR 服务返回 HTTP ${response.status}`)
    }

    const payload = (await response.json().catch(() => null)) as
      | { text?: unknown; data?: { text?: unknown } }
      | null
    const extracted =
      typeof payload?.text === 'string'
        ? payload.text.trim()
        : typeof payload?.data?.text === 'string'
          ? payload.data.text.trim()
          : ''

    if (!extracted) {
      throw new Error('OCR 服务未返回有效文本内容')
    }

    return {
      text: extracted,
      sourceFileName: input.sourceFileName?.trim() || undefined,
    }
  }
}

export function resolveHealthOcrProvider(input: HealthOcrInput): HealthOcrProvider {
  if (input.fileBase64) {
    const config = getHttpOcrConfig()
    if (!config) {
      throw new Error('尚未配置图片/PDF OCR 服务（请在系统配置中设置 health.ocr.endpoint），或先上传 .txt/.csv 文本报告')
    }
    return new HttpOcrProvider(config)
  }

  return new ManualTextOcrProvider()
}
