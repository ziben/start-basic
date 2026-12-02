import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getRuntimeConfig: vi.fn(),
}))

vi.mock('~/infrastructure/config/runtime-config', () => ({
  getRuntimeConfig: mocks.getRuntimeConfig,
}))

import { HttpOcrProvider, getHttpOcrConfig, resolveHealthOcrProvider } from './http-ocr-provider'
import { ManualTextOcrProvider } from './manual-text-ocr-provider'

describe('HttpOcrProvider & resolveHealthOcrProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses ManualTextOcrProvider when no binary file is supplied', () => {
    const provider = resolveHealthOcrProvider({ text: '白细胞 6.2 10^9/L' })
    expect(provider).toBeInstanceOf(ManualTextOcrProvider)
  })

  it('throws clear guidance when binary file is uploaded without health.ocr.endpoint', () => {
    mocks.getRuntimeConfig.mockReturnValue(undefined)
    expect(() => resolveHealthOcrProvider({ fileBase64: 'Zm9v', mimeType: 'application/pdf' })).toThrow(
      '尚未配置图片/PDF OCR 服务'
    )
  })

  it('validates endpoint protocol and posts payload to configured OCR service', async () => {
    mocks.getRuntimeConfig.mockImplementation((key: string) => {
      if (key === 'health.ocr.endpoint') return 'ftp://invalid.local/ocr'
      return undefined
    })
    expect(() => getHttpOcrConfig()).toThrow('仅支持 HTTP(S) 协议')

    mocks.getRuntimeConfig.mockImplementation((key: string) => {
      if (key === 'health.ocr.endpoint') return 'https://ocr.example.com/extract'
      if (key === 'health.ocr.apiKey') return 'secret-token'
      if (key === 'health.ocr.timeoutMs') return 5000
      return undefined
    })

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { text: '白细胞 6.21 10^9/L 3.5-9.5 正常' } }), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const config = getHttpOcrConfig()!
    const provider = new HttpOcrProvider(config)
    const result = await provider.extractText({
      sourceFileName: 'report.pdf',
      mimeType: 'application/pdf',
      fileBase64: 'JVBERi0x',
    })

    expect(result).toEqual({
      text: '白细胞 6.21 10^9/L 3.5-9.5 正常',
      sourceFileName: 'report.pdf',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://ocr.example.com/extract',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer secret-token',
        }),
      })
    )
  })
})
