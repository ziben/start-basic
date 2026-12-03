import type { ReactNode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HealthReportDetailPage } from './health-report-detail-page'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  addMetric: vi.fn(),
  deleteMetric: vi.fn(),
  updateMetric: vi.fn(),
  updateReport: vi.fn(),
  deleteReport: vi.fn(),
  addFinding: vi.fn(),
  deleteFinding: vi.fn(),
  createFollowUp: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

const sampleReport = {
  id: 'rep-2',
  title: '2026 年度体检',
  personId: 'person-1',
  person: { id: 'person-1', name: '本人' },
  examDate: new Date('2026-05-01T00:00:00.000Z'),
  institution: '协和医院',
  reportType: 'ANNUAL_EXAM',
  summaryText: '建议6个月复查甲状腺超声',
  sourceFileName: '2026.csv',
  ocrText: '空腹血糖 6.5 mmol/L 3.9-6.1 偏高\n谷丙转氨酶 32 U/L 0-40 正常',
  previousReport: {
    id: 'rep-1',
    title: '2025 年度体检',
    examDate: new Date('2025-05-01T00:00:00.000Z'),
  },
  findings: [
    {
      id: 'find-1',
      bodyPart: '甲状腺',
      title: '甲状腺结节',
      detail: 'TI-RADS 3类',
      severity: 'FOLLOW_UP',
      followUpMonths: 6,
    },
  ],
  metrics: [
    {
      id: 'm-1',
      rawName: '空腹血糖',
      valueText: '6.5',
      unit: 'mmol/L',
      referenceRange: '3.9-6.1',
      flag: 'HIGH',
      metric: { category: '血糖代谢' },
    },
    {
      id: 'm-2',
      rawName: '谷丙转氨酶',
      valueText: '32',
      unit: 'U/L',
      referenceRange: '0-40',
      flag: 'NORMAL',
      metric: { category: '肝功能' },
    },
  ],
}

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
  }: {
    children: ReactNode
    to: string
    search?: Record<string, unknown>
  }) => (
    <a href={to} data-search={search ? JSON.stringify(search) : undefined}>
      {children}
    </a>
  ),
  useNavigate: () => mocks.navigate,
}))
vi.mock('~/components/layout/app-header-main', () => ({
  AppHeaderMain: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}))
vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))
vi.mock('../../shared/hooks/use-health-persons', () => ({
  useHealthPersonsQuery: () => ({ data: [{ id: 'person-1', name: '本人' }] }),
}))
vi.mock('../../shared/hooks/use-health-care', () => ({
  useAddHealthFinding: () => ({ mutateAsync: mocks.addFinding, isPending: false }),
  useDeleteHealthFinding: () => ({ mutateAsync: mocks.deleteFinding, isPending: false }),
  useCreateHealthFollowUp: () => ({ mutateAsync: mocks.createFollowUp, isPending: false }),
}))
vi.mock('../../shared/hooks/use-health-reports', () => ({
  useHealthReportQuery: () => ({ data: sampleReport, error: null, isLoading: false }),
  useUpdateHealthReport: () => ({ mutateAsync: mocks.updateReport, isPending: false }),
  useDeleteHealthReport: () => ({ mutateAsync: mocks.deleteReport, isPending: false }),
  useAddHealthMetric: () => ({ mutateAsync: mocks.addMetric, isPending: false }),
  useUpdateHealthMetric: () => ({ mutateAsync: mocks.updateMetric, isPending: false }),
  useDeleteHealthMetric: () => ({ mutateAsync: mocks.deleteMetric, isPending: false }),
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.addMetric.mockResolvedValue({ id: 'm-3' })
  mocks.deleteMetric.mockResolvedValue({ deleted: true, id: 'm-1' })
  mocks.addFinding.mockResolvedValue({ id: 'find-2' })
  mocks.createFollowUp.mockResolvedValue({ id: 'fu-1' })
})

describe('HealthReportDetailPage M1-M4 interactions', () => {
  it('renders previous report link, filters by category, and opens OCR source dialog', async () => {
    const user = userEvent.setup()
    render(<HealthReportDetailPage reportId='rep-2' />)

    const compareLink = screen.getByRole('link', { name: '对比上一期' })
    expect(compareLink).toHaveAttribute('href', '/health/compare')
    expect(compareLink.getAttribute('data-search')).toContain('"leftReportId":"rep-1"')
    expect(compareLink.getAttribute('data-search')).toContain('"rightReportId":"rep-2"')

    await user.click(screen.getByRole('combobox', { name: '分类' }))
    await user.click(await screen.findByRole('option', { name: '肝功能' }))
    expect(screen.getByText('谷丙转氨酶')).toBeInTheDocument()
    expect(screen.queryByText('空腹血糖')).not.toBeInTheDocument()

    await user.click(screen.getByRole('combobox', { name: '分类' }))
    await user.click(await screen.findByRole('option', { name: '全部分类' }))
    expect(screen.getByText('空腹血糖')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '查看原文' }))
    expect(await screen.findByText('原始 OCR 文本')).toBeVisible()
    expect(screen.getByText(/来源文件：2026\.csv/)).toBeVisible()
  })

  it('adds a new metric, confirms deleting an existing metric, and creates finding/follow-up', async () => {
    const user = userEvent.setup()
    render(<HealthReportDetailPage reportId='rep-2' />)

    await user.click(screen.getByRole('button', { name: '新增指标' }))
    await user.type(screen.getByLabelText('指标名称'), '糖化血红蛋白')
    await user.type(screen.getByLabelText('结果值'), '6.5')
    await user.type(screen.getByLabelText('单位'), '%')
    await user.type(screen.getByLabelText('参考范围'), '4.0-6.0')
    await user.click(screen.getByRole('button', { name: '确认新增' }))

    await waitFor(() =>
      expect(mocks.addMetric).toHaveBeenCalledWith({
        reportId: 'rep-2',
        rawName: '糖化血红蛋白',
        valueText: '6.5',
        unit: '%',
        referenceRange: '4.0-6.0',
        flag: 'UNKNOWN',
      })
    )

    await user.click(screen.getByRole('button', { name: '删除指标 空腹血糖' }))
    expect(await screen.findByText('删除体检指标')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '确认删除' }))

    await waitFor(() =>
      expect(mocks.deleteMetric).toHaveBeenCalledWith({
        reportId: 'rep-2',
        metricId: 'm-1',
      })
    )

    await user.click(screen.getByRole('button', { name: '一键复查' }))
    await waitFor(() =>
      expect(mocks.createFollowUp).toHaveBeenCalledWith(
        expect.objectContaining({
          personId: 'person-1',
          reportId: 'rep-2',
          findingId: 'find-1',
          title: '复查：甲状腺 - 甲状腺结节',
        })
      )
    )
  })
})
