import type { AppModuleManifest, ModuleNavItemConfig } from '~/core/module-registry'
import { auditManifest } from './audit/manifest'
import { authManifest } from './auth/manifest'
import { healthManifest } from './health/manifest'
import { identityManifest } from './identity/manifest'
import { navigationManifest } from './navigation/manifest'
import { organizationManifest } from './organization/manifest'
import { paymentManifest } from './payment/manifest'
import { questionBankManifest } from './question-bank/manifest'
import { rbacManifest } from './rbac/manifest'
import { systemConfigManifest } from './system-config/manifest'

export const moduleManifests: readonly AppModuleManifest[] = [
  authManifest,
  paymentManifest,
  healthManifest,
  identityManifest,
  auditManifest,
  navigationManifest,
  organizationManifest,
  rbacManifest,
  systemConfigManifest,
  questionBankManifest,
]

export function getModuleManifest(key: string): AppModuleManifest | undefined {
  return moduleManifests.find((manifest) => manifest.key === key)
}

export function collectTableOwners(
  manifests: readonly AppModuleManifest[] = moduleManifests
): Record<string, string> {
  const owners: Record<string, string> = {}

  for (const manifest of manifests) {
    for (const table of manifest.ownedTables ?? []) {
      if (owners[table] && owners[table] !== manifest.key) {
        throw new Error(`Duplicate table ownership "${table}": ${owners[table]} vs ${manifest.key}`)
      }
      owners[table] = manifest.key
    }
  }

  return owners
}

export interface AdminNavBaseGroup {
  readonly group: string
  readonly order?: number
  readonly items?: readonly ModuleNavItemConfig[]
}

export interface AggregatedNavGroup {
  title: string
  items: Array<{
    title: string
    url: string
    icon?: string
    badge?: string
  }>
}

export function buildAdminNavigationGroups(
  baseGroups: readonly AdminNavBaseGroup[],
  manifests: readonly AppModuleManifest[] = moduleManifests
): AggregatedNavGroup[] {
  const buckets = new Map<string, Array<{ order: number; seq: number; item: ModuleNavItemConfig }>>()
  const groupOrder: string[] = []
  let seq = 0

  const ensureGroup = (groupName: string) => {
    if (!buckets.has(groupName)) {
      buckets.set(groupName, [])
      groupOrder.push(groupName)
    }
    return buckets.get(groupName)!
  }

  for (const base of baseGroups) {
    const entries = ensureGroup(base.group)
    const order = base.order ?? 100
    for (const item of base.items ?? []) {
      entries.push({ order, seq: seq++, item })
    }
  }

  for (const manifest of manifests) {
    for (const contribution of manifest.navigation ?? []) {
      const entries = ensureGroup(contribution.group)
      const order = contribution.order ?? 50
      for (const item of contribution.items) {
        entries.push({ order, seq: seq++, item })
      }
    }
  }

  return groupOrder
    .map((title) => ({
      title,
      items: buckets
        .get(title)!
        .slice()
        .sort((a, b) => a.order - b.order || a.seq - b.seq)
        .map(({ item }) => ({
          title: item.title,
          url: item.url,
          ...(item.icon ? { icon: item.icon } : {}),
          ...(item.badge ? { badge: item.badge } : {}),
        })),
    }))
    .filter((group) => group.items.length > 0)
}
