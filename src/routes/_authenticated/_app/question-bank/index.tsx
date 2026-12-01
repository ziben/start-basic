import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { QuestionBankPage } from '~/modules/question-bank/question-bank-page'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/question-bank/')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'question-bank'),
  validateSearch: z.object({
    view: z.enum(['mine', 'public', 'manage', 'import', 'papers']).catch('mine').default('mine'),
  }),
  component: Page,
})

function Page() {
  const { view } = Route.useSearch()
  return <QuestionBankPage view={view} />
}
