import type { ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HealthReportFilters } from '../../shared/hooks/use-health-reports'
import { HealthReportComparisonPage } from './health-report-comparison-page'

const mocks = vi.hoisted(() => ({
  persons: [] as { id: string; name: string }[],
  reportsQuery: vi.fn(),
  comparisonQuery: vi.fn(),
  comparisonData: undefined as
    | {
        person: { id: string; name: string } | null
        leftReport: { id: string; title: string; examDate: Date | null }
        rightReport: { id: string; title: string; examDate: Date | null }
        summary: {
          total: number
          newAbnormal: number
          persistentAbnormal: number
          resolved: number
          significantChange: number
        }
        metrics: Array<{
          code: string
          name: string
          category: string | null
          unit: string | null
          comparable: boolean
          unitConverted: boolean
          comparisonUnit: string | null
          changeStatus: string
          delta: number | null
          deltaPercent: number | null
          left: { valueText: string; unit: string | null; flag: string } | null
          right: { valueText: string; unit: string | null; flag: string } | null
        }>
      }
    | undefined,
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))
vi.mock('~/components/layout/app-header-main', () => ({
  AppHeaderMain: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}))
vi.mock('../../shared/hooks/use-health-persons', () => ({
  useHealthPersonsQuery: () => ({ data: mocks.persons }),
}))
vi.mock('../../shared/hooks/use-health-reports', () => ({
  useHealthReportsQuery: (filters: HealthReportFilters) => {
    mocks.reportsQuery(filters)
    return {
      data: {
        items: ['earlier', 'later'].map((period) => ({
          id: `${filters.personId}-${period}`,
          title: period,
          examDate: null,
        })),
      },
      isLoading: false,
    }
  },
  useCompareHealthReportsQuery: (leftReportId: string, rightReportId: string) => {
    mocks.comparisonQuery(leftReportId, rightReportId)
    return { data: mocks.comparisonData }
  },
  useHealthMetricTrendQuery: () => ({ data: undefined, error: null, isLoading: false }),
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.persons = []
  mocks.comparisonData = undefined
})

async function selectRadixOption(
  user: ReturnType<typeof userEvent.setup>,
  trigger: HTMLElement,
  optionLabel: string
) {
  await user.click(trigger)
  await user.click(await screen.findByRole('option', { name: optionLabel }))
}

describe('health report comparison selection', () => {
  it('selects the first person when the persons query finishes loading', () => {
    const { rerender } = render(<HealthReportComparisonPage />)
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('选择人员')

    mocks.persons = [
      { id: 'person-1', name: 'First person' },
      { id: 'person-2', name: 'Second person' },
    ]
    rerender(<HealthReportComparisonPage />)

    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('First person')
    expect(mocks.reportsQuery).toHaveBeenLastCalledWith({ personId: 'person-1', pageSize: 50 })
    expect(mocks.comparisonQuery).toHaveBeenLastCalledWith('', '')
  })

  it('clears both report selections before comparing reports for a different person', async () => {
    mocks.persons = [
      { id: 'person-1', name: 'First person' },
      { id: 'person-2', name: 'Second person' },
    ]
    const user = userEvent.setup()
    render(<HealthReportComparisonPage />)
    const [personSelect, leftSelect, rightSelect] = screen.getAllByRole('combobox')
    await selectRadixOption(user, leftSelect, 'earlier · 未填写日期')
    await selectRadixOption(user, rightSelect, 'later · 未填写日期')
    expect(mocks.comparisonQuery).toHaveBeenLastCalledWith('person-1-earlier', 'person-1-later')

    mocks.comparisonQuery.mockClear()
    await selectRadixOption(user, personSelect, 'Second person')

    expect(personSelect).toHaveTextContent('Second person')
    expect(leftSelect).toHaveTextContent('选择报告')
    expect(rightSelect).toHaveTextContent('选择报告')
    expect(mocks.reportsQuery).toHaveBeenLastCalledWith({ personId: 'person-2', pageSize: 50 })
    expect(mocks.comparisonQuery.mock.calls.every(([left, right]) => left === '' && right === '')).toBe(true)

    await selectRadixOption(user, leftSelect, 'earlier · 未填写日期')
    await selectRadixOption(user, rightSelect, 'later · 未填写日期')
    expect(mocks.comparisonQuery).toHaveBeenLastCalledWith('person-2-earlier', 'person-2-later')
  })

  it('does not compare the previous reports when a query refresh changes the default person', async () => {
    mocks.persons = [{ id: 'person-1', name: 'First person' }]
    const user = userEvent.setup()
    const { rerender } = render(<HealthReportComparisonPage />)
    const [personSelect, leftSelect, rightSelect] = screen.getAllByRole('combobox')
    await selectRadixOption(user, leftSelect, 'earlier · 未填写日期')
    await selectRadixOption(user, rightSelect, 'later · 未填写日期')

    mocks.persons = [{ id: 'person-2', name: 'Second person' }]
    rerender(<HealthReportComparisonPage />)

    expect(personSelect).toHaveTextContent('Second person')
    expect(leftSelect).toHaveTextContent('选择报告')
    expect(rightSelect).toHaveTextContent('选择报告')
    expect(mocks.comparisonQuery).toHaveBeenLastCalledWith('', '')
  })

  it('preselects initial reports, filters via summary cards, and renders unit conversion badge', async () => {
    mocks.persons = [{ id: 'person-1', name: '本人' }]
    mocks.comparisonData = {
      person: { id: 'person-1', name: '本人' },
      leftReport: { id: 'person-1-earlier', title: '2025 体检', examDate: null },
      rightReport: { id: 'person-1-later', title: '2026 体检', examDate: null },
      summary: {
        total: 2,
        newAbnormal: 1,
        persistentAbnormal: 0,
        resolved: 1,
        significantChange: 1,
      },
      metrics: [
        {
          code: 'fpg',
          name: '空腹血糖',
          category: '血糖代谢',
          unit: 'mmol/L',
          comparable: true,
          unitConverted: true,
          comparisonUnit: 'mmol/L',
          changeStatus: 'NEW_ABNORMAL',
          delta: 1,
          deltaPercent: 20,
          left: { valueText: '5.0', unit: 'mmol/L', flag: 'NORMAL' },
          right: { valueText: '108.1092', unit: 'mg/dL', flag: 'HIGH' },
        },
        {
          code: 'hgb',
          name: '血红蛋白',
          category: '血常规',
          unit: 'g/L',
          comparable: true,
          unitConverted: false,
          comparisonUnit: 'g/L',
          changeStatus: 'RESOLVED',
          delta: 15,
          deltaPercent: 12.5,
          left: { valueText: '120', unit: 'g/L', flag: 'LOW' },
          right: { valueText: '135', unit: 'g/L', flag: 'NORMAL' },
        },
      ],
    }

    const user = userEvent.setup()
    render(
      <HealthReportComparisonPage
        initialPersonId='person-1'
        initialLeftReportId='person-1-earlier'
        initialRightReportId='person-1-later'
      />
    )

    expect(mocks.comparisonQuery).toHaveBeenLastCalledWith('person-1-earlier', 'person-1-later')
    expect(screen.getByText('已按 mmol/L 换算')).toBeInTheDocument()
    expect(screen.getByText('血红蛋白')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /新增异常/ }))
    expect(screen.getByText('空腹血糖')).toBeInTheDocument()
    expect(screen.queryByText('血红蛋白')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /已恢复正常/ }))
    expect(screen.getByText('血红蛋白')).toBeInTheDocument()
    expect(screen.queryByText('空腹血糖')).not.toBeInTheDocument()
  })
})
