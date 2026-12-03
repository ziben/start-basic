import prisma from '@/shared/lib/db'
import type { Prisma } from '~/generated/prisma/client'
import { appEventBus } from '~/modules/events'
import {
  extractCatalogAliases,
  findStandardMetricByCode,
  normalizeMetricAliasKey,
  STANDARD_HEALTH_METRICS,
  type StandardHealthMetricDef,
} from '../catalog/standard-metrics'

export interface UserHealthCatalogItem {
  readonly id: string
  readonly code: string
  readonly name: string
  readonly category: string | null
  readonly defaultUnit: string | null
  readonly aliases: string[]
  readonly usageCount: number
  readonly isStandard: boolean
}

export interface ListHealthCatalogResult {
  readonly items: UserHealthCatalogItem[]
  readonly standardOptions: readonly StandardHealthMetricDef[]
}

export interface MergeHealthCatalogInput {
  readonly sourceCatalogId: string
  readonly targetCode: string
}

export const HealthCatalogService = {
  async listForUser(userId: string): Promise<ListHealthCatalogResult> {
    const grouped = await prisma.healthMetricResult.groupBy({
      by: ['metricId'],
      where: {
        report: { userId, deletedAt: null },
        metricId: { not: null },
      },
      _count: { _all: true },
    })

    const countByMetricId = new Map<string, number>()
    for (const row of grouped) {
      if (row.metricId) {
        countByMetricId.set(row.metricId, row._count._all)
      }
    }

    const metricIds = [...countByMetricId.keys()]
    const catalogs =
      metricIds.length > 0
        ? await prisma.healthMetricCatalog.findMany({
            where: { id: { in: metricIds } },
            orderBy: [{ category: 'asc' }, { name: 'asc' }],
          })
        : []

    return {
      items: catalogs.map((catalog) => ({
        id: catalog.id,
        code: catalog.code,
        name: catalog.name,
        category: catalog.category,
        defaultUnit: catalog.defaultUnit,
        aliases: extractCatalogAliases(catalog.aliases),
        usageCount: countByMetricId.get(catalog.id) ?? 0,
        isStandard: findStandardMetricByCode(catalog.code) !== null,
      })),
      standardOptions: STANDARD_HEALTH_METRICS,
    }
  },

  async mergeMetricForUser(userId: string, input: MergeHealthCatalogInput) {
    const sourceCatalogId = input.sourceCatalogId.trim()
    const targetCode = input.targetCode.trim()

    if (!sourceCatalogId || !targetCode) {
      throw new Error('请选择要归并的源指标和目标标准指标')
    }

    const source = await prisma.healthMetricCatalog.findUnique({
      where: { id: sourceCatalogId },
    })
    if (!source) {
      throw new Error('源指标目录不存在')
    }
    if (source.code === targetCode) {
      throw new Error('不能将指标归并到自身')
    }

    const standardTarget = findStandardMetricByCode(targetCode)
    const existingTarget = standardTarget
      ? null
      : await prisma.healthMetricCatalog.findUnique({ where: { code: targetCode } })

    if (!standardTarget && !existingTarget) {
      throw new Error('目标标准指标不存在')
    }

    const result = await prisma.$transaction(async (tx) => {
      const target = standardTarget
        ? await tx.healthMetricCatalog.upsert({
            where: { code: standardTarget.code },
            update: {},
            create: {
              code: standardTarget.code,
              name: standardTarget.name,
              category: standardTarget.category,
              defaultUnit: standardTarget.defaultUnit,
              aliases: [...standardTarget.aliases],
            },
          })
        : (existingTarget as NonNullable<typeof existingTarget>)

      const updated = await tx.healthMetricResult.updateMany({
        where: {
          metricId: source.id,
          report: { userId },
        },
        data: { metricId: target.id },
      })

      let finalTarget = target
      if (!findStandardMetricByCode(source.code)) {
        const currentAliases = extractCatalogAliases(target.aliases)
        const sourceNames = [source.name, ...extractCatalogAliases(source.aliases)]
        const existingKeys = new Set(currentAliases.map((alias) => normalizeMetricAliasKey(alias)))
        const nextAliases = [...currentAliases]

        for (const candidate of sourceNames) {
          const key = normalizeMetricAliasKey(candidate)
          if (key && !existingKeys.has(key)) {
            existingKeys.add(key)
            nextAliases.push(candidate.trim())
          }
        }

        if (nextAliases.length > currentAliases.length) {
          finalTarget = await tx.healthMetricCatalog.update({
            where: { id: target.id },
            data: { aliases: nextAliases as Prisma.InputJsonValue },
          })
        }
      }

      return {
        mergedCount: updated.count,
        targetCatalog: {
          id: finalTarget.id,
          code: finalTarget.code,
          name: finalTarget.name,
          category: finalTarget.category,
          defaultUnit: finalTarget.defaultUnit,
          aliases: extractCatalogAliases(finalTarget.aliases),
        },
      }
    })

    void appEventBus.emit('health.catalog.merged', {
      userId,
      sourceCatalogId,
      targetCode: result.targetCatalog.code,
      targetName: result.targetCatalog.name,
      mergedCount: result.mergedCount,
      mergedAt: new Date(),
    })

    return result
  },
}
