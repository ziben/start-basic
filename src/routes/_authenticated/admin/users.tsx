import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { tableSearchSchema } from '@/shared/schemas/search-params.schema'
import { getUsersFn } from '~/modules/identity/users/server-fns/user.fn'
import AdminUsers from '~/modules/identity/users/users-page'
import { adminUsersQueryKeys } from '~/shared/lib/query-keys'

export const Route = createFileRoute('/_authenticated/admin/users')({
  validateSearch: tableSearchSchema.extend({
    banned: z
      .array(z.enum(['true', 'false']))
      .optional()
      .catch(undefined),
  }),
  loaderDeps: ({ search }) => ({
    page: search.page ?? 1,
    pageSize: search.pageSize ?? 10,
    filter: search.filter ? search.filter : undefined,
    sortBy: search.sortBy,
    sortDir: search.sortBy ? search.sortDir : undefined,
    banned: search.banned?.length === 1 ? search.banned[0] === 'true' : undefined,
  }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData({
      queryKey: adminUsersQueryKeys.list(deps),
      queryFn: () => getUsersFn({ data: deps }),
    }),
  component: AdminUsers,
})
