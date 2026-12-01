import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import { moduleFlagsQueryKeys } from '~/shared/lib/query-keys'
import { getModuleEnabledStatesFn } from '~/shared/server-fns/module-flags.fn'

/**
 * 路由前置守卫：校验带特性开关的模块是否已启用，未启用则跳转至禁用提示页。
 */
export async function assertModuleRouteEnabled(queryClient: QueryClient, moduleKey: string): Promise<void> {
  const states = await queryClient.fetchQuery({
    queryKey: moduleFlagsQueryKeys.all,
    queryFn: () => getModuleEnabledStatesFn(),
    staleTime: 30_000,
  })

  if (states[moduleKey] === false) {
    throw redirect({
      to: '/module-disabled',
      search: { module: moduleKey },
    })
  }
}
