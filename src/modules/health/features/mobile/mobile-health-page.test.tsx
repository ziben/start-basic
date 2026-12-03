import type { ReactNode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MobileHealthPage } from './mobile-health-page'

const mocks = vi.hoisted(() => ({
  vitalLogs: () => [
    {
      id: 'v-prev',
      type: 'BLOOD_PRESSURE',
      measuredAt: '2026-05-30T08:00:00.000Z',
      context: '睡前',
      valuePrimary: 126,
      valueSecondary: 81,
      heartRate: 70,
      unit: 'mmHg',
    },
  ],
  user: { id: 'user-1', name: '张三' } as { id: string; name: string } | null,
  createVital: vi.fn(),
  updateFollowUp: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))
vi.mock('~/shared/context/auth-context', () => ({
  useAuth: () => ({ user: mocks.user }),
}))
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))
vi.mock('../../shared/hooks/use-health-persons', () => ({
  useHealthPersonsQuery: () => ({ data: [{ id: 'person-1', name: '本人' }] }),
}))
vi.mock('../../shared/hooks/use-health-care', () => ({
  useHealthPersonProfileQuery: () => ({
    data: {
      person: { id: 'person-1', name: '本人', ageYears: 34, bloodType: 'O', bmi: 22.1, allergies: ['海鲜'] },
      vitalLogs: mocks.vitalLogs(),
      followUps: [{ id: 'fu-1', title: '复查血脂', dueDate: '2026-12-20T00:00:00.000Z', status: 'PENDING' }],
      medications: [{ id: 'med-1', name: '维生素D', dosage: '800IU', frequency: '每日一次', status: 'ACTIVE' }],
      latestAbnormalMetrics: [{ id: 'm-1', rawName: '总胆固醇', valueText: '5.9', unit: 'mmol/L' }],
    },
    isLoading: false,
  }),
  useCreateHealthVital: () => ({ mutateAsync: mocks.createVital, isPending: false }),
  useUpdateHealthFollowUpStatus: () => ({ mutateAsync: mocks.updateFollowUp, isPending: false }),
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.user = { id: 'user-1', name: '张三' }
  mocks.createVital.mockResolvedValue({ id: 'v-1' })
})

describe('MobileHealthPage', () => {
  it('saves blood pressure log and switches between follow-up and visit summary tabs', async () => {
    const user = userEvent.setup()
    render(<MobileHealthPage />)

    await user.type(screen.getByLabelText('收缩压'), '120')
    await user.type(screen.getByLabelText('舒张压'), '78')
    await user.click(screen.getByRole('button', { name: '保存体征' }))

    await waitFor(() =>
      expect(mocks.createVital).toHaveBeenCalledWith(
        expect.objectContaining({
          personId: 'person-1',
          type: 'BLOOD_PRESSURE',
          valuePrimary: 120,
          valueSecondary: 78,
        })
      )
    )

    await user.click(screen.getByRole('tab', { name: '复查提醒' }))
    expect(screen.getByText('复查血脂')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: '就诊摘要' }))
    expect(screen.getByText('海鲜')).toBeInTheDocument()
    expect(screen.getByText(/维生素D/)).toBeInTheDocument()
  })

  it('supports context pill selection and filling previous vital values', async () => {
    const user = userEvent.setup()
    render(<MobileHealthPage />)

    await user.click(screen.getByRole('button', { name: '回填上次' }))
    expect(screen.getByLabelText('收缩压')).toHaveValue(126)
    expect(screen.getByLabelText('舒张压')).toHaveValue(81)
    expect(screen.getByRole('button', { name: '睡前' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: '空腹' }))
    expect(screen.getByRole('button', { name: '空腹' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: '保存体征' }))

    await waitFor(() =>
      expect(mocks.createVital).toHaveBeenCalledWith(
        expect.objectContaining({
          context: '空腹',
          valuePrimary: 126,
          valueSecondary: 81,
        })
      )
    )
  })

  it('prompts login when unauthenticated', () => {
    mocks.user = null
    render(<MobileHealthPage />)
    expect(screen.getByRole('link', { name: '前往登录' })).toHaveAttribute('href', '/m/login')
  })
})
