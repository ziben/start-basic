/**
 * Translation ServerFn - 服务器函数层
 * [迁移自 admin/shared/server-fns/translation.fn.ts]
 */
import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'
// ============ 认证辅助函数 ============

import { requireAdmin } from '~/modules/admin/shared/server-fns/auth'

// ============ Schema 定义 ============

const CreateTranslationSchema = z.object({
  locale: z.string().min(1),
  key: z.string().min(1),
  value: z.string().min(1),
})

const UpdateTranslationSchema = z.object({
  id: z.string().min(1),
  locale: z.string().optional(),
  key: z.string().optional(),
  value: z.string().optional(),
})

// ============ ServerFn 定义 ============

export const getTranslationsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ locale: z.string().min(1).optional() }).optional())
  .handler(async ({ data }: { data?: { locale?: string } }) => {
    await requireAdmin('ListTranslations')
    const { TranslationService } = await import('../services/translation.service')
    return TranslationService.getList(data?.locale)
  })

export const getTranslationFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }: { data: { id: string } }) => {
    await requireAdmin('GetTranslationDetail')
    const { TranslationService } = await import('../services/translation.service')
    return TranslationService.getById(data.id)
  })

export const createTranslationFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof CreateTranslationSchema>) => CreateTranslationSchema.parse(data))
  .handler(async ({ data }: { data: z.infer<typeof CreateTranslationSchema> }) => {
    await requireAdmin('CreateTranslation')
    const { TranslationService } = await import('../services/translation.service')
    return TranslationService.create(data)
  })

export const updateTranslationFn = createServerFn({ method: 'POST' })
  .validator((data: z.infer<typeof UpdateTranslationSchema>) => UpdateTranslationSchema.parse(data))
  .handler(async ({ data }: { data: z.infer<typeof UpdateTranslationSchema> }) => {
    await requireAdmin('UpdateTranslation')
    const { TranslationService } = await import('../services/translation.service')
    const { id, ...updateData } = data
    return TranslationService.update(id, updateData)
  })

export const deleteTranslationFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }: { data: { id: string } }) => {
    await requireAdmin('DeleteTranslation')
    const { TranslationService } = await import('../services/translation.service')
    return TranslationService.delete(data.id)
  })

/**
 * 导入翻译
 */
export const importTranslationsFn = createServerFn({ method: 'POST' })
  .validator(z.array(z.object({ locale: z.string().min(1), key: z.string().min(1), value: z.string() })))
  .handler(async ({ data }: { data: Array<{ locale: string; key: string; value: string }> }) => {
    await requireAdmin('ImportTranslations')
    const { TranslationService } = await import('../services/translation.service')
    return TranslationService.import(data)
  })

/**
 * 导出翻译为 CSV
 * 注意：由于 createServerFn 默认行为，我们可能需要特殊处理 Response
 */
export const exportTranslationsFn = createServerFn({ method: 'GET' })
  .validator(z.object({ locale: z.string().min(1).optional() }).optional())
  .handler(async ({ data }: { data?: { locale?: string } }) => {
    await requireAdmin('ExportTranslations')
    const { TranslationService } = await import('../services/translation.service')
    const csv = await TranslationService.exportCsv(data?.locale)

    const safeLocale = (data?.locale || 'all').replace(/[^a-zA-Z0-9_-]/g, '_') || 'all'

    // 直接返回 Response 会被 TanStack Start 识别
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="translations-${safeLocale}.csv"`,
      },
    })
  })
