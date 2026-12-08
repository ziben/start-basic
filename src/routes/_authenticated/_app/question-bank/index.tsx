import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { QuestionBankPage } from '~/modules/question-bank/question-bank-page'
import { bankQueryKey } from '~/modules/question-bank/shared/hooks'
import { questionBankBootstrapFn } from '~/modules/question-bank/shared/server-fns/question-bank.fn'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/question-bank/')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'question-bank'),
  validateSearch: z.object({
    view: z.enum(['mine', 'public', 'manage', 'import', 'papers']).catch('mine').default('mine'),
  }),
  loader: ({ context }) => {
    if (!context.user?.id) return undefined
    const actor = { userId: context.user.id, role: context.user.role ?? null }
    return context.queryClient.ensureQueryData({
      queryKey: [...bankQueryKey, actor, 'bootstrap'],
      queryFn: () => questionBankBootstrapFn(),
    })
  },
  component: Page,
})

function Page() {
  const { view } = Route.useSearch()
  return <QuestionBankPage view={view} />
}
