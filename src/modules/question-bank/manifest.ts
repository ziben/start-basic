import { defineManifest } from '~/core/module-registry'

export const questionBankManifest = defineManifest({
  key: 'question-bank',
  version: '1.0.0',
  dependencies: ['auth'],
  featureFlag: 'module.question-bank.enabled',
  routePrefixes: ['/question-bank'],
  ownedTables: [
    'questionBank',
    'bankQuestion',
    'questionKnowledgePoint',
    'questionPaper',
    'questionPaperSection',
    'questionPaperItem',
    'questionImportBatch',
  ],
  exports: [{ name: 'services', keys: ['QuestionBankService'] }],
})
