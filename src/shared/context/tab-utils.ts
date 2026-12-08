import type { Tab, TabScope } from '@/shared/types/tab-types'

export function normalizeTabPath(path: string): string {
  if (path === '/admin') return '/admin/dashboard'
  if (path.startsWith('/settings/')) return '/settings'
  return path
}

export function getTabScope(path: string): TabScope {
  return path.startsWith('/admin') ? 'ADMIN' : 'APP'
}

export function dedupeTabs(tabs: Tab[]): Tab[] {
  const byScopeAndPath = new Map<string, Tab>()

  for (const tab of tabs) {
    const path = normalizeTabPath(tab.path)
    const scope = tab.scope ?? getTabScope(path)
    const key = `${scope}:${path}`
    const existing = byScopeAndPath.get(key)

    if (!existing || (existing.closable !== false && tab.closable === false)) {
      byScopeAndPath.set(key, { ...tab, path, scope })
    }
  }

  return Array.from(byScopeAndPath.values()).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

export function getTitleForPath(path: string): string {
  const titleMap: Record<string, string> = {
    '/dashboard': '控制台',
    '/admin/dashboard': '系统概览',
    '/admin/modules': '模块诊断',
    '/admin/users': '用户管理',
    '/admin/rbac/roles': '角色与模板',
    '/admin/rbac/org-roles': '组织角色',
    '/admin/rbac/permissions': '权限定义',
    '/admin/log': '日志与审计',
    '/settings': '账号设置',
    '/admin/system-config': '系统设置',
    '/admin/navigation': '菜单管理',
    '/admin/translation': '翻译管理',
    '/admin/organizations': '组织列表',
    '/admin/members': '组织成员',
    '/admin/department': '部门管理',
    '/admin/invitations': '组织邀请',
    '/admin/account': '账号管理',
    '/admin/session': '会话管理',
    '/admin/verification': '认证记录',
    '/admin/rolenavgroup': '角色菜单配置',
    '/admin/userrolenavgroup': '用户菜单配置',
    '/admin/payment/orders': '支付订单',
    '/health/reports': '体检报告',
    '/health/reports/new': '新建体检识别',
    '/health/persons': '人员档案',
    '/health/compare': '跨期与趋势',
    '/question-bank': '题库与组卷',
    '/help-center': '帮助中心',
  }

  if (titleMap[path]) return titleMap[path]
  if (path.startsWith('/question-bank/papers/')) return '试卷编辑'
  if (path.startsWith('/health/reports/')) return '体检报告详情'
  if (path.startsWith('/health/persons/')) return '人员健康档案'

  const segments = path.split('/').filter(Boolean)
  const lastSegment = segments.at(-1)

  if (lastSegment) {
    const segmentMap: Record<string, string> = {
      settings: '设置',
      profile: '个人资料',
      dashboard: '概览',
      users: '用户',
      roles: '角色',
      permissions: '权限',
      log: '日志',
      audit: '审计',
      account: '账户',
      security: '安全',
      identity: '身份认证',
      system: '系统',
    }

    if (segmentMap[lastSegment.toLowerCase()]) {
      return segmentMap[lastSegment.toLowerCase()]!
    }

    return lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1)
  }

  return '详情页'
}
