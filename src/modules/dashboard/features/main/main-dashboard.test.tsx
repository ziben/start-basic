import type { ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MainDashboardSummary } from '~/shared/services/dashboard.service'

const mocks = vi.hoisted(() => ({
  summary: null as MainDashboardSummary | null,
  refetch: vi.fn(),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: mocks.summary,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: mocks.refetch,
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))
vi.mock('@/components/layout/main', () => ({
  Main: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}))
vi.mock('@/components/layout/top-nav', () => ({
  TopNav: () => <nav aria-label='快捷导航' />,
}))
vi.mock('./components/overview', () => ({
  Overview: () => <div data-testid='overview-chart' />,
}))
vi.mock('./components/analytics-chart', () => ({
  AnalyticsChart: () => <div data-testid='analytics-chart' />,
}))

import Dashboard from './main-dashboard'

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.summary = {
    generatedAt: '2026-12-02T08:00:00.000Z',
    health: { personCount: 2, reportCount: 5, metricCount: 38, abnormalMetricCount: 3 },
    questionBank: { bankCount: 1, questionCount: 42, paperCount: 2 },
    monthlyActivity: [
      { monthKey: '2026-11', label: '11月', healthReports: 2, questionActivity: 1, total: 3 },
      { monthKey: '2026-12', label: '12月', healthReports: 3, questionActivity: 1, total: 4 },
    ],
    recentReports: [
      {
        id: 'rep-1',
        title: '2026 年度体检',
        examDate: '2026-11-20T00:00:00.000Z',
        createdAt: '2026-11-21T00:00:00.000Z',
        personName: '本人',
        metricCount: 18,
        abnormalCount: 2,
      },
    ],
    recentActivities: [
      {
        id: 'act-1',
        action: 'health.report.created',
        targetType: 'HealthReport',
        success: true,
        message: null,
        createdAt: '2026-11-21T00:00:00.000Z',
      },
    ],
    upcomingFollowUps: [
      {
        id: 'fu-1',
        personId: 'person-1',
        personName: '父亲',
        title: '复查甲状腺超声',
        dueDate: '2026-12-15T00:00:00.000Z',
        isOverdue: false,
        daysUntilDue: 12,
      },
    ],
  }
})

describe('MainDashboard', () => {
  it('renders live user summary metrics and switches tabs', async () => {
    const user = userEvent.setup()
    render(<Dashboard />)

    expect(screen.getByText('工作台概览')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('2026 年度体检')).toBeInTheDocument()
    expect(screen.getByText('2 项异常')).toBeInTheDocument()
    expect(screen.getByText('家庭健康复查提醒')).toBeInTheDocument()
    expect(screen.getByText('父亲 · 复查甲状腺超声')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: '趋势分析' }))
    expect(screen.getByText('异常指标占比')).toBeInTheDocument()
    expect(screen.getByText('8%')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: '最近报告' }))
    expect(screen.getByRole('link', { name: '新建体检识别' })).toBeInTheDocument()
  })
})
