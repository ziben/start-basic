import type { ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type MockUser = {
  id: string
  name?: string | null
  email?: string | null
  role?: string | null
}

const mocks = vi.hoisted(() => ({
  user: null as MockUser | null,
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
    className,
  }: {
    children: ReactNode
    to: string
    search?: Record<string, string>
    className?: string
  }) => {
    const query = search ? new URLSearchParams(search).toString() : ''
    const href = query ? `${to}?${query}` : to
    return (
      <a href={href} className={className}>
        {children}
      </a>
    )
  },
}))

vi.mock('@/shared/context/auth-context', () => ({
  useAuth: () => ({ user: mocks.user }),
}))

import { PortalHomepage } from './portal-homepage'

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.user = null
})

describe('PortalHomepage', () => {
  it('renders guest hero, core scenario directories, and platform capabilities', () => {
    render(<PortalHomepage />)

    expect(screen.getByRole('heading', { name: '家庭健康档案与个人题库，收进同一处工作台' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '立即开始' })).toHaveAttribute('href', '/sign-up')
    expect(screen.getByRole('link', { name: '登录工作台' })).toHaveAttribute('href', '/sign-in')
    expect(screen.getByRole('link', { name: '移动端入口' })).toHaveAttribute('href', '/m')

    expect(screen.getByRole('heading', { name: '家庭健康与慢病管理' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '个人题库与组卷工作台' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /家庭成员档案/ })).toHaveAttribute('href', '/health/persons')
    expect(screen.getByRole('link', { name: /私有与公共题库/ })).toHaveAttribute('href', '/question-bank?view=mine')

    expect(screen.getByRole('heading', { name: '桌面与移动端同步' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '账号认证与权限隔离' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '明暗主题与开放架构' })).toBeInTheDocument()
  })

  it('switches workspace preview members and tabs interactively', async () => {
    const user = userEvent.setup()
    render(<PortalHomepage />)

    expect(screen.getByText('示例预览')).toBeInTheDocument()
    expect(screen.getByText('2026 年度体检报告')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '进入健康档案' })).toHaveAttribute('href', '/health/reports')

    await user.click(screen.getByRole('button', { name: '父亲' }))
    expect(screen.getByText('甲状腺超声复查')).toBeInTheDocument()
    expect(screen.getByText('12 天后到期')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: '题库组卷' }))
    expect(screen.getByText('高中数学 · 函数与导数')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '进入题库工作台' })).toHaveAttribute('href', '/question-bank')

    await user.click(screen.getByRole('button', { name: '试卷编排' }))
    expect(screen.getByText('A4 双栏与单栏打印预览')).toBeInTheDocument()
  })

  it('renders authenticated user greeting and quick links without admin entry for standard user', () => {
    mocks.user = {
      id: 'user-1',
      name: '张明',
      email: 'zhangming@example.com',
      role: 'user',
    }

    render(<PortalHomepage />)

    expect(screen.getByRole('heading', { name: '欢迎回来，张明' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '进入工作台' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: '新建体检识别' })).toHaveAttribute('href', '/health/reports/new')
    expect(screen.getByRole('link', { name: '工作台概览' })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: '慢病随手记' })).toHaveAttribute('href', '/m/health')
    expect(screen.queryByRole('link', { name: '管理后台' })).not.toBeInTheDocument()
  })

  it('shows admin entry for admin role users', () => {
    mocks.user = {
      id: 'admin-1',
      name: '管理员',
      email: 'admin@example.com',
      role: 'user, admin',
    }

    render(<PortalHomepage />)

    expect(screen.getByRole('link', { name: '管理后台' })).toHaveAttribute('href', '/admin')
  })
})
