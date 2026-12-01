import type { NavGroup } from '~/components/layout/types'
import { buildAdminNavigationGroups } from '~/modules/manifests'

const BASE_ADMIN_GROUPS = [
  {
    group: '概览',
    items: [{ title: '系统概览', url: '/admin/dashboard', icon: 'LayoutDashboard' }],
  },
  {
    group: '系统配置',
    order: 3,
    items: [{ title: '翻译管理', url: '/admin/translation', icon: 'Languages' }],
  },
  { group: '用户与权限' },
  { group: '组织管理' },
  { group: '业务管理' },
  { group: '健康管理' },
  {
    group: '运维与审计',
    order: 2,
    items: [{ title: '模块诊断', url: '/admin/modules', icon: 'Boxes' }],
  },
] as const

export const adminNavigationGroups: NavGroup[] = buildAdminNavigationGroups(BASE_ADMIN_GROUPS)
