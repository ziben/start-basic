import { useQuery } from '@tanstack/react-query'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { userQueryKeys } from '~/shared/lib/query-keys'
import { getCurrentUserFn } from '~/shared/server-fns/auth.fn'

/**
 * Reuses the root route's `userQueryKeys.current` React Query cache
 * instead of firing a duplicate `/api/auth/get-session` waterfall.
 */
export function useAuth() {
  const query = useQuery({
    queryKey: userQueryKeys.current,
    queryFn: ({ signal }) => getCurrentUserFn({ signal }),
    staleTime: CACHE_TIME.MEDIUM,
    gcTime: 10 * 60 * 1000,
  })

  return {
    ...query,
    data: query.data ? { user: query.data } : null,
  }
}
