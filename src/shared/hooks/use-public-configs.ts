import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { PublicSystemConfig } from '~/modules/system-config/data/schema'
import { getPublicRuntimeConfigsFn } from '~/modules/system-config/server-fns/runtime-config.fn'
import { runtimeConfigQueryKeys } from '~/shared/lib/query-keys'

export function usePublicConfigs(): UseQueryResult<PublicSystemConfig[], Error> {
  return useQuery<PublicSystemConfig[]>({
    queryKey: runtimeConfigQueryKeys.public(),
    queryFn: async () => {
      const result = await getPublicRuntimeConfigsFn()
      return result as PublicSystemConfig[]
    },
  })
}
