import type { ReactNode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HealthPersonProfilePage } from './health-person-profile-page'

const mocks = vi.hoisted(() => ({
  createVital: vi.fn(),
  createMed: vi.fn(),
  createFollowUp: vi.fn(),
  updateFollowUpStatus: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

const sampleProfile = {
  person: {
    id: 'person-1',
    name: '父亲',
    gender: '男',
    birthDate: new Date('1960-05-01T00:00:00.000Z'),
    relationLabel: '父亲',
    heightCm: 170,
    bloodType: 'A',
    allergies: ['青霉素'],
    chronicConditions: ['高血压'],
    note: null,
    reportCount: 1,
    ageYears: 66,
    latestWeightKg: 70,
    bmi: 24.2,
  },
  latestAbnormalMetrics: [
    {
      id: 'm-1',
      reportId: 'rep-1',
      reportTitle: '2026 年度体检',
      rawName: '空腹血糖',
      category: '血糖代谢',
      valueText: '6.8',
      unit: 'mmol/L',
      referenceRange: '3.9-6.1',
      flag: 'HIGH',
    },
  ],
  recentAbnormalHistory: [
    {
      reportId: 'rep-1',
      title: '2026 年度体检',
      examDate: new Date('2026-05-01T00:00:00.000Z'),
      institution: '协和医院',
      abnormalMetrics: [{ id: 'm-1', rawName: '空腹血糖', valueText: '6.8', unit: 'mmol/L', referenceRange: '3.9-6.1', flag: 'HIGH' }],
    },
  ],
  reports: [
    {
      id: 'rep-1',
      title: '2026 年度体检',
      examDate: new Date('2026-05-01T00:00:00.000Z'),
      institution: '协和医院',
      reportType: 'ANNUAL_EXAM',
      summaryText: '建议控制饮食并复查血糖',
      metricCount: 10,
      abnormalCount: 1,
      findingCount: 1,
      createdAt: new Date('2026-05-01T00:00:00.000Z'),
    },
  ],
  findings: [
    {
      id: 'f-1',
      reportId: 'rep-1',
      reportTitle: '2026 年度体检',
      examDate: new Date('2026-05-01T00:00:00.000Z'),
      bodyPart: '甲状腺',
      title: '甲状腺右叶结节',
      detail: 'TI-RADS 3类，大小 4×3mm',
      severity: 'FOLLOW_UP',
      followUpMonths: 6,
      createdAt: new Date('2026-05-01T00:00:00.000Z'),
    },
  ],
  medications: [
    {
      id: 'med-1',
      personId: 'person-1',
      name: '氨氯地平',
      dosage: '5mg',
      frequency: '每日一次',
      purpose: '降压',
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: null,
      status: 'ACTIVE',
      note: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  vitalLogs: [
    {
      id: 'v-old',
      personId: 'person-1',
      type: 'BLOOD_PRESSURE',
      measuredAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      context: '晨起',
      valuePrimary: 146,
      valueSecondary: 92,
      heartRate: 78,
      unit: 'mmHg',
      note: null,
      createdAt: new Date(),
    },
    {
      id: 'v-recent',
      personId: 'person-1',
      type: 'BLOOD_PRESSURE',
      measuredAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      context: '晨起',
      valuePrimary: 130,
      valueSecondary: 82,
      heartRate: 72,
      unit: 'mmHg',
      note: null,
      createdAt: new Date(),
    },
  ],
  followUps: [
    {
      id: 'fu-1',
      personId: 'person-1',
      reportId: 'rep-1',
      findingId: 'f-1',
      title: '6个月后复查甲状腺超声',
      dueDate: new Date('2026-12-20T00:00:00.000Z'),
      status: 'PENDING',
      completedReportId: null,
      note: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
}

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))
vi.mock('~/components/layout/app-header-main', () => ({
  AppHeaderMain: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}))
vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))
vi.mock('./health-vital-trend-chart', () => ({
  default: () => <div data-testid='vital-trend-chart' />,
}))
vi.mock('../../shared/hooks/use-health-care', () => ({
  useHealthPersonProfileQuery: () => ({ data: sampleProfile, error: null, isLoading: false }),
  useCreateHealthVital: () => ({ mutateAsync: mocks.createVital, isPending: false }),
  useDeleteHealthVital: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateHealthMedication: () => ({ mutateAsync: mocks.createMed, isPending: false }),
  useUpdateHealthMedication: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteHealthMedication: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateHealthFollowUp: () => ({ mutateAsync: mocks.createFollowUp, isPending: false }),
  useUpdateHealthFollowUpStatus: () => ({ mutateAsync: mocks.updateFollowUpStatus, isPending: false }),
  useDeleteHealthFollowUp: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.createVital.mockResolvedValue({ id: 'v-new' })
})

describe('HealthPersonProfilePage', () => {
  it('displays profile BMI, findings, visit summary dialog, and records blood pressure vitals', async () => {
    const user = userEvent.setup()
    render(<HealthPersonProfilePage personId='person-1' />)

    expect(screen.getByText('父亲的健康主页')).toBeInTheDocument()
    expect(screen.getByText(/BMI 24\.2/)).toBeInTheDocument()
    expect(screen.getByText(/甲状腺右叶结节/)).toBeInTheDocument()
    expect(screen.getByText('6个月后复查甲状腺超声')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '就诊一页纸' }))
    expect(await screen.findByText('就诊健康摘要（一页纸）')).toBeVisible()
    expect(screen.getByText(/氨氯地平/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: '关闭' }))

    await user.click(screen.getByRole('tab', { name: '日常体征' }))
    expect(screen.getByText('2 次')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '导出体征 CSV' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: '7天' }))
    expect(screen.getByText('1 次')).toBeInTheDocument()
    expect(screen.getByText('100%')).toBeInTheDocument()

    await user.type(screen.getByLabelText('收缩压 (高压)'), '128')
    await user.type(screen.getByLabelText('舒张压 (低压)'), '82')
    await user.click(screen.getByRole('button', { name: '保存记录' }))

    await waitFor(() =>
      expect(mocks.createVital).toHaveBeenCalledWith(
        expect.objectContaining({
          personId: 'person-1',
          type: 'BLOOD_PRESSURE',
          valuePrimary: 128,
          valueSecondary: 82,
        })
      )
    )

    await user.click(screen.getByRole('tab', { name: '用药与复查' }))
    expect(screen.getByRole('button', { name: '导出日历 (.ics)' })).toBeEnabled()
  })
})
