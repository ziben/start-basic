import { createAdminSidebarData, createSidebarData } from '~/components/layout/data/sidebar-data'
import type {
  NavItem,
  SerializableNavItem,
  SerializableNavLink,
  SerializableSidebarData,
  SidebarData,
} from '~/components/layout/types'
import type { AuthSessionUser } from '~/modules/auth/shared/lib/request-session'

export type SidebarScope = 'APP' | 'ADMIN'

export function serializeIcon(value: unknown): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'function') {
    const fn = value as { displayName?: string; name?: string }
    return fn.displayName || fn.name || ''
  }
  if (value && typeof value === 'object' && ('displayName' in value || 'name' in value)) {
    const obj = value as { displayName?: string; name?: string }
    return obj.displayName || obj.name || ''
  }
  return String(value)
}

function serializeNavLink(item: {
  title: string
  url: unknown
  badge?: string
  icon?: unknown
}): SerializableNavLink {
  return {
    title: item.title,
    url: String(item.url || ''),
    badge: item.badge,
    icon: serializeIcon(item.icon),
  }
}

export function serializeNavItems(items: NavItem[]): SerializableNavItem[] {
  return (items || []).map((item) => {
    if ('items' in item && item.items) {
      return {
        title: item.title,
        badge: item.badge,
        icon: serializeIcon(item.icon),
        items: item.items.map((sub) => serializeNavLink(sub)),
      }
    }

    return serializeNavLink(item)
  })
}

function serializeSidebarData(data: SidebarData): SerializableSidebarData {
  return {
    ...data,
    teams: data.teams.map((team) => ({
      ...team,
      logo: serializeIcon(team.logo),
    })),
    navGroups: data.navGroups.map((group) => ({
      ...group,
      items: serializeNavItems(group.items),
    })),
  }
}

function createFallbackSidebarData(scope: SidebarScope): SerializableSidebarData {
  const t = (key: string): string => key
  return serializeSidebarData(scope === 'ADMIN' ? createAdminSidebarData(t) : createSidebarData(t))
}

export async function loadSidebarData(
  scope: SidebarScope,
  prefetchedUser?: AuthSessionUser | null
): Promise<SerializableSidebarData> {
  const { getRequest } = await import('@tanstack/react-start/server')
  const { auth } = await import('../../../auth/shared/lib/auth')
  const { getSidebarData } = await import('./server-utils')

  try {
    let resolvedUser = prefetchedUser
    if (!resolvedUser) {
      const { headers } = getRequest()!
      const session = await auth.api.getSession({ headers })
      resolvedUser = session?.user ?? null
    }

    const userId = resolvedUser?.id
    const role = resolvedUser?.role || 'public'

    return serializeSidebarData(await getSidebarData(userId, role, scope, resolvedUser))
  } catch (error) {
    if (scope === 'ADMIN') throw error
    console.error('Error fetching sidebar data:', error)
    return createFallbackSidebarData(scope)
  }
}
