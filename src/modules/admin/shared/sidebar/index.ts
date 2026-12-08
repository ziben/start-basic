import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { iconResolver as defaultIconResolver, type IconResolver } from '@/shared/utils/icon-resolver'
import { Menu } from 'lucide-react'
import { createAdminSidebarData, createSidebarData } from '~/components/layout/data/sidebar-data'
import type {
  SidebarData,
  NavItem,
  NavCollapsible,
  NavLink,
  SerializableNavItem,
  SerializableSidebarData,
} from '~/components/layout/types'
import { useTranslation } from '~/shared/hooks/use-translation'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { sidebarQueryKeys } from '~/shared/lib/query-keys'
import { getSidebarDataFn } from './api.fn'

type UseSidebarResult = {
  data: SidebarData
  isLoading: boolean
  error: unknown
}

type UseSidebarOptions = {
  enabled?: boolean
}

/**
 * 处理侧边栏数据的React Hook，包括数据获取、翻译和处理
 * @param iconResolver 可选的图标解析器，将字符串转换为组件
 * @returns 处理后的侧边栏数据和加载状态
 */
export function useSidebar(
  iconResolver?: IconResolver,
  scope: 'APP' | 'ADMIN' = 'APP',
  options?: UseSidebarOptions
): UseSidebarResult {
  const { t } = useTranslation()

  // 从API获取侧边栏数据
  const { data, isLoading, error } = useQuery({
    queryKey: sidebarQueryKeys.list(scope),
    queryFn: ({ signal }) => getSidebarDataFn({ data: scope, signal }),
    staleTime: CACHE_TIME.MEDIUM,
    enabled: options?.enabled ?? true,
  })

  const processedData = useMemo(() => {
    if (!data) return null
    return processSidebarData(data, t, iconResolver ?? defaultIconResolver)
  }, [data, t, iconResolver])

  // console.info('Sidebar hook data:', { data, localData, isLoading, error })

  // 如果出错或加载中且没有本地数据，使用默认数据
  if ((error || isLoading) && !processedData) {
    // 创建默认的侧边栏数据
    const defaultData = createDefaultSidebarData(t, scope)
    return {
      data: defaultData,
      isLoading,
      error,
    }
  }

  return {
    data: processedData || createDefaultSidebarData(t, scope),
    isLoading,
    error,
  }
}

function createDefaultSidebarData(translate: (key: string) => string, scope: 'APP' | 'ADMIN'): SidebarData {
  if (scope === 'ADMIN') return createAdminSidebarData(translate)

  const data = createSidebarData(translate)
  return {
    ...data,
    navGroups: data.navGroups.filter((group) => !group.items.some(hasAdminUrl)),
  }
}

function hasAdminUrl(item: NavItem): boolean {
  if ('url' in item) return item.url?.includes('/admin') ?? false
  return item.items?.some(hasAdminUrl) ?? false
}

/**
 * 处理侧边栏数据，将字符串翻译和解析图标
 */
function processSidebarData(
  data: SerializableSidebarData,
  translate: (key: string) => string,
  iconResolver: IconResolver
): SidebarData {
  return {
    ...data,
    // 使用服务器返回的数据（已被序列化为字符串标识），在客户端解析为组件
    teams:
      data.teams?.map((t) => ({
        ...t,
        logo: processIcon(t.logo as string, iconResolver),
      })) ?? [],
    navGroups: data.navGroups.map((group) => ({
      ...group,
      // 允许传入的 title 为翻译 key 或者已经是展示文本，translate 会尝试返回翻译文本
      title: translate(group.title),
      items: processNavItems(group.items, translate, iconResolver),
    })),
  }
}

/**
 * 递归处理导航项
 */
function processNavItems(
  items: Array<NavItem | SerializableNavItem>,
  translate: (key: string) => string,
  iconResolver: IconResolver
): NavItem[] {
  return items.map((item) => {
    // 处理基本属性：入参可能是从后端直接来的原始结构（icon 可能是字符串），这里做一次映射
    const title = translate(item.title)
    const icon = processIcon(item.icon as string, iconResolver)

    // 递归处理子项
    if ('items' in item && item.items && item.items.length > 0) {
      return {
        ...item,
        title,
        icon,
        items: processNavItems(item.items, translate, iconResolver),
      } as NavCollapsible
    }

    return {
      ...item,
      title,
      icon,
    } as NavLink
  })
}

/**
 * 处理图标，将字符串转换为组件
 */
function processIcon(iconName: string | null | undefined, iconResolver: IconResolver): React.ElementType | string {
  // 如果没有传入图标名称，返回默认的 Menu 名称字符串
  if (!iconName) return Menu

  // 使用传入的解析器去解析图标名称；如果解析失败，返回一个默认的 Menu 组件作为回退
  const resolved = iconResolver(iconName)
  return resolved ?? Menu
}
