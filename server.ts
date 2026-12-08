/**
 * TanStack Start Production Server with Bun
 *
 * A high-performance production server for TanStack Start applications that
 * implements intelligent static asset loading with configurable memory management.
 *
 * Features:
 * - Hybrid loading strategy (preload small files, serve large files on-demand)
 * - Configurable file filtering with include/exclude patterns
 * - Memory-efficient response generation
 * - Production-ready caching headers
 *
 * Environment Variables:
 *
 * PORT (number)
 *   - Server port number
 *   - Default: 3000
 *
 * ASSET_PRELOAD_MAX_SIZE (number)
 *   - Maximum file size in bytes to preload into memory
 *   - Files larger than this will be served on-demand from disk
 *   - Default: 5242880 (5MB)
 *   - Example: ASSET_PRELOAD_MAX_SIZE=5242880 (5MB)
 *
 * ASSET_PRELOAD_INCLUDE_PATTERNS (string)
 *   - Comma-separated list of glob patterns for files to include
 *   - If specified, only matching files are eligible for preloading
 *   - Patterns are matched against filenames only, not full paths
 *   - Example: ASSET_PRELOAD_INCLUDE_PATTERNS="*.js,*.css,*.woff2"
 *
 * ASSET_PRELOAD_EXCLUDE_PATTERNS (string)
 *   - Comma-separated list of glob patterns for files to exclude
 *   - Applied after include patterns
 *   - Patterns are matched against filenames only, not full paths
 *   - Example: ASSET_PRELOAD_EXCLUDE_PATTERNS="*.map,*.txt"
 *
 * ASSET_PRELOAD_VERBOSE_LOGGING (boolean)
 *   - Enable detailed logging of loaded and skipped files
 *   - Default: false
 *   - Set to "true" to enable verbose output
 *
 * ASSET_PRELOAD_ENABLE_ETAG (boolean)
 *   - Enable ETag generation for preloaded assets
 *   - Default: true
 *   - Set to "false" to disable ETag support
 *
 * ASSET_PRELOAD_ENABLE_GZIP (boolean)
 *   - Enable Gzip compression for eligible assets
 *   - Default: true
 *   - Set to "false" to disable Gzip compression
 *
 * ASSET_PRELOAD_GZIP_MIN_SIZE (number)
 *   - Minimum file size in bytes required for Gzip compression
 *   - Files smaller than this will not be compressed
 *   - Default: 1024 (1KB)
 *
 * ASSET_PRELOAD_GZIP_MIME_TYPES (string)
 *   - Comma-separated list of MIME types eligible for Gzip compression
 *   - Supports partial matching for types ending with "/"
 *   - Default: text/,application/javascript,application/json,application/xml,image/svg+xml
 *
 * Usage:
 *   bun run server.ts
 */

import path from 'node:path'
import { brotliCompressSync, constants as zlibConstants } from 'node:zlib'
import { disconnectDb } from './src/infrastructure/db/prisma-client'
import { readinessResponse } from './src/infrastructure/observability/health-check'
import { flushLogs } from './src/modules/audit/shared/services/server-log-writer'
import { initRuntimeConfig } from './src/shared/config/runtime-config'

// Configuration
const SERVER_PORT = Number(process.env.PORT ?? 3000)
const CLIENT_DIRECTORY = './dist/client'
const SERVER_ENTRY_POINT = './dist/server/server.js'

// Performance monitoring
const ENABLE_PERF_LOGGING = process.env.ENABLE_PERF_LOGGING === 'true'
const SLOW_REQUEST_THRESHOLD_MS = Number(process.env.SLOW_REQUEST_THRESHOLD_MS ?? 1000)

function validateStartupConfig(): void {
  const missing = ['BETTER_AUTH_SECRET', 'DATABASE_URL'].filter((key) => !process.env[key]?.trim())
  if (missing.length > 0) throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
  if (process.env.NODE_ENV === 'production' && (process.env.BETTER_AUTH_SECRET?.length ?? 0) < 32) {
    throw new Error('BETTER_AUTH_SECRET must be at least 32 characters in production')
  }
}

// Logging utilities for professional output
const log = {
  info: (message: string) => {
    console.log(`\x1b[36m[INFO]\x1b[0m ${message}`)
  },
  success: (message: string) => {
    console.log(`\x1b[32m[SUCCESS]\x1b[0m ${message}`)
  },
  warning: (message: string) => {
    console.log(`\x1b[33m[WARNING]\x1b[0m ${message}`)
  },
  error: (message: string) => {
    console.error(`\x1b[31m[ERROR]\x1b[0m ${message}`)
  },
  header: (message: string) => {
    console.log(`\n\x1b[1m${message}\x1b[0m\n`)
  },
  perf: (message: string) => {
    if (ENABLE_PERF_LOGGING) {
      console.log(`\x1b[35m[PERF]\x1b[0m ${message}`)
    }
  },
}

// Preloading configuration from environment variables
// 降低默认值从 5MB 到 2MB，减少内存占用
const MAX_PRELOAD_BYTES = Number(
  process.env.ASSET_PRELOAD_MAX_SIZE ?? 2 * 1024 * 1024, // 2MB default (优化)
)

// Parse comma-separated include patterns (no defaults)
const INCLUDE_PATTERNS = (process.env.ASSET_PRELOAD_INCLUDE_PATTERNS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .map((pattern: string) => convertGlobToRegExp(pattern))

// Parse comma-separated exclude patterns (no defaults)
const EXCLUDE_PATTERNS = (process.env.ASSET_PRELOAD_EXCLUDE_PATTERNS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .map((pattern: string) => convertGlobToRegExp(pattern))

// Verbose logging flag
const VERBOSE = process.env.ASSET_PRELOAD_VERBOSE_LOGGING === 'true'

// Optional ETag feature
const ENABLE_ETAG = (process.env.ASSET_PRELOAD_ENABLE_ETAG ?? 'true') === 'true'

// Optional Gzip / Brotli feature
const ENABLE_GZIP = (process.env.ASSET_PRELOAD_ENABLE_GZIP ?? 'true') === 'true'
const ENABLE_BROTLI = (process.env.ASSET_PRELOAD_ENABLE_BROTLI ?? 'true') === 'true'
const GZIP_MIN_BYTES = Number(process.env.ASSET_PRELOAD_GZIP_MIN_SIZE ?? 1024) // 1KB
const GZIP_TYPES = (
  process.env.ASSET_PRELOAD_GZIP_MIME_TYPES ??
  'text/,application/javascript,application/json,application/xml,image/svg+xml'
)
  .split(',')
  .map((v) => v.trim())
  .filter(Boolean)

/**
 * Convert a simple glob pattern to a regular expression
 * Supports * wildcard for matching any characters
 */
function convertGlobToRegExp(globPattern: string): RegExp {
  // Escape regex special chars except *, then replace * with .*
  const escapedPattern = globPattern
    .replace(/[-/\\^$+?.()|[\]{}]/g, '\\$&')
    .replace(/\*/g, '.*')
  return new RegExp(`^${escapedPattern}$`, 'i')
}

/**
 * Compute ETag for a given data buffer
 */
function computeEtag(data: Uint8Array): string {
  const hash = Bun.hash(data)
  return `W/"${hash.toString(16)}-${data.byteLength.toString()}"`
}

/**
 * Metadata for preloaded static assets
 */
interface AssetMetadata {
  route: string
  size: number
  type: string
}

/**
 * In-memory asset with ETag and Gzip support
 */
interface InMemoryAsset {
  raw: Uint8Array
  br?: Uint8Array
  gz?: Uint8Array
  etag?: string
  type: string
  immutable: boolean
  size: number
}

/**
 * Result of static asset preloading process
 */
interface PreloadResult {
  routes: Record<string, (req: Request) => Response | Promise<Response>>
  loaded: AssetMetadata[]
  skipped: AssetMetadata[]
}

/**
 * Check if a file is eligible for preloading based on configured patterns
 */
function isFileEligibleForPreloading(relativePath: string): boolean {
  const fileName = relativePath.split(/[/\\]/).pop() ?? relativePath

  // If include patterns are specified, file must match at least one
  if (INCLUDE_PATTERNS.length > 0) {
    if (!INCLUDE_PATTERNS.some((pattern) => pattern.test(fileName))) {
      return false
    }
  }

  // If exclude patterns are specified, file must not match any
  if (EXCLUDE_PATTERNS.some((pattern) => pattern.test(fileName))) {
    return false
  }

  return true
}

/**
 * Check if a MIME type is compressible
 */
function isMimeTypeCompressible(mimeType: string): boolean {
  return GZIP_TYPES.some((type) =>
    type.endsWith('/') ? mimeType.startsWith(type) : mimeType === type,
  )
}

/**
 * Conditionally compress data based on size and MIME type
 */
function compressDataIfAppropriate(
  data: Uint8Array,
  mimeType: string,
): Uint8Array | undefined {
  if (!ENABLE_GZIP) return undefined
  if (data.byteLength < GZIP_MIN_BYTES) return undefined
  if (!isMimeTypeCompressible(mimeType)) return undefined
  try {
    return Bun.gzipSync(data.buffer as ArrayBuffer)
  } catch {
    return undefined
  }
}

function compressBrotliIfAppropriate(
  data: Uint8Array,
  mimeType: string,
): Uint8Array | undefined {
  if (!ENABLE_BROTLI) return undefined
  if (data.byteLength < GZIP_MIN_BYTES) return undefined
  if (!isMimeTypeCompressible(mimeType)) return undefined
  try {
    return brotliCompressSync(data, {
      params: {
        [zlibConstants.BROTLI_PARAM_QUALITY]: 5,
      },
    })
  } catch {
    return undefined
  }
}

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  ...(process.env.NODE_ENV === 'production'
    ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }
    : {}),
}

function isHashedStaticRoute(route: string): boolean {
  return route.startsWith('/assets/')
}

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(BASE_SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value)
  }

  const emptyBody = response.status === 204 || response.status === 304
  return new Response(emptyBody ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/**
 * Create response handler function with zero-copy buffers, ETag, Brotli & Gzip support
 */
function createResponseHandler(
  asset: InMemoryAsset,
): (req: Request) => Response {
  const cacheControl = asset.immutable
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600'
  const hasCompressed = Boolean((ENABLE_BROTLI && asset.br) || (ENABLE_GZIP && asset.gz))

  const baseHeaders: Record<string, string> = {
    ...BASE_SECURITY_HEADERS,
    'Content-Type': asset.type,
    'Cache-Control': cacheControl,
  }
  if (hasCompressed) {
    baseHeaders.Vary = 'Accept-Encoding'
  }
  if (ENABLE_ETAG && asset.etag) {
    baseHeaders.ETag = asset.etag
  }

  const notModifiedHeaders: Record<string, string> | undefined =
    ENABLE_ETAG && asset.etag
      ? {
          ...BASE_SECURITY_HEADERS,
          ETag: asset.etag,
          'Cache-Control': cacheControl,
          ...(hasCompressed ? { Vary: 'Accept-Encoding' } : {}),
        }
      : undefined

  return (req: Request) => {
    if (notModifiedHeaders && asset.etag) {
      const ifNone = req.headers.get('if-none-match')
      if (ifNone && ifNone === asset.etag) {
        return new Response(null, {
          status: 304,
          headers: notModifiedHeaders,
        })
      }
    }

    const acceptEncoding = req.headers.get('accept-encoding')
    if (ENABLE_BROTLI && asset.br && acceptEncoding?.includes('br')) {
      return new Response(asset.br as unknown as BodyInit, {
        status: 200,
        headers: {
          ...baseHeaders,
          'Content-Encoding': 'br',
          'Content-Length': String(asset.br.byteLength),
        },
      })
    }

    if (ENABLE_GZIP && asset.gz && acceptEncoding?.includes('gzip')) {
      return new Response(asset.gz as unknown as BodyInit, {
        status: 200,
        headers: {
          ...baseHeaders,
          'Content-Encoding': 'gzip',
          'Content-Length': String(asset.gz.byteLength),
        },
      })
    }

    return new Response(asset.raw as unknown as BodyInit, {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': String(asset.raw.byteLength),
      },
    })
  }
}

/**
 * Create composite glob pattern from include patterns
 */
function createCompositeGlobPattern(): Bun.Glob {
  const raw = (process.env.ASSET_PRELOAD_INCLUDE_PATTERNS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (raw.length === 0) return new Bun.Glob('**/*')
  if (raw.length === 1) return new Bun.Glob(raw[0])
  return new Bun.Glob(`{${raw.join(',')}}`)
}

/**
 * Initialize static routes with intelligent preloading strategy
 * Small files are loaded into memory, large files are served on-demand
 */
async function initializeStaticRoutes(
  clientDirectory: string,
): Promise<PreloadResult> {
  const routes: Record<string, (req: Request) => Response | Promise<Response>> =
    {}
  const loaded: AssetMetadata[] = []
  const skipped: AssetMetadata[] = []

  log.info(`Loading static assets from ${clientDirectory}...`)
  if (VERBOSE) {
    console.log(
      `Max preload size: ${(MAX_PRELOAD_BYTES / 1024 / 1024).toFixed(2)} MB`,
    )
    if (INCLUDE_PATTERNS.length > 0) {
      console.log(
        `Include patterns: ${process.env.ASSET_PRELOAD_INCLUDE_PATTERNS ?? ''}`,
      )
    }
    if (EXCLUDE_PATTERNS.length > 0) {
      console.log(
        `Exclude patterns: ${process.env.ASSET_PRELOAD_EXCLUDE_PATTERNS ?? ''}`,
      )
    }
  }

  let totalPreloadedBytes = 0

  try {
    const glob = createCompositeGlobPattern()
    const relativePaths: string[] = []
    for await (const relativePath of glob.scan({ cwd: clientDirectory })) {
      relativePaths.push(relativePath)
    }

    const PRELOAD_CONCURRENCY = 16
    for (let i = 0; i < relativePaths.length; i += PRELOAD_CONCURRENCY) {
      const batch = relativePaths.slice(i, i + PRELOAD_CONCURRENCY)
      await Promise.all(
        batch.map(async (relativePath) => {
          const filepath = path.join(clientDirectory, relativePath)
          const route = `/${relativePath.split(path.sep).join(path.posix.sep)}`

          try {
            const file = Bun.file(filepath)
            if (!(await file.exists()) || file.size === 0) {
              return
            }

            const metadata: AssetMetadata = {
              route,
              size: file.size,
              type: file.type || 'application/octet-stream',
            }

            const matchesPattern = isFileEligibleForPreloading(relativePath)
            const withinSizeLimit = file.size <= MAX_PRELOAD_BYTES

            if (matchesPattern && withinSizeLimit) {
              const bytes = new Uint8Array(await file.arrayBuffer())
              const br = compressBrotliIfAppropriate(bytes, metadata.type)
              const gz = compressDataIfAppropriate(bytes, metadata.type)
              const etag = ENABLE_ETAG ? computeEtag(bytes) : undefined
              const asset: InMemoryAsset = {
                raw: bytes,
                br,
                gz,
                etag,
                type: metadata.type,
                immutable: isHashedStaticRoute(route),
                size: bytes.byteLength,
              }
              routes[route] = createResponseHandler(asset)

              loaded.push({ ...metadata, size: bytes.byteLength })
              totalPreloadedBytes += bytes.byteLength
            } else {
              const immutable = isHashedStaticRoute(route)
              const cacheControl = immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
              routes[route] = () => {
                const fileOnDemand = Bun.file(filepath)
                return new Response(fileOnDemand, {
                  headers: {
                    ...BASE_SECURITY_HEADERS,
                    'Content-Type': metadata.type,
                    'Cache-Control': cacheControl,
                  },
                })
              }

              skipped.push(metadata)
            }
          } catch (error: unknown) {
            if (error instanceof Error && error.name !== 'EISDIR') {
              log.error(`Failed to load ${filepath}: ${error.message}`)
            }
          }
        })
      )
    }

    // Show detailed file overview only when verbose mode is enabled
    if (VERBOSE && (loaded.length > 0 || skipped.length > 0)) {
      const allFiles = [...loaded, ...skipped].sort((a, b) =>
        a.route.localeCompare(b.route),
      )

      // Calculate max path length for alignment
      const maxPathLength = Math.min(
        Math.max(...allFiles.map((f) => f.route.length)),
        60,
      )

      // Format file size with KB and actual gzip size
      const formatFileSize = (bytes: number, gzBytes?: number) => {
        const kb = bytes / 1024
        const sizeStr = kb < 100 ? kb.toFixed(2) : kb.toFixed(1)

        if (gzBytes !== undefined) {
          const gzKb = gzBytes / 1024
          const gzStr = gzKb < 100 ? gzKb.toFixed(2) : gzKb.toFixed(1)
          return {
            size: sizeStr,
            gzip: gzStr,
          }
        }

        // Rough gzip estimation (typically 30-70% compression) if no actual gzip data
        const gzipKb = kb * 0.35
        return {
          size: sizeStr,
          gzip: gzipKb < 100 ? gzipKb.toFixed(2) : gzipKb.toFixed(1),
        }
      }

      if (loaded.length > 0) {
        console.log('\n📁 Preloaded into memory:')
        console.log(
          'Path                                          │    Size │ Gzip Size',
        )
        loaded
          .sort((a, b) => a.route.localeCompare(b.route))
          .forEach((file) => {
            const { size, gzip } = formatFileSize(file.size)
            const paddedPath = file.route.padEnd(maxPathLength)
            const sizeStr = `${size.padStart(7)} kB`
            const gzipStr = `${gzip.padStart(7)} kB`
            console.log(`${paddedPath} │ ${sizeStr} │  ${gzipStr}`)
          })
      }

      if (skipped.length > 0) {
        console.log('\n💾 Served on-demand:')
        console.log(
          'Path                                          │    Size │ Gzip Size',
        )
        skipped
          .sort((a, b) => a.route.localeCompare(b.route))
          .forEach((file) => {
            const { size, gzip } = formatFileSize(file.size)
            const paddedPath = file.route.padEnd(maxPathLength)
            const sizeStr = `${size.padStart(7)} kB`
            const gzipStr = `${gzip.padStart(7)} kB`
            console.log(`${paddedPath} │ ${sizeStr} │  ${gzipStr}`)
          })
      }
    }

    // Show detailed verbose info if enabled
    if (VERBOSE) {
      if (loaded.length > 0 || skipped.length > 0) {
        const allFiles = [...loaded, ...skipped].sort((a, b) =>
          a.route.localeCompare(b.route),
        )
        console.log('\n📊 Detailed file information:')
        console.log(
          'Status       │ Path                            │ MIME Type                    │ Reason',
        )
        allFiles.forEach((file) => {
          const isPreloaded = loaded.includes(file)
          const status = isPreloaded ? 'MEMORY' : 'ON-DEMAND'
          const reason =
            !isPreloaded && file.size > MAX_PRELOAD_BYTES
              ? 'too large'
              : !isPreloaded
                ? 'filtered'
                : 'preloaded'
          const route =
            file.route.length > 30
              ? file.route.substring(0, 27) + '...'
              : file.route
          console.log(
            `${status.padEnd(12)} │ ${route.padEnd(30)} │ ${file.type.padEnd(28)} │ ${reason.padEnd(10)}`,
          )
        })
      } else {
        console.log('\n📊 No files found to display')
      }
    }

    // Log summary after the file list
    console.log() // Empty line for separation
    if (loaded.length > 0) {
      log.success(
        `Preloaded ${String(loaded.length)} files (${(totalPreloadedBytes / 1024 / 1024).toFixed(2)} MB) into memory`,
      )
    } else {
      log.info('No files preloaded into memory')
    }

    if (skipped.length > 0) {
      const tooLarge = skipped.filter((f) => f.size > MAX_PRELOAD_BYTES).length
      const filtered = skipped.length - tooLarge
      log.info(
        `${String(skipped.length)} files will be served on-demand (${String(tooLarge)} too large, ${String(filtered)} filtered)`,
      )
    }
  } catch (error) {
    log.error(
      `Failed to load static files from ${clientDirectory}: ${String(error)}`,
    )
  }

  return { routes, loaded, skipped }
}

/**
 * Performance monitoring wrapper
 */
function withPerfMonitoring(
  handler: (req: Request) => Response | Promise<Response>,
): (req: Request) => Response | Promise<Response> {
  return async (req: Request) => {
    const start = performance.now()
    const response = await handler(req)
    const duration = performance.now() - start

    if (duration > SLOW_REQUEST_THRESHOLD_MS) {
      log.warning(
        `Slow request: ${req.method} ${new URL(req.url).pathname} (${duration.toFixed(2)}ms)`,
      )
    }

    log.perf(
      `${req.method} ${new URL(req.url).pathname} - ${response.status} (${duration.toFixed(2)}ms)`,
    )

    return response
  }
}

function handleProbe(pathname: string): Response | Promise<Response> | undefined {
  if (pathname === '/healthz') {
    return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } })
  }
  if (pathname === '/readyz') return readinessResponse()
  return undefined
}

/**
 * Initialize the server
 */
async function initializeServer() {
  log.header('🚀 Starting Production Server')

  validateStartupConfig()

  await initRuntimeConfig()

  const { moduleRegistry } = await import('./src/modules')
  await moduleRegistry.initializeAll()
  log.success('Application modules initialized')

  // Load TanStack Start server handler
  let handler: { fetch: (request: Request) => Response | Promise<Response> }
  try {
    const serverModule = (await import(SERVER_ENTRY_POINT)) as {
      default: { fetch: (request: Request) => Response | Promise<Response> }
    }
    handler = serverModule.default
    log.success('TanStack Start application handler initialized')
  } catch (error) {
    log.error(`Failed to load server handler: ${String(error)}`)
    process.exit(1)
  }

  // Build static routes with intelligent preloading
  const { routes, loaded, skipped } = await initializeStaticRoutes(CLIENT_DIRECTORY)

  // 显示内存使用情况
  const memUsage = process.memoryUsage()
  log.info(
    `Memory usage: ${(memUsage.heapUsed / 1024 / 1024).toFixed(2)} MB / ${(memUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`,
  )

  const handleRequest = async (req: Request): Promise<Response> => {
    const url = new URL(req.url)
    const probe = await handleProbe(url.pathname)
    if (probe) return withSecurityHeaders(probe)

    const staticHandler = routes[url.pathname]
    if (staticHandler) {
      return staticHandler(req)
    }

    try {
      const res = await handler.fetch(req)
      return withSecurityHeaders(res)
    } catch (error) {
      log.error(`Server handler error: ${String(error)}`)
      return withSecurityHeaders(new Response('Internal Server Error', { status: 500 }))
    }
  }

  // Create Bun server
  const server = Bun.serve({
    port: SERVER_PORT,

    fetch: ENABLE_PERF_LOGGING ? withPerfMonitoring(handleRequest) : handleRequest,

    // Global error handler
    error(error) {
      log.error(
        `Uncaught server error: ${error instanceof Error ? error.message : String(error)}`,
      )
      return withSecurityHeaders(new Response('Internal Server Error', { status: 500 }))
    },
  })

  log.success(`Server listening on http://localhost:${String(server.port)}`)
  log.info(`Environment: ${process.env.NODE_ENV ?? 'production'}`)
  log.info(
    `Assets: ${loaded.length} preloaded, ${skipped.length} on-demand`,
  )

  // 优雅关闭处理
  const shutdown = async (signal: string) => {
    log.warning(`\nReceived ${signal}, shutting down gracefully...`)
    await server.stop(true)
    const flushResult = await flushLogs()
    const remaining = flushResult.remainingSystem + flushResult.remainingAudit
    if (remaining > 0) {
      log.warning(
        `日志队列退出时尚有 ${remaining} 条未写入数据库（system=${flushResult.remainingSystem}, audit=${flushResult.remainingAudit}），本地 JSONL 副本保留可离线恢复`
      )
    }
    await disconnectDb().catch((err) => {
      log.error(`Failed to disconnect Prisma client: ${String(err)}`)
    })
    log.success('Server stopped')
    process.exit(0)
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))

  return server
}

// Initialize the server
initializeServer().catch((error: unknown) => {
  log.error(`Failed to start server: ${String(error)}`)
  process.exit(1)
})
