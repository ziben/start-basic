import { getRequest, getRequestHeaders } from '@tanstack/react-start/server'
import { auth } from './auth'

export interface AuthSessionUser {
  id: string
  name: string
  email: string
  emailVerified?: boolean | null
  image?: string | null
  role?: string | null
  banned?: boolean | null
}

export interface AuthSessionData {
  user: AuthSessionUser
  session?: {
    id?: string
    activeOrganizationId?: string | null
    activeTeamId?: string | null
  } | null
}

const requestSessionCache = new WeakMap<Request, Promise<AuthSessionData | null>>()

/**
 * Memoizes Better Auth session lookup for the lifetime of a single HTTP request.
 * Avoids redundant DB/cookie checks across root beforeLoad, guards, and loaders.
 */
export async function getRequestSession(options?: {
  disableCookieCache?: boolean
}): Promise<AuthSessionData | null> {
  let request: Request | undefined
  try {
    request = getRequest()
  } catch {
    request = undefined
  }

  if (request && !options?.disableCookieCache) {
    const cached = requestSessionCache.get(request)
    if (cached) {
      return cached
    }
  }

  const headers = request?.headers ?? getRequestHeaders()
  const promise = Promise.resolve(
    auth.api.getSession({
      headers,
      ...(options?.disableCookieCache ? { query: { disableCookieCache: true } } : {}),
    }) as Promise<AuthSessionData | null>
  ).catch((error) => {
    if (request && !options?.disableCookieCache) {
      requestSessionCache.delete(request)
    }
    throw error
  })

  if (request && !options?.disableCookieCache) {
    requestSessionCache.set(request, promise)
  }

  return promise
}
