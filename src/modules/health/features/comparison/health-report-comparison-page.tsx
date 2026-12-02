import { Suspense, lazy, useState, type ReactElement, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, ArrowLeft, GitCompareArrows, Loader2, TrendingUp } from 'lucide-react'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Label } from '~/components/ui/label'
import { Skeleton } from '~/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import {
  useCompareHealthReportsQuery,
  useHealthMetricTrendQuery,
  useHealthReportsQuery,
} from '../../shared/hooks/use-health-reports'

const HealthMetricTrendChart = lazy(() => import('./health-metric-trend-chart'))

const ABNORMAL_SET = new Set(['LOW', 'HIGH', 'ABNORMAL'])

export function HealthReportComparisonPage(): ReactElement {
  const { data: persons = [] } = useHealthPersonsQuery()
  const [selectedPersonId, setSelectedPersonId] = useState('')
  const personId = selectedPersonId || persons[0]?.id || ''
  const [reportSelection, setReportSelection] = useState({
    personId: '',
    leftReportId: '',
    rightReportId: '',
  })
  const [onlyAbnormal, setOnlyAbnormal] = useState(false)
  const [trendMetricSelection, setTrendMetricSelection] = useState({
    personId: '',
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
  }

  const comparedMetrics = (comparison.data?.metrics ?? []).filter((metric) => {
    if (!onlyAbnormal) return true
    const leftAb = metric.left ? ABNORMAL_SET.has(metric.left.flag) : false
    const rightAb = metric.right ? ABNORMAL_SET.has(metric.right.flag) : false
    return leftAb || rightAb
  })

  return (
    <AppHeaderMain fixed>
      <div className='mb-4'>
        <Button asChild variant='ghost' size='sm' className='mb-2 -ml-2'>
          <Link to='/health/reports'>
            <ArrowLeft className='mr-2 h-4 w-4' />
            返回报告列表
          </Link>
        </Button>
        <h2 className='text-2xl font-bold tracking-tight'>跨期比较与趋势</h2>
        <p className='text-muted-foreground'>比较同一人员不同期次的指标变化并查看多期折线趋势</p>
      </div>

      <Tabs defaultValue='compare' className='space-y-4'>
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
              <SelectField label='人员' value={personId} onChange={handlePersonChange}>
                <option value=''>选择人员</option>
                {persons.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label='较早报告'
                value={leftReportId}
                onChange={(value) => setReportSelection({ personId, leftReportId: value, rightReportId })}
              >
                <option value=''>选择报告</option>
                {reports.map((report) => (
                  <option key={report.id} value={report.id}>
                    {report.title} · {formatDate(report.examDate)}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label='较晚报告'
                value={rightReportId}
                onChange={(value) => setReportSelection({ personId, leftReportId, rightReportId: value })}
              >
                <option value=''>选择报告</option>
                {reports.map((report) => (
                  <option key={report.id} value={report.id}>
                    {report.title} · {formatDate(report.examDate)}
                  </option>
                ))}
              </SelectField>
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

          {comparison.data && (
            <Card>
              <CardHeader className='flex flex-row items-center justify-between gap-3'>
                <CardTitle className='text-base'>
                  {comparison.data.person?.name ?? '未分配人员'}：{comparison.data.leftReport.title} 对比{' '}
                  {comparison.data.rightReport.title}
                </CardTitle>
                <label className='flex items-center gap-2 text-sm'>
                  <input
                    type='checkbox'
                    checked={onlyAbnormal}
                    onChange={(event) => setOnlyAbnormal(event.target.checked)}
                  />
                  仅看异常项
                </label>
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
                          <span>{metric.name}</span>
                          {!metric.comparable && (
                            <span className='ml-2 text-xs text-amber-600 dark:text-amber-400'>
                              单位不一致，不可直接比较
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{formatUnits(metric.left?.unit ?? null, metric.right?.unit ?? null)}</TableCell>
                        <MetricCell metric={metric.left} />
                        <MetricCell metric={metric.right} />
                        <TableCell className='font-mono text-xs'>
                          {formatDelta(metric.delta, metric.deltaPercent)}
                        </TableCell>
                      </TableRow>
                    ))}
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
              <SelectField label='趋势人员' value={personId} onChange={handlePersonChange}>
                <option value=''>选择人员</option>
                {persons.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </SelectField>

              <SelectField
                label='目标指标'
                value={trendQuery.data?.selectedMetricCode ?? selectedTrendCode}
                onChange={(value) => setTrendMetricSelection({ personId, metricCode: value })}
              >
                <option value=''>自动选择指标</option>
                {(trendQuery.data?.metrics ?? []).map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                    {item.unit ? ` (${item.unit})` : ''} · {item.pointCount} 期
                  </option>
                ))}
              </SelectField>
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
                  <HealthMetricTrendChart points={trendQuery.data.points} />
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
    </AppHeaderMain>
  )
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}): ReactElement {
  return (
    <div className='space-y-2'>
      <Label>{label}</Label>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className='h-9 w-full rounded-md border border-input bg-background px-3 text-sm'
      >
        {children}
      </select>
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
