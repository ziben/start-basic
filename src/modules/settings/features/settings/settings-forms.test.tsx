import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountForm } from './account/account-form'
import { DisplayForm } from './display/display-form'
import { NotificationsForm } from './notifications/notifications-form'

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  setLocale: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  preference: {
    birthDate: '1994-06-15',
    language: 'zh' as 'zh' | 'en' | null,
    notificationType: 'all' as 'all' | 'mentions' | 'none',
    communicationEmails: false,
    socialEmails: true,
    marketingEmails: false,
    securityEmails: true,
    sidebarItems: ['recents', 'home'] as Array<'recents' | 'home' | 'applications' | 'desktop' | 'downloads' | 'documents'>,
  },
}))

vi.mock('sonner', () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}))
vi.mock('@/shared/context/auth-context', () => ({
  useAuth: () => ({
    user: {
      name: '示例用户',
      email: 'user@example.com',
      image: null,
      emailVerified: true,
    },
  }),
}))
vi.mock('@/shared/context/locale-context', () => ({
  useOptionalLocale: () => ({
    locale: 'zh',
    setLocale: mocks.setLocale,
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: (props: { to: string; children: React.ReactNode }) => <a href={props.to}>{props.children}</a>,
}))
vi.mock('~/modules/identity/preferences/hooks/use-user-preference', () => ({
  useUserPreferenceQuery: () => ({
    data: mocks.preference,
    isLoading: false,
    error: null,
  }),
  useUpdateUserPreference: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
  }),
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.mutateAsync.mockResolvedValue({ ...mocks.preference, language: 'en' })
})

describe('用户设置持久化表单', () => {
  it('账号页加载并保存出生日期和界面语言', async () => {
    const user = userEvent.setup()
    render(<AccountForm />)

    expect(screen.getByDisplayValue('示例用户')).toHaveAttribute('readonly')
    expect(screen.getByRole('link', { name: '前往修改' })).toHaveAttribute('href', '/settings')
    expect(screen.getByLabelText('出生日期')).toHaveValue('1994-06-15')

    await user.selectOptions(screen.getByLabelText('界面语言'), 'en')
    await user.click(screen.getByRole('button', { name: '保存账号设置' }))

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      birthDate: '1994-06-15',
      language: 'en',
    })
    expect(mocks.setLocale).toHaveBeenCalledWith('en')
    expect(mocks.toastSuccess).toHaveBeenCalledWith('账号偏好已保存')
  })

  it('通知页允许修改通知类型与邮件开关并提交保存', async () => {
    const user = userEvent.setup()
    render(<NotificationsForm />)

    await user.click(screen.getByRole('radio', { name: '仅提及我的消息' }))
    await user.click(screen.getByRole('switch', { name: '通信邮件' }))
    await user.click(screen.getByRole('button', { name: '保存通知设置' }))

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      notificationType: 'mentions',
      communicationEmails: true,
      socialEmails: true,
      marketingEmails: false,
      securityEmails: true,
    })
    expect(mocks.toastSuccess).toHaveBeenCalledWith('通知偏好已保存')
  })

  it('显示页允许勾选侧边栏显示项并提交保存', async () => {
    const user = userEvent.setup()
    render(<DisplayForm />)

    expect(screen.getByRole('checkbox', { name: '最近访问' })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: '应用' }))
    await user.click(screen.getByRole('button', { name: '保存显示设置' }))

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      sidebarItems: ['recents', 'home', 'applications'],
    })
    expect(mocks.toastSuccess).toHaveBeenCalledWith('显示偏好已保存')
  })
})
