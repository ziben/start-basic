import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
import { requireUser } from '~/modules/auth/shared/lib/require-auth'
import {
  commandSchema,
  idSchema,
  importInputSchema,
  paperSearchSchema,
  questionSearchSchema,
} from '../domain'

const QuestionBankBootstrapSchema = z.object({}).strict()

async function requireQuestionBankActor() {
  const { assertModuleEnabled } = await import('~/modules/module-flags')
  assertModuleEnabled('question-bank')
  return requireUser()
}

export const questionBankBootstrapFn = createServerFn({ method: 'GET' })
  .validator(QuestionBankBootstrapSchema.optional().default({}))
  .handler(async () => {
    const user = await requireQuestionBankActor()
    const { QuestionBankService } = await import('../services/question-bank.service')
    return QuestionBankService.bootstrap(user)
  })

export const searchBankQuestionsFn = createServerFn({ method: 'GET' })
  .validator(questionSearchSchema)
  .handler(async ({ data }) => {
    const user = await requireQuestionBankActor()
    const { QuestionBankService } = await import('../services/question-bank.service')
    return QuestionBankService.search(user, data)
  })

export const getBankQuestionFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: idSchema }))
  .handler(async ({ data }) => {
    const user = await requireQuestionBankActor()
    const { QuestionBankService } = await import('../services/question-bank.service')
    return QuestionBankService.getQuestion(user, data.id)
  })

export const getQuestionPaperFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: idSchema }))
  .handler(async ({ data }) => {
    const user = await requireQuestionBankActor()
    const { QuestionBankService } = await import('../services/question-bank.service')
    return QuestionBankService.getPaper(user, data.id)
  })

export const listQuestionPapersFn = createServerFn({ method: 'GET' })
  .validator(paperSearchSchema.optional())
  .handler(async ({ data }) => {
    const user = await requireQuestionBankActor()
    const { QuestionBankService } = await import('../services/question-bank.service')
    return QuestionBankService.listPapers(user, data ?? {})
  })

export const previewQuestionImportFn = createServerFn({ method: 'POST' })
  .validator(importInputSchema)
  .handler(async ({ data }) => {
    const user = await requireQuestionBankActor()
    const { QuestionBankService } = await import('../services/question-bank.service')
    return QuestionBankService.previewImport(user, data)
  })

export const questionBankCommandFn = createServerFn({ method: 'POST' })
  .validator(commandSchema)
  .handler(async ({ data }) => {
    const user = await requireQuestionBankActor()
    const { QuestionBankService } = await import('../services/question-bank.service')
    return QuestionBankService.command(user, data)
  })
