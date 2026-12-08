import type { IncomingMessage, ServerResponse } from 'node:http'

import server from '../dist/server/server.js'

function getRequestUrl(req: IncomingMessage): string {
  const protoHeader = req.headers['x-forwarded-proto']
  const proto = (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader)?.split(',')[0]?.trim() || 'https'
  const forwardedHost = req.headers['x-forwarded-host']
  const rawHost = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost ?? req.headers.host
  const host = rawHost?.split(',')[0]?.trim() || 'localhost'
  const path = req.url ?? '/'
  return `${proto}://${host}${path}`
}

function buildRequestHeaders(incoming: IncomingMessage['headers']): Headers {
  const headers = new Headers()
  for (const [key, value] of Object.entries(incoming)) {
    if (value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, item)
      }
    } else {
      headers.set(key, value)
    }
  }
  return headers
}

async function readRequestBody(req: IncomingMessage): Promise<Uint8Array | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  if (chunks.length === 0) return undefined
  return Buffer.concat(chunks)
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = getRequestUrl(req)
  const pathname = new URL(url).pathname

  if (pathname === '/healthz') {
    res.statusCode = 200
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify({ status: 'ok' }))
    return
  }

  try {
    const body = await readRequestBody(req)
    const request = new Request(url, {
      method: req.method ?? 'GET',
      headers: buildRequestHeaders(req.headers),
      body: body ? Buffer.from(body) : undefined,
    })

    const response = await server.fetch(request)

    res.statusCode = response.status
    response.headers.forEach((value: string, key: string) => {
      if (key.toLowerCase() === 'set-cookie') return
      res.setHeader(key, value)
    })

    const setCookies = response.headers.getSetCookie?.() ?? []
    if (setCookies.length > 0) {
      res.setHeader('set-cookie', setCookies)
    }

    if (response.status === 204 || response.status === 304 || !response.body) {
      res.end()
      return
    }

    const buffer = Buffer.from(await response.arrayBuffer())
    res.end(buffer)
  } catch (error) {
    console.error('[api/ssr] Unhandled error:', error)
    if (!res.headersSent) {
      res.statusCode = 500
      res.setHeader('content-type', 'application/json; charset=utf-8')
    }
    res.end(JSON.stringify({ error: 'Internal Server Error' }))
  }
}
