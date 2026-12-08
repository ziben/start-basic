import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { userQueryKeys } from './query-keys'

export const CACHE_TIME = {
  SHORT: 1000 * 30, // 30 seconds - 用户数据等频繁变化的数据
  MEDIUM: 1000 * 60 * 5, // 5 minutes - 一般数据
  LONG: 1000 * 60 * 30, // 30 minutes - 静态配置数据
} as const

function isUnauthorizedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const record = error as { status?: unknown; code?: unknown }
  return record.status === 401 || record.code === 'UNAUTHORIZED'
}

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  )
    return false
  return failureCount < 1
}

let lastUnauthorizedAt = 0

export function createQueryClient() {
  const handleGlobalError = (error: unknown) => {
    if (typeof window === 'undefined' || !isUnauthorizedError(error)) return

    const now = Date.now()
    if (now - lastUnauthorizedAt < 3_000) return
    lastUnauthorizedAt = now

    queryClient.setQueryData(userQueryKeys.current, null)
    void queryClient.invalidateQueries({ queryKey: userQueryKeys.current })

    const pathname = window.location.pathname
    if (
      pathname.startsWith('/sign-in') ||
      pathname.startsWith('/sign-up') ||
      pathname.startsWith('/forgot-password') ||
      pathname.startsWith('/m/login')
    ) {
      return
    }

    toast.error('登录状态已过期，请重新登录')
    const redirectTarget = `${window.location.pathname}${window.location.search}`
    const loginPath = pathname.startsWith('/m') ? '/m/login' : '/sign-in'
    window.location.assign(`${loginPath}?redirect=${encodeURIComponent(redirectTarget)}`)
  }

  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: handleGlobalError,
    }),
    mutationCache: new MutationCache({
      onError: handleGlobalError,
    }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        staleTime: CACHE_TIME.MEDIUM,
        gcTime: CACHE_TIME.LONG,
        retry: shouldRetryQuery,
      },
      mutations: {
        retry: 0,
      },
    },
  })

  return queryClient
}
