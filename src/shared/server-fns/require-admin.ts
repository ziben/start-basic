import { getRequest } from '@tanstack/react-start/server'
import {
  writeSystemLog,
  writeAuditLog,
  createRequestId,
  getIpFromRequest,
  getUserAgentFromRequest,
  toErrorString,
  getFriendlyFunctionName,
} from '~/modules/audit/shared/services/server-log-writer'
import { getRequestSession, type AuthSessionData } from '~/modules/auth/shared/lib/request-session'
import { ServiceError } from '~/shared/utils/service-error'
import { checkPermission } from '~/modules/admin/shared/lib/permission-check'
import type { Prisma } from '~/generated/prisma/client'

/**
 * 不需要记录任何日志的操作列表
 * 主要是日志查询、侧边栏加载等高频只读操作，避免产生循环日志和日志噪音
 */
const LOG_EXCLUSIONS = new Set(['ListLogs', 'GetLogDetail', 'ExportLogs', 'LoadAdminSidebar'])

type RequestLogContext = {
  start: number
  request: Request
  requestId: string
  ip: string | null
  userAgent: string | null
  path: string
  query: string | null
}

function resolveRequestContext(): RequestLogContext {
  const request = getRequest()
  if (!request) {
    throw new ServiceError('UNAUTHORIZED')
  }

  const url = new URL(request.url)
  let path = url.pathname
  let query: string | null = url.search || null

  if (path === '/_server' || path === '/api/functions') {
    const fnId = url.searchParams.get('_serverFunctionId')
    if (fnId) {
      path = `[ServerFn] ${fnId}`
    }
  } else if (path.startsWith('/_serverFn/')) {
    path = getFriendlyFunctionName(path)
  }

  if (query && query.length > 255) {
    query = query.substring(0, 255) + '...'
  }

  return {
    start: Date.now(),
    request,
    requestId: createRequestId(),
    ip: getIpFromRequest(request),
    userAgent: getUserAgentFromRequest(request),
    path,
    query,
  }
}

async function assertAuthenticatedSession(
  ctx: RequestLogContext,
  meta: Prisma.InputJsonObject
): Promise<AuthSessionData> {
  const session = await getRequestSession()

  if (!session?.user) {
    void writeSystemLog({
      level: 'warn',
      requestId: ctx.requestId,
      method: ctx.request.method,
      path: ctx.path,
      query: ctx.query,
      status: 401,
      durationMs: Date.now() - ctx.start,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      userId: null,
      userRole: null,
      error: '未登录',
      meta,
    })
    throw new ServiceError('UNAUTHORIZED')
  }

  if (session.user.banned) {
    void writeSystemLog({
      level: 'warn',
      requestId: ctx.requestId,
      method: ctx.request.method,
      path: ctx.path,
      query: ctx.query,
      status: 403,
      durationMs: Date.now() - ctx.start,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      userId: session.user.id,
      userRole: session.user.role || null,
      error: '账号已被封禁',
      meta,
    })
    throw new ServiceError('FORBIDDEN', '账号已被封禁')
  }

  return session
}

function logUnexpectedGuardError(ctx: RequestLogContext, error: unknown, meta: Prisma.InputJsonObject): void {
  void writeSystemLog({
    level: 'error',
    requestId: ctx.requestId,
    method: ctx.request.method,
    path: ctx.path,
    query: ctx.query,
    status: 500,
    durationMs: Date.now() - ctx.start,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    userId: null,
    userRole: null,
    error: toErrorString(error),
    meta,
  })
}

/**
 * 集中管理管理员权限检查并记录日志
 */
export async function requireAdmin(actionName?: string) {
  const ctx = resolveRequestContext()
  const meta: Prisma.InputJsonObject = { action: actionName ?? null }

  try {
    const session = await assertAuthenticatedSession(ctx, meta)
    const adminRoles = ['admin', 'superadmin']
    const userRoleStr = session.user.role || ''
    const userRoles = userRoleStr.split(',').map((r: string) => r.trim())
    const hasAdminRole = userRoles.some((r: string) => adminRoles.includes(r))

    if (!hasAdminRole) {
      void writeSystemLog({
        level: 'warn',
        requestId: ctx.requestId,
        method: ctx.request.method,
        path: ctx.path,
        query: ctx.query,
        status: 403,
        durationMs: Date.now() - ctx.start,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        userId: session.user.id,
        userRole: userRoleStr,
        error: '无权限访问',
        meta,
      })
      throw new ServiceError('FORBIDDEN')
    }

    if (actionName && LOG_EXCLUSIONS.has(actionName)) {
      return session.user
    }

    if (actionName) {
      void writeAuditLog({
        actorUserId: session.user.id,
        actorRole: userRoleStr,
        requestId: ctx.requestId,
        organizationId: session.session?.activeOrganizationId ?? null,
        action: actionName,
        targetType: 'ServerFn',
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        success: true,
      })
    }

    void writeSystemLog({
      level: 'info',
      requestId: ctx.requestId,
      method: ctx.request.method,
      path: ctx.path,
      query: ctx.query,
      status: 200,
      durationMs: Date.now() - ctx.start,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      userId: session.user.id,
      userRole: userRoleStr,
      meta,
    })

    return session.user
  } catch (error) {
    if (error instanceof ServiceError) throw error
    logUnexpectedGuardError(ctx, error, meta)
    throw error
  }
}

/**
 * 要求用户有指定的细粒度权限
 * 使用 better-auth 的 access control
 */
export async function requirePermission(
  permission: string,
  options?: {
    organizationId?: string
    actionName?: string
  }
) {
  const ctx = resolveRequestContext()
  const meta: Prisma.InputJsonObject = { permission, action: options?.actionName ?? null }

  try {
    const session = await assertAuthenticatedSession(ctx, meta)
    const hasPermission = await checkPermission(session.user.id, permission, options, ctx.request.headers)

    if (!hasPermission) {
      const role = session.user.role || ''
      void writeSystemLog({
        level: 'warn',
        requestId: ctx.requestId,
        method: ctx.request.method,
        path: ctx.path,
        query: ctx.query,
        status: 403,
        durationMs: Date.now() - ctx.start,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        userId: session.user.id,
        userRole: role,
        error: `缺少权限: ${permission}`,
        meta,
      })
      throw new ServiceError('FORBIDDEN')
    }

    if (options?.actionName && LOG_EXCLUSIONS.has(options.actionName)) {
      return session.user
    }

    if (options?.actionName) {
      void writeAuditLog({
        actorUserId: session.user.id,
        actorRole: session.user.role || '',
        requestId: ctx.requestId,
        organizationId: options?.organizationId ?? session.session?.activeOrganizationId ?? null,
        action: options.actionName,
        targetType: 'ServerFn',
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        success: true,
        meta: { permission },
      })
    }

    void writeSystemLog({
      level: 'info',
      requestId: ctx.requestId,
      method: ctx.request.method,
      path: ctx.path,
      query: ctx.query,
      status: 200,
      durationMs: Date.now() - ctx.start,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      userId: session.user.id,
      userRole: session.user.role || '',
      meta,
    })

    return session.user
  } catch (error) {
    if (error instanceof ServiceError) throw error
    logUnexpectedGuardError(ctx, error, meta)
    throw error
  }
}
