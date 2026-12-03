import { Suspense, lazy, useState, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, ArrowLeft, GitCompareArrows, GitMerge, Loader2, TrendingUp } from 'lucide-react'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Skeleton } from '~/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import {
  useCompareHealthReportsQuery,
  useHealthMetricTrendQuery,
  useHealthReportsQuery,
} from '../../shared/hooks/use-health-reports'
import { HealthCatalogMergeDialog } from './health-catalog-merge-dialog'

const HealthMetricTrendChart = lazy(() => import('./health-metric-trend-chart'))

const ABNORMAL_SET = new Set(['LOW', 'HIGH', 'ABNORMAL'])

type ChangeSummaryFilter = 'ALL' | 'NEW_ABNORMAL' | 'PERSISTENT_ABNORMAL' | 'RESOLVED' | 'SIGNIFICANT'

export interface HealthReportComparisonPageProps {
  readonly initialPersonId?: string
  readonly initialLeftReportId?: string
  readonly initialRightReportId?: string
  readonly initialTab?: 'compare' | 'trend'
}

export function HealthReportComparisonPage({
  initialPersonId,
  initialLeftReportId,
  initialRightReportId,
  initialTab,
}: HealthReportComparisonPageProps = {}): ReactElement {
  const { data: persons = [] } = useHealthPersonsQuery()
  const [selectedPersonId, setSelectedPersonId] = useState(initialPersonId ?? '')
  const personId = selectedPersonId || persons[0]?.id || ''
  const [reportSelection, setReportSelection] = useState({
    personId: initialPersonId ?? '',
    leftReportId: initialLeftReportId ?? '',
    rightReportId: initialRightReportId ?? '',
  })
  const [onlyAbnormal, setOnlyAbnormal] = useState(false)
  const [changeFilter, setChangeFilter] = useState<ChangeSummaryFilter>('ALL')
  const [mergeOpen, setMergeOpen] = useState(false)
  const [trendMetricSelection, setTrendMetricSelection] = useState({
    personId: initialPersonId ?? '',
    metricCode: '',
  })

  const leftReportId = reportSelection.personId === personId ? reportSelection.leftReportId : ''
  const rightReportId = reportSelection.personId === personId ? reportSelection.rightReportId : ''
  const selectedTrendCode = trendMetricSelection.personId === personId ? trendMetricSelection.metricCode : ''

  const { data: reportsData, isLoading: reportsLoading } = useHealthReportsQuery({
    personId,
    pageSize: 50,
  })
  const reports = reportsData?.items ?? []
  const comparison = useCompareHealthReportsQuery(leftReportId, rightReportId)
  const trendQuery = useHealthMetricTrendQuery(personId, selectedTrendCode || undefined)

  function handlePersonChange(value: string): void {
    setSelectedPersonId(value)
    setReportSelection({ personId: value, leftReportId: '', rightReportId: '' })
    setTrendMetricSelection({ personId: value, metricCode: '' })
    setChangeFilter('ALL')
  }

  function toggleChangeFilter(next: Exclude<ChangeSummaryFilter, 'ALL'>): void {
    setChangeFilter((current) => (current === next ? 'ALL' : next))
  }

  const comparedMetrics = (comparison.data?.metrics ?? []).filter((metric) => {
    if (onlyAbnormal) {
      const leftAb = metric.left ? ABNORMAL_SET.has(metric.left.flag) : false
      const rightAb = metric.right ? ABNORMAL_SET.has(metric.right.flag) : false
      if (!leftAb && !rightAb) return false
    }
    if (changeFilter === 'NEW_ABNORMAL') return metric.changeStatus === 'NEW_ABNORMAL'
    if (changeFilter === 'PERSISTENT_ABNORMAL') return metric.changeStatus === 'PERSISTENT_ABNORMAL'
    if (changeFilter === 'RESOLVED') return metric.changeStatus === 'RESOLVED'
    if (changeFilter === 'SIGNIFICANT') {
      return metric.deltaPercent !== null && metric.deltaPercent !== undefined && Math.abs(metric.deltaPercent) >= 20
    }
    return true
  })

  const summary = comparison.data?.summary

  return (
    <AppHeaderMain fixed>
      <div className='mb-4 flex flex-wrap items-end justify-between gap-3'>
        <div>
          <Button asChild variant='ghost' size='sm' className='mb-2 -ml-2'>
            <Link to='/health/reports'>
              <ArrowLeft className='mr-2 h-4 w-4' />
              返回报告列表
            </Link>
          </Button>
          <h2 className='text-2xl font-bold tracking-tight'>跨期比较与趋势</h2>
          <p className='text-muted-foreground'>比较同一人员不同期次的指标变化并查看多期折线趋势</p>
        </div>
        <Button type='button' variant='outline' onClick={() => setMergeOpen(true)}>
          <GitMerge className='mr-2 h-4 w-4' />
          指标归并
        </Button>
      </div>

      <Tabs defaultValue={initialTab ?? 'compare'} className='space-y-4'>
        <TabsList>
          <TabsTrigger value='compare'>双报告对比</TabsTrigger>
          <TabsTrigger value='trend'>多期指标趋势</TabsTrigger>
        </TabsList>

        <TabsContent value='compare' className='space-y-4'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center text-base'>
                <GitCompareArrows className='mr-2 h-4 w-4' />
                选择报告
              </CardTitle>
            </CardHeader>
            <CardContent className='grid gap-4 sm:grid-cols-3'>
              <SelectField
                label='人员'
                value={personId}
                placeholder='选择人员'
                emptyLabel='选择人员'
                options={persons.map((person) => ({ value: person.id, label: person.name }))}
                onChange={handlePersonChange}
              />
              <SelectField
                label='较早报告'
                value={leftReportId}
                placeholder='选择报告'
                emptyLabel='选择报告'
                options={reports.map((report) => ({
                  value: report.id,
                  label: `${report.title} · ${formatDate(report.examDate)}`,
                }))}
                onChange={(value) => setReportSelection({ personId, leftReportId: value, rightReportId })}
              />
              <SelectField
                label='较晚报告'
                value={rightReportId}
                placeholder='选择报告'
                emptyLabel='选择报告'
                options={reports.map((report) => ({
                  value: report.id,
                  label: `${report.title} · ${formatDate(report.examDate)}`,
                }))}
                onChange={(value) => setReportSelection({ personId, leftReportId, rightReportId: value })}
              />
              {reportsLoading && <Loader2 className='h-4 w-4 animate-spin text-muted-foreground' />}
            </CardContent>
          </Card>

          {comparison.error && (
            <Alert variant='destructive'>
              <AlertCircle />
              <AlertTitle>比较失败</AlertTitle>
              <AlertDescription>{comparison.error.message}</AlertDescription>
            </Alert>
          )}

          {summary && (
            <div className='grid gap-3 sm:grid-cols-4'>
              <SummaryFilterCard
                label='新增异常'
                value={summary.newAbnormal}
                active={changeFilter === 'NEW_ABNORMAL'}
                tone='destructive'
                onClick={() => toggleChangeFilter('NEW_ABNORMAL')}
              />
              <SummaryFilterCard
                label='持续异常'
                value={summary.persistentAbnormal}
                active={changeFilter === 'PERSISTENT_ABNORMAL'}
                tone='amber'
                onClick={() => toggleChangeFilter('PERSISTENT_ABNORMAL')}
              />
              <SummaryFilterCard
                label='已恢复正常'
                value={summary.resolved}
                active={changeFilter === 'RESOLVED'}
                tone='emerald'
                onClick={() => toggleChangeFilter('RESOLVED')}
              />
              <SummaryFilterCard
                label='波动 ≥20%'
                value={summary.significantChange}
                active={changeFilter === 'SIGNIFICANT'}
                tone='default'
                onClick={() => toggleChangeFilter('SIGNIFICANT')}
              />
            </div>
          )}

          {comparison.data && (
            <Card>
              <CardHeader className='flex flex-row items-center justify-between gap-3'>
                <CardTitle className='text-base'>
                  {comparison.data.person?.name ?? '未分配人员'}：{comparison.data.leftReport.title} 对比{' '}
                  {comparison.data.rightReport.title}
                </CardTitle>
                <div className='flex items-center gap-3'>
                  {changeFilter !== 'ALL' && (
                    <Button type='button' variant='ghost' size='sm' onClick={() => setChangeFilter('ALL')}>
                      清除摘要筛选
                    </Button>
                  )}
                  <label className='flex items-center gap-2 text-sm'>
                    <input
                      type='checkbox'
                      checked={onlyAbnormal}
                      onChange={(event) => setOnlyAbnormal(event.target.checked)}
                    />
                    仅看异常项
                  </label>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>指标</TableHead>
                      <TableHead>单位</TableHead>
                      <TableHead>{comparison.data.leftReport.title}</TableHead>
                      <TableHead>{comparison.data.rightReport.title}</TableHead>
                      <TableHead>变化</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {comparedMetrics.map((metric) => (
                      <TableRow key={metric.code}>
                        <TableCell className='font-medium'>
                          <div className='flex flex-wrap items-center gap-2'>
                            <span>{metric.name}</span>
                            {metric.category && (
                              <Badge variant='secondary' className='text-xs font-normal'>
                                {metric.category}
                              </Badge>
                            )}
                            {metric.unitConverted && metric.comparisonUnit && (
                              <Badge variant='outline' className='text-xs font-normal'>
                                已按 {metric.comparisonUnit} 换算
                              </Badge>
                            )}
                            {!metric.comparable && (
                              <span className='text-xs text-amber-600 dark:text-amber-400'>
                                单位不一致，不可直接比较
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{formatUnits(metric.left?.unit ?? null, metric.right?.unit ?? null)}</TableCell>
                        <MetricCell metric={metric.left} />
                        <MetricCell metric={metric.right} />
                        <TableCell className='font-mono text-xs'>
                          {formatDelta(metric.delta, metric.deltaPercent)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {comparedMetrics.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className='h-20 text-center text-muted-foreground'>
                          当前筛选条件下暂无指标
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value='trend' className='space-y-4'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center text-base'>
                <TrendingUp className='mr-2 h-4 w-4' />
                选择人员与指标
              </CardTitle>
            </CardHeader>
            <CardContent className='grid gap-4 sm:grid-cols-2'>
              <SelectField
                label='趋势人员'
                value={personId}
                placeholder='选择人员'
                emptyLabel='选择人员'
                options={persons.map((person) => ({ value: person.id, label: person.name }))}
                onChange={handlePersonChange}
              />

              <SelectField
                label='目标指标'
                value={trendQuery.data?.selectedMetricCode ?? selectedTrendCode}
                placeholder='自动选择指标'
                emptyLabel='自动选择指标'
                options={(trendQuery.data?.metrics ?? []).map((item) => ({
                  value: item.code,
                  label: `${item.category ? `[${item.category}] ` : ''}${item.name}${item.unit ? ` (${item.unit})` : ''} · ${item.pointCount} 期`,
                }))}
                onChange={(value) => setTrendMetricSelection({ personId, metricCode: value })}
              />
            </CardContent>
          </Card>

          {trendQuery.error && (
            <Alert variant='destructive'>
              <AlertCircle />
              <AlertTitle>趋势加载失败</AlertTitle>
              <AlertDescription>{trendQuery.error.message}</AlertDescription>
            </Alert>
          )}

          {trendQuery.data && (
            <Card>
              <CardHeader>
                <CardTitle className='text-base'>
                  {trendQuery.data.person.name} ·{' '}
                  {trendQuery.data.metrics.find((m) => m.code === trendQuery.data?.selectedMetricCode)?.name ??
                    '指标趋势'}
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                <Suspense fallback={<Skeleton className='h-[280px] w-full rounded-lg' />}>
                  <HealthMetricTrendChart
                    points={trendQuery.data.points}
                    referenceBand={trendQuery.data.referenceBand}
                    targetUnit={trendQuery.data.targetUnit}
                    medicationEvents={trendQuery.data.medicationEvents}
                  />
                </Suspense>

                {trendQuery.data.points.length > 0 && (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>日期</TableHead>
                        <TableHead>报告</TableHead>
                        <TableHead>结果</TableHead>
                        <TableHead>参考范围</TableHead>
                        <TableHead>状态</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {trendQuery.data.points.map((point) => (
                        <TableRow key={point.reportId}>
                          <TableCell>{point.dateLabel}</TableCell>
                          <TableCell>
                            <Link
                              to='/health/reports/$reportId'
                              params={{ reportId: point.reportId }}
                              className='hover:underline'
                            >
                              {point.reportTitle}
                            </Link>
                          </TableCell>
                          <TableCell>
                            {point.valueText} {point.unit ?? ''}
                            {point.unitConverted && point.normalizedValue !== null && trendQuery.data?.targetUnit && (
                              <span className='ml-2 text-xs text-muted-foreground'>
                                (折合 {point.normalizedValue} {trendQuery.data.targetUnit})
                              </span>
                            )}
                          </TableCell>
                          <TableCell>{point.referenceRange ?? '-'}</TableCell>
                          <TableCell>
                            <Badge variant={point.flag === 'NORMAL' ? 'outline' : 'destructive'}>
                              {formatFlag(point.flag)}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {mergeOpen && <HealthCatalogMergeDialog open={mergeOpen} onOpenChange={setMergeOpen} />}
    </AppHeaderMain>
  )
}

function SummaryFilterCard({
  label,
  value,
  active,
  tone,
  onClick,
}: {
  label: string
  value: number
  active: boolean
  tone: 'destructive' | 'amber' | 'emerald' | 'default'
  onClick: () => void
}): ReactElement {
  const valueClass =
    tone === 'destructive'
      ? 'text-destructive'
      : tone === 'amber'
        ? 'text-amber-600 dark:text-amber-400'
        : tone === 'emerald'
          ? 'text-emerald-600 dark:text-emerald-400'
          : ''

  return (
    <button
      type='button'
      onClick={onClick}
      className={`rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent/50 ${
        active ? 'ring-2 ring-primary' : ''
      }`}
    >
      <div className='text-xs text-muted-foreground'>{label}</div>
      <div className={`mt-1 text-2xl font-bold ${valueClass}`}>{value}</div>
    </button>
  )
}

function SelectField({
  label,
  value,
  placeholder,
  emptyLabel,
  options,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  emptyLabel: string
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>
  onChange: (value: string) => void
}): ReactElement {
  return (
    <div className='space-y-2'>
      <Label>{label}</Label>
      <Select value={value || '__EMPTY__'} onValueChange={(next) => onChange(next === '__EMPTY__' ? '' : next)}>
        <SelectTrigger aria-label={label} className='w-full'>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position='popper'>
          <SelectItem value='__EMPTY__'>{emptyLabel}</SelectItem>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function MetricCell({ metric }: { metric: { valueText: string; unit: string | null; flag: string } | null }) {
  if (!metric) return <TableCell className='text-muted-foreground'>本期缺项</TableCell>
  return (
    <TableCell>
      <span className='mr-2'>{metric.valueText}</span>
      {metric.unit && <span className='mr-2 text-xs text-muted-foreground'>{metric.unit}</span>}
      <Badge variant={metric.flag === 'NORMAL' ? 'outline' : 'destructive'}>{formatFlag(metric.flag)}</Badge>
    </TableCell>
  )
}

function formatDelta(delta: number | null | undefined, deltaPercent: number | null | undefined): string {
  if (delta === null || delta === undefined) return '-'
  const sign = delta > 0 ? '+' : ''
  const pct = deltaPercent !== null && deltaPercent !== undefined ? ` (${sign}${deltaPercent}%)` : ''
  return `${sign}${delta}${pct}`
}

function formatDate(value: Date | string | null): string {
  return value ? new Date(value).toLocaleDateString('zh-CN') : '未填写日期'
}

function formatUnits(left: string | null, right: string | null): string {
  if (left && right) return left === right ? left : `${left} / ${right}`
  return left ?? right ?? '-'
}

function formatFlag(flag: string): string {
  const labels: Record<string, string> = {
    LOW: '偏低',
    NORMAL: '正常',
    HIGH: '偏高',
    ABNORMAL: '异常',
    UNKNOWN: '未识别',
  }
  return labels[flag] ?? flag
}
