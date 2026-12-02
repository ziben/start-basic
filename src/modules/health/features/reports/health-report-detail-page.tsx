import { useState, type FormEvent, type ReactElement } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Activity, AlertCircle, ArrowLeft, Download, Loader2, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '~/components/confirm-dialog'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import {
  useDeleteHealthReport,
  useHealthReportQuery,
  useUpdateHealthMetric,
  useUpdateHealthReport,
} from '../../shared/hooks/use-health-reports'
import type { ParsedHealthMetricFlag } from '../../shared/ocr/parse-health-report-text'

interface HealthReportDetailPageProps {
  readonly reportId: string
}

interface ReportEditDraft {
  readonly title: string
  readonly personId: string
  readonly examDate: string
}

interface MetricEditDraft {
  readonly id: string
  readonly rawName: string
  readonly valueText: string
  readonly unit: string
  readonly referenceRange: string
  readonly flag: ParsedHealthMetricFlag
}

const ABNORMAL_SET = new Set(['LOW', 'HIGH', 'ABNORMAL'])

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

function downloadReportCsv(
  title: string,
  metrics: ReadonlyArray<{
    rawName: string
    valueText: string
    unit: string | null
    referenceRange: string | null
    flag: string
  }>
): void {
  const header = ['指标名称', '结果', '单位', '参考范围', '状态标记'].map(escapeCsvCell).join(',')
  const rows = metrics.map((metric) =>
    [
      metric.rawName,
      metric.valueText,
      metric.unit ?? '',
      metric.referenceRange ?? '',
      formatFlag(metric.flag),
    ]
      .map(escapeCsvCell)
      .join(',')
  )
  const csv = `\uFEFF${[header, ...rows].join('\r\n')}`
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${title.replace(/[\\/:*?"<>|]/g, '_') || 'health-report'}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function HealthReportDetailPage({ reportId }: HealthReportDetailPageProps): ReactElement {
  const navigate = useNavigate()
  const { data: report, error, isLoading } = useHealthReportQuery(reportId)
  const { data: persons = [] } = useHealthPersonsQuery()
  const updateReport = useUpdateHealthReport()
  const deleteReport = useDeleteHealthReport()
  const updateMetric = useUpdateHealthMetric()

  const [onlyAbnormal, setOnlyAbnormal] = useState(false)
  const [editingReport, setEditingReport] = useState<ReportEditDraft | null>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [editingMetric, setEditingMetric] = useState<MetricEditDraft | null>(null)

  const metrics = report?.metrics ?? []
  const totalCount = metrics.length
  const normalCount = metrics.filter((m) => m.flag === 'NORMAL').length
  const highCount = metrics.filter((m) => m.flag === 'HIGH').length
  const lowCount = metrics.filter((m) => m.flag === 'LOW').length
  const otherAbnormalCount = metrics.filter((m) => m.flag === 'ABNORMAL').length
  const abnormalCount = highCount + lowCount + otherAbnormalCount
  const visibleMetrics = onlyAbnormal ? metrics.filter((m) => ABNORMAL_SET.has(m.flag)) : metrics

  async function handleSaveReport(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!editingReport) return
    try {
      await updateReport.mutateAsync({
        reportId,
        title: editingReport.title,
        personId: editingReport.personId || null,
        examDate: editingReport.examDate || null,
      })
      setEditingReport(null)
      toast.success('报告信息已更新')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '更新报告失败')
    }
  }

  async function handleDeleteReport(): Promise<void> {
    try {
      await deleteReport.mutateAsync(reportId)
      setConfirmDeleteOpen(false)
      toast.success('体检报告已删除')
      await navigate({ to: '/health/reports' })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除报告失败')
    }
  }

  async function handleSaveMetric(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!editingMetric) return
    try {
      await updateMetric.mutateAsync({
        reportId,
        metricId: editingMetric.id,
        valueText: editingMetric.valueText,
        unit: editingMetric.unit || null,
        referenceRange: editingMetric.referenceRange || null,
        flag: editingMetric.flag,
      })
      setEditingMetric(null)
      toast.success('指标已修正')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '修正指标失败')
    }
  }

  return (
    <AppHeaderMain fixed>
      <div className='mb-4 flex flex-wrap items-start justify-between gap-3'>
        <div>
          <Button asChild variant='ghost' size='sm' className='mb-2 -ml-2'>
            <Link to='/health/reports'>
              <ArrowLeft className='mr-2 h-4 w-4' />
              返回报告列表
            </Link>
          </Button>
          <h2 className='text-2xl font-bold tracking-tight'>{report?.title ?? '体检报告详情'}</h2>
          <p className='text-muted-foreground'>
            {report?.person?.name ?? '未分配人员'} · {formatDate(report?.examDate ?? null)}
          </p>
        </div>

        {report && (
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => downloadReportCsv(report.title, report.metrics)}
            >
              <Download className='mr-2 h-4 w-4' />
              导出 CSV
            </Button>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() =>
                setEditingReport({
                  title: report.title,
                  personId: report.personId ?? '',
                  examDate: report.examDate ? new Date(report.examDate).toISOString().slice(0, 10) : '',
                })
              }
            >
              <Pencil className='mr-2 h-4 w-4' />
              编辑报告
            </Button>
            <Button
              type='button'
              variant='destructive'
              size='sm'
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className='mr-2 h-4 w-4' />
              删除报告
            </Button>
          </div>
        )}
      </div>

      {error && (
        <Alert variant='destructive' className='mb-4'>
          <AlertCircle />
          <AlertTitle>报告详情加载失败</AlertTitle>
          <AlertDescription>{error instanceof Error ? error.message : '请稍后重试'}</AlertDescription>
        </Alert>
      )}

      {report && (
        <div className='mb-4 grid gap-3 sm:grid-cols-4'>
          <Card>
            <CardContent className='pt-4'>
              <div className='text-xs text-muted-foreground'>总指标数</div>
              <div className='mt-1 text-2xl font-bold'>{totalCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className='pt-4'>
              <div className='text-xs text-muted-foreground'>正常指标</div>
              <div className='mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400'>{normalCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className='pt-4'>
              <div className='text-xs text-muted-foreground'>异常汇总</div>
              <div className='mt-1 text-2xl font-bold text-destructive'>{abnormalCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className='pt-4'>
              <div className='text-xs text-muted-foreground'>异常构成</div>
              <div className='mt-1 text-sm font-medium'>
                偏高 {highCount} · 偏低 {lowCount} · 其他 {otherAbnormalCount}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className='flex flex-row items-center justify-between gap-3'>
          <CardTitle className='flex items-center text-base'>
            <Activity className='mr-2 h-4 w-4' />
            指标明细
          </CardTitle>
          <label className='flex items-center gap-2 text-sm'>
            <input
              type='checkbox'
              checked={onlyAbnormal}
              onChange={(event) => setOnlyAbnormal(event.target.checked)}
            />
            仅看异常指标
          </label>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>指标</TableHead>
                <TableHead>结果</TableHead>
                <TableHead>单位</TableHead>
                <TableHead>参考范围</TableHead>
                <TableHead>标记</TableHead>
                <TableHead className='text-right'>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={6} className='h-28 text-center text-muted-foreground'>
                    正在加载指标明细...
                  </TableCell>
                </TableRow>
              )}
              {visibleMetrics.map((metric) => (
                <TableRow key={metric.id}>
                  <TableCell className='font-medium'>{metric.rawName}</TableCell>
                  <TableCell>{metric.valueText}</TableCell>
                  <TableCell>{metric.unit ?? '-'}</TableCell>
                  <TableCell>{metric.referenceRange ?? '-'}</TableCell>
                  <TableCell>
                    <Badge variant={getFlagBadgeVariant(metric.flag)}>{formatFlag(metric.flag)}</Badge>
                  </TableCell>
                  <TableCell className='text-right'>
                    <Button
                      type='button'
                      variant='ghost'
                      size='sm'
                      onClick={() =>
                        setEditingMetric({
                          id: metric.id,
                          rawName: metric.rawName,
                          valueText: metric.valueText,
                          unit: metric.unit ?? '',
                          referenceRange: metric.referenceRange ?? '',
                          flag: metric.flag as ParsedHealthMetricFlag,
                        })
                      }
                    >
                      修正
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && report && visibleMetrics.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className='h-24 text-center text-muted-foreground'>
                    {onlyAbnormal ? '当前报告无异常指标' : '暂无指标明细'}
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && !report && (
                <TableRow>
                  <TableCell colSpan={6} className='h-28 text-center text-muted-foreground'>
                    未找到体检报告
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={editingReport !== null} onOpenChange={(open) => !open && setEditingReport(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑报告信息</DialogTitle>
            <DialogDescription>修改报告标题、归属人员或体检日期</DialogDescription>
          </DialogHeader>
          {editingReport && (
            <form onSubmit={handleSaveReport} className='space-y-4'>
              <div className='space-y-2'>
                <Label htmlFor='editReportTitle'>报告标题</Label>
                <Input
                  id='editReportTitle'
                  value={editingReport.title}
                  onChange={(event) => setEditingReport({ ...editingReport, title: event.target.value })}
                  required
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='editReportPerson'>归属人员</Label>
                <select
                  id='editReportPerson'
                  value={editingReport.personId}
                  onChange={(event) => setEditingReport({ ...editingReport, personId: event.target.value })}
                  className='h-9 w-full rounded-md border border-input bg-background px-3 text-sm'
                >
                  <option value=''>未分配</option>
                  {persons.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='editReportDate'>体检日期</Label>
                <Input
                  id='editReportDate'
                  type='date'
                  value={editingReport.examDate}
                  onChange={(event) => setEditingReport({ ...editingReport, examDate: event.target.value })}
                />
              </div>
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setEditingReport(null)}>
                  取消
                </Button>
                <Button type='submit' disabled={updateReport.isPending || !editingReport.title.trim()}>
                  {updateReport.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                  保存
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={editingMetric !== null} onOpenChange={(open) => !open && setEditingMetric(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>修正指标：{editingMetric?.rawName}</DialogTitle>
            <DialogDescription>手动核对并修正 OCR 识别出的数值、单位或状态标记</DialogDescription>
          </DialogHeader>
          {editingMetric && (
            <form onSubmit={handleSaveMetric} className='space-y-4'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-2'>
                  <Label htmlFor='editMetricValue'>结果值</Label>
                  <Input
                    id='editMetricValue'
                    value={editingMetric.valueText}
                    onChange={(event) => setEditingMetric({ ...editingMetric, valueText: event.target.value })}
                    required
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editMetricUnit'>单位</Label>
                  <Input
                    id='editMetricUnit'
                    value={editingMetric.unit}
                    onChange={(event) => setEditingMetric({ ...editingMetric, unit: event.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editMetricRange'>参考范围</Label>
                  <Input
                    id='editMetricRange'
                    value={editingMetric.referenceRange}
                    onChange={(event) => setEditingMetric({ ...editingMetric, referenceRange: event.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editMetricFlag'>状态标记</Label>
                  <select
                    id='editMetricFlag'
                    value={editingMetric.flag}
                    onChange={(event) =>
                      setEditingMetric({ ...editingMetric, flag: event.target.value as ParsedHealthMetricFlag })
                    }
                    className='h-9 w-full rounded-md border border-input bg-background px-3 text-sm'
                  >
                    <option value='NORMAL'>正常</option>
                    <option value='HIGH'>偏高</option>
                    <option value='LOW'>偏低</option>
                    <option value='ABNORMAL'>异常</option>
                    <option value='UNKNOWN'>未识别</option>
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setEditingMetric(null)}>
                  取消
                </Button>
                <Button type='submit' disabled={updateMetric.isPending || !editingMetric.valueText.trim()}>
                  {updateMetric.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                  保存修正
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title='删除体检报告'
        desc={`确认删除「${report?.title ?? ''}」吗？删除后不可恢复。`}
        cancelBtnText='取消'
        confirmText='确认删除'
        destructive
        isLoading={deleteReport.isPending}
        handleConfirm={() => void handleDeleteReport()}
      />
    </AppHeaderMain>
  )
}

function getFlagBadgeVariant(flag: string): 'outline' | 'secondary' | 'destructive' {
  if (flag === 'NORMAL') return 'outline'
  if (flag === 'UNKNOWN') return 'secondary'
  return 'destructive'
}

function formatDate(value: Date | string | null): string {
  if (!value) return '未填写体检日期'
  return new Date(value).toLocaleDateString('zh-CN')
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
