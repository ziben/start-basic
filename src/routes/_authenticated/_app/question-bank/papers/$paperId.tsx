import { createFileRoute } from '@tanstack/react-router'
import { QuestionPaperPage } from '~/modules/question-bank/components/paper-editor'
import { assertModuleRouteEnabled } from '~/shared/utils/module-route-guard'

export const Route = createFileRoute('/_authenticated/_app/question-bank/papers/$paperId')({
  beforeLoad: async ({ context }) => assertModuleRouteEnabled(context.queryClient, 'question-bank'),
  component: Page,
})

function Page() {
  const { paperId } = Route.useParams()
  return <QuestionPaperPage paperId={paperId} />
}
