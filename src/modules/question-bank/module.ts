import { defineModule } from '~/core/module-registry'
import { questionBankManifest } from './manifest'
import { QuestionBankService } from './shared/services/question-bank.service'

export const questionBankModule = defineModule({
  key: questionBankManifest.key,
  version: questionBankManifest.version,
  dependencies: questionBankManifest.dependencies,
  manifest: questionBankManifest,
  exports: { services: { QuestionBankService } },
})
