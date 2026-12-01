import type { NavGroup, NavItem } from '~/components/layout/types'
import { getRuntimeConfig, type RuntimeConfigKey } from '~/infrastructure/config/runtime-config'
import { ServiceError } from '~/shared/utils/service-error'
import { getModuleManifest, moduleManifests } from './manifests'

export function isModuleEnabled(moduleKey: string): boolean {
  const manifest = getModuleManifest(moduleKey)
  if (!manifest?.featureFlag) return true

  return Boolean(getRuntimeConfig(manifest.featureFlag as RuntimeConfigKey))
}

function matchesPrefix(url: string, prefix: string): boolean {
  return url === prefix || url.startsWith(`${prefix}/`)
}

export function isRouteEnabledForModules(url: string): boolean {
  for (const manifest of moduleManifests) {
    if (!manifest.routePrefixes?.length) continue
    if (manifest.routePrefixes.some((prefix) => matchesPrefix(url, prefix))) {
      return isModuleEnabled(manifest.key)
    }
  }
  return true
}

export function assertModuleEnabled(moduleKey: string): void {
  if (!isModuleEnabled(moduleKey)) {
    throw new ServiceError('FORBIDDEN', `模块 "${moduleKey}" 当前已禁用`)
  }
}

function filterNavItemsByModuleFlags(items: NavItem[]): NavItem[] {
  const result: NavItem[] = []

  for (const item of items) {
    if ('items' in item && item.items) {
      const children = filterNavItemsByModuleFlags(item.items as NavItem[])
      if (children.length > 0) {
        result.push({ ...item, items: children } as NavItem)
      }
      continue
    }

    const url = 'url' in item ? String(item.url || '') : ''
    if (!url || isRouteEnabledForModules(url)) {
      result.push(item)
    }
  }

  return result
}

export function filterNavGroupsByModuleFlags(groups: NavGroup[]): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: filterNavItemsByModuleFlags(group.items || []),
    }))
    .filter((group) => group.items.length > 0)
}
