import { useState, type FormEvent, type ReactElement } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CalendarPlus,
  ClipboardList,
  Download,
  FileText,
  GitCompareArrows,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { Textarea } from '~/components/ui/textarea'
import {
  useAddHealthFinding,
  useCreateHealthFollowUp,
  useDeleteHealthFinding,
} from '../../shared/hooks/use-health-care'
import { useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import {
  useAddHealthMetric,
  useDeleteHealthMetric,
  useDeleteHealthReport,
  useHealthReportQuery,
  useUpdateHealthMetric,
  useUpdateHealthReport,
  type HealthReportTypeOption,
} from '../../shared/hooks/use-health-reports'
import type { ParsedHealthMetricFlag } from '../../shared/ocr/parse-health-report-text'
import type { HealthFindingSeverityValue } from '../../shared/services/health-report.service'

interface HealthReportDetailPageProps {
  readonly reportId: string
}

interface ReportEditDraft {
  readonly title: string
  readonly personId: string
  readonly examDate: string
  readonly institution: string
  readonly reportType: HealthReportTypeOption
  readonly summaryText: string
}

interface MetricEditDraft {
  readonly id: string
  readonly rawName: string
  readonly valueText: string
  readonly unit: string
  readonly referenceRange: string
  readonly flag: ParsedHealthMetricFlag
}

interface MetricAddDraft {
  readonly rawName: string
  readonly valueText: string
  readonly unit: string
  readonly referenceRange: string
  readonly flag: ParsedHealthMetricFlag
}

interface FindingAddDraft {
  readonly bodyPart: string
  readonly title: string
  readonly detail: string
  readonly severity: HealthFindingSeverityValue
  readonly followUpMonths: string
}

const ABNORMAL_SET = new Set(['LOW', 'HIGH', 'ABNORMAL'])
const UNCATEGORIZED = '__UNCATEGORIZED__'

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
    metric?: { category: string | null } | null
  }>
): void {
  const header = ['分类', '指标名称', '结果', '单位', '参考范围', '状态标记'].map(escapeCsvCell).join(',')
  const rows = metrics.map((metric) =>
    [
      metric.metric?.category ?? '未分类',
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

function computeDueDateIso(baseDate: Date | string | null | undefined, months?: number | null): string {
  const date = baseDate ? new Date(baseDate) : new Date()
  const addMonths = months && months > 0 ? months : 6
  date.setMonth(date.getMonth() + addMonths)
  return date.toISOString().slice(0, 10)
}

export function HealthReportDetailPage({ reportId }: HealthReportDetailPageProps): ReactElement {
  const navigate = useNavigate()
  const { data: report, error, isLoading } = useHealthReportQuery(reportId)
  const { data: persons = [] } = useHealthPersonsQuery()
  const updateReport = useUpdateHealthReport()
  const deleteReport = useDeleteHealthReport()
  const addMetric = useAddHealthMetric()
  const updateMetric = useUpdateHealthMetric()
  const deleteMetric = useDeleteHealthMetric()
  const addFinding = useAddHealthFinding()
  const deleteFinding = useDeleteHealthFinding()
  const createFollowUp = useCreateHealthFollowUp()

  const [onlyAbnormal, setOnlyAbnormal] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [ocrDialogOpen, setOcrDialogOpen] = useState(false)
  const [editingReport, setEditingReport] = useState<ReportEditDraft | null>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [addingMetric, setAddingMetric] = useState<MetricAddDraft | null>(null)
  const [editingMetric, setEditingMetric] = useState<MetricEditDraft | null>(null)
  const [deletingMetric, setDeletingMetric] = useState<{ id: string; rawName: string } | null>(null)
  const [addingFinding, setAddingFinding] = useState<FindingAddDraft | null>(null)

  const metrics = report?.metrics ?? []
  const findings = report?.findings ?? []
  const totalCount = metrics.length
  const normalCount = metrics.filter((m) => m.flag === 'NORMAL').length
  const highCount = metrics.filter((m) => m.flag === 'HIGH').length
  const lowCount = metrics.filter((m) => m.flag === 'LOW').length
  const otherAbnormalCount = metrics.filter((m) => m.flag === 'ABNORMAL').length
  const abnormalCount = highCount + lowCount + otherAbnormalCount

  const categories = [...new Set(metrics.map((m) => m.metric?.category).filter((c): c is string => Boolean(c)))]
  const hasUncategorized = metrics.some((m) => !m.metric?.category)

  const visibleMetrics = metrics.filter((metric) => {
    if (onlyAbnormal && !ABNORMAL_SET.has(metric.flag)) return false
    if (selectedCategory === UNCATEGORIZED) return !metric.metric?.category
    if (selectedCategory) return metric.metric?.category === selectedCategory
    return true
  })

  async function handleSaveReport(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!editingReport) return
    try {
      await updateReport.mutateAsync({
        reportId,
        title: editingReport.title,
        personId: editingReport.personId || null,
        examDate: editingReport.examDate || null,
        institution: editingReport.institution || null,
        reportType: editingReport.reportType,
        summaryText: editingReport.summaryText || null,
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
      toast.success('体检报告已移入回收站')
      await navigate({ to: '/health/reports' })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除报告失败')
    }
  }

  async function handleAddMetric(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!addingMetric) return
    try {
      await addMetric.mutateAsync({
        reportId,
        rawName: addingMetric.rawName,
        valueText: addingMetric.valueText,
        unit: addingMetric.unit || null,
        referenceRange: addingMetric.referenceRange || null,
        flag: addingMetric.flag,
      })
      setAddingMetric(null)
      toast.success('指标已新增')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '新增指标失败')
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

  async function handleDeleteMetric(): Promise<void> {
    if (!deletingMetric) return
    try {
      await deleteMetric.mutateAsync({ reportId, metricId: deletingMetric.id })
      setDeletingMetric(null)
      toast.success('指标已移除')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '移除指标失败')
    }
  }

  async function handleAddFinding(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!addingFinding) return
    const months = addingFinding.followUpMonths.trim() ? Number(addingFinding.followUpMonths) : undefined
    try {
      await addFinding.mutateAsync({
        reportId,
        bodyPart: addingFinding.bodyPart,
        title: addingFinding.title,
        detail: addingFinding.detail,
        severity: addingFinding.severity,
        followUpMonths: months && Number.isInteger(months) && months > 0 ? months : undefined,
      })
      setAddingFinding(null)
      toast.success('检查发现已记录')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '新增检查发现失败')
    }
  }

  async function handleCreateFollowUpFromFinding(finding: {
    id: string
    bodyPart: string
    title: string
    followUpMonths: number | null
  }): Promise<void> {
    if (!report?.personId) {
      toast.error('请先为报告分配归属人员后再生成复查计划')
      return
    }
    const dueDate = computeDueDateIso(report.examDate, finding.followUpMonths)
    try {
      await createFollowUp.mutateAsync({
        personId: report.personId,
        reportId: report.id,
        findingId: finding.id,
        title: `复查：${finding.bodyPart} - ${finding.title}`,
        dueDate,
      })
      toast.success(`已生成复查计划（计划日期 ${dueDate}）`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '生成复查计划失败')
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
          <div className='flex flex-wrap items-center gap-2'>
            <h2 className='text-2xl font-bold tracking-tight'>{report?.title ?? '体检报告详情'}</h2>
            {report?.reportType && (
              <Badge variant='secondary'>{formatReportType(report.reportType)}</Badge>
            )}
          </div>
          <p className='text-muted-foreground'>
            {report?.person?.name ?? '未分配人员'} · {formatDate(report?.examDate ?? null)}
            {report?.institution ? ` · ${report.institution}` : ''}
          </p>
        </div>

        {report && (
          <div className='flex flex-wrap items-center gap-2'>
            {report.previousReport && (
              <Button asChild variant='outline' size='sm'>
                <Link
                  to='/health/compare'
                  search={{
                    personId: report.personId ?? undefined,
                    leftReportId: report.previousReport.id,
                    rightReportId: report.id,
                    tab: 'compare',
                  }}
                >
                  <GitCompareArrows className='mr-2 h-4 w-4' />
                  对比上一期
                </Link>
              </Button>
            )}
            <Button type='button' variant='outline' size='sm' onClick={() => setOcrDialogOpen(true)}>
              <FileText className='mr-2 h-4 w-4' />
              查看原文
            </Button>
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
                  institution: report.institution ?? '',
                  reportType: (report.reportType as HealthReportTypeOption) ?? 'ANNUAL_EXAM',
                  summaryText: report.summaryText ?? '',
                })
              }
            >
              <Pencil className='mr-2 h-4 w-4' />
              编辑报告
            </Button>
            <Button type='button' variant='destructive' size='sm' onClick={() => setConfirmDeleteOpen(true)}>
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

      {report?.summaryText && (
        <Card className='mb-4'>
          <CardHeader className='pb-2'>
            <CardTitle className='text-sm font-medium text-muted-foreground'>总检结论与医嘱</CardTitle>
          </CardHeader>
          <CardContent className='text-sm whitespace-pre-wrap'>{report.summaryText}</CardContent>
        </Card>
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

      <Card className='mb-4'>
        <CardHeader className='flex flex-wrap items-center justify-between gap-3 sm:flex-row'>
          <CardTitle className='flex items-center text-base'>
            <Activity className='mr-2 h-4 w-4' />
            指标明细
          </CardTitle>
          <div className='flex flex-wrap items-center gap-3'>
            <div className='flex items-center gap-2'>
              <Label htmlFor='detail-category-filter' className='text-sm'>
                分类
              </Label>
              <Select
                value={selectedCategory || '__ALL__'}
                onValueChange={(value) => setSelectedCategory(value === '__ALL__' ? '' : value)}
              >
                <SelectTrigger id='detail-category-filter' size='sm' className='w-36'>
                  <SelectValue placeholder='全部分类' />
                </SelectTrigger>
                <SelectContent position='popper'>
                  <SelectItem value='__ALL__'>全部分类</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                  {hasUncategorized && <SelectItem value={UNCATEGORIZED}>未分类</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            <label className='flex items-center gap-2 text-sm'>
              <input
                type='checkbox'
                checked={onlyAbnormal}
                onChange={(event) => setOnlyAbnormal(event.target.checked)}
              />
              仅看异常指标
            </label>
            {report && (
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() =>
                  setAddingMetric({
                    rawName: '',
                    valueText: '',
                    unit: '',
                    referenceRange: '',
                    flag: 'UNKNOWN',
                  })
                }
              >
                <Plus className='mr-1 h-4 w-4' />
                新增指标
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>指标</TableHead>
                <TableHead>分类</TableHead>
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
                  <TableCell colSpan={7} className='h-28 text-center text-muted-foreground'>
                    正在加载指标明细...
                  </TableCell>
                </TableRow>
              )}
              {visibleMetrics.map((metric) => (
                <TableRow key={metric.id}>
                  <TableCell className='font-medium'>{metric.rawName}</TableCell>
                  <TableCell>
                    <Badge variant='secondary' className='font-normal'>
                      {metric.metric?.category ?? '未分类'}
                    </Badge>
                  </TableCell>
                  <TableCell>{metric.valueText}</TableCell>
                  <TableCell>{metric.unit ?? '-'}</TableCell>
                  <TableCell>{metric.referenceRange ?? '-'}</TableCell>
                  <TableCell>
                    <Badge variant={getFlagBadgeVariant(metric.flag)}>{formatFlag(metric.flag)}</Badge>
                  </TableCell>
                  <TableCell className='text-right'>
                    <div className='inline-flex items-center gap-1'>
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
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        aria-label={`删除指标 ${metric.rawName}`}
                        className='text-destructive hover:text-destructive'
                        onClick={() => setDeletingMetric({ id: metric.id, rawName: metric.rawName })}
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && report && visibleMetrics.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className='h-24 text-center text-muted-foreground'>
                    {onlyAbnormal || selectedCategory ? '当前筛选条件下无指标' : '暂无指标明细'}
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && !report && (
                <TableRow>
                  <TableCell colSpan={7} className='h-28 text-center text-muted-foreground'>
                    未找到体检报告
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {report && (
        <Card>
          <CardHeader className='flex flex-row items-center justify-between gap-3'>
            <CardTitle className='flex items-center text-base'>
              <ClipboardList className='mr-2 h-4 w-4' />
              影像与总检发现（{findings.length} 项）
            </CardTitle>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() =>
                setAddingFinding({
                  bodyPart: '',
                  title: '',
                  detail: '',
                  severity: 'WATCH',
                  followUpMonths: '6',
                })
              }
            >
              <Plus className='mr-1 h-4 w-4' />
              新增发现
            </Button>
          </CardHeader>
          <CardContent>
            {findings.length === 0 ? (
              <div className='py-6 text-center text-sm text-muted-foreground'>
                暂无非数值检查发现，可记录超声/CT 结节、脂肪肝、心电图结论并一键生成复查计划
              </div>
            ) : (
              <div className='space-y-2'>
                {findings.map((finding) => (
                  <div
                    key={finding.id}
                    className='flex flex-wrap items-start justify-between gap-3 rounded-md border p-3 text-sm'
                  >
                    <div className='space-y-1'>
                      <div className='flex flex-wrap items-center gap-2 font-medium'>
                        <span>
                          [{finding.bodyPart}] {finding.title}
                        </span>
                        <Badge variant={finding.severity === 'NORMAL' ? 'outline' : 'destructive'}>
                          {formatSeverity(finding.severity)}
                        </Badge>
                        {finding.followUpMonths && (
                          <span className='text-xs text-muted-foreground'>
                            建议 {finding.followUpMonths} 个月后复查
                          </span>
                        )}
                      </div>
                      <p className='text-xs text-muted-foreground'>{finding.detail}</p>
                    </div>
                    <div className='flex items-center gap-1'>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        disabled={createFollowUp.isPending}
                        onClick={() => void handleCreateFollowUpFromFinding(finding)}
                      >
                        <CalendarPlus className='mr-1.5 h-3.5 w-3.5' />
                        一键复查
                      </Button>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        aria-label={`删除发现 ${finding.title}`}
                        className='text-destructive hover:text-destructive'
                        onClick={() => void deleteFinding.mutateAsync({ reportId, findingId: finding.id })}
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={ocrDialogOpen} onOpenChange={setOcrDialogOpen}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>原始 OCR 文本</DialogTitle>
            <DialogDescription>
              {report?.sourceFileName ? `来源文件：${report.sourceFileName}` : '手动录入或识别提取的原始文本'}
            </DialogDescription>
          </DialogHeader>
          <pre className='max-h-[60vh] overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap'>
            {report?.ocrText || '无原始文本'}
          </pre>
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setOcrDialogOpen(false)}>
              关闭
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editingReport !== null} onOpenChange={(open) => !open && setEditingReport(null)}>
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle>编辑报告信息</DialogTitle>
            <DialogDescription>修改报告标题、归属人员、机构与总检结论</DialogDescription>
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
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-2'>
                  <Label htmlFor='editReportPerson'>归属人员</Label>
                  <Select
                    value={editingReport.personId || '__NONE__'}
                    onValueChange={(value) =>
                      setEditingReport({ ...editingReport, personId: value === '__NONE__' ? '' : value })
                    }
                  >
                    <SelectTrigger id='editReportPerson' className='w-full'>
                      <SelectValue placeholder='未分配' />
                    </SelectTrigger>
                    <SelectContent position='popper'>
                      <SelectItem value='__NONE__'>未分配</SelectItem>
                      {persons.map((person) => (
                        <SelectItem key={person.id} value={person.id}>
                          {person.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                <div className='space-y-2'>
                  <Label htmlFor='editReportInstitution'>体检机构</Label>
                  <Input
                    id='editReportInstitution'
                    value={editingReport.institution}
                    onChange={(event) => setEditingReport({ ...editingReport, institution: event.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editReportType'>报告类型</Label>
                  <Select
                    value={editingReport.reportType}
                    onValueChange={(value) =>
                      setEditingReport({ ...editingReport, reportType: value as HealthReportTypeOption })
                    }
                  >
                    <SelectTrigger id='editReportType' className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position='popper'>
                      <SelectItem value='ANNUAL_EXAM'>年度体检</SelectItem>
                      <SelectItem value='OUTPATIENT_LAB'>门诊化验</SelectItem>
                      <SelectItem value='IMAGING'>影像超声</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='editReportSummary'>总检结论</Label>
                <Textarea
                  id='editReportSummary'
                  value={editingReport.summaryText}
                  onChange={(event) => setEditingReport({ ...editingReport, summaryText: event.target.value })}
                  rows={3}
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

      <Dialog open={addingFinding !== null} onOpenChange={(open) => !open && setAddingFinding(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新增影像 / 非数值检查发现</DialogTitle>
            <DialogDescription>结构化记录超声、CT、心电图或总检重点发现</DialogDescription>
          </DialogHeader>
          {addingFinding && (
            <form onSubmit={handleAddFinding} className='space-y-4'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-2'>
                  <Label htmlFor='findingBodyPart'>检查部位</Label>
                  <Input
                    id='findingBodyPart'
                    value={addingFinding.bodyPart}
                    onChange={(e) => setAddingFinding({ ...addingFinding, bodyPart: e.target.value })}
                    placeholder='例如：甲状腺、肝胆、肺部'
                    required
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='findingTitle'>发现标题</Label>
                  <Input
                    id='findingTitle'
                    value={addingFinding.title}
                    onChange={(e) => setAddingFinding({ ...addingFinding, title: e.target.value })}
                    placeholder='例如：甲状腺右叶结节'
                    required
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='findingSeverity'>关注级别</Label>
                  <Select
                    value={addingFinding.severity}
                    onValueChange={(value) =>
                      setAddingFinding({ ...addingFinding, severity: value as HealthFindingSeverityValue })
                    }
                  >
                    <SelectTrigger id='findingSeverity' className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position='popper'>
                      <SelectItem value='NORMAL'>未见异常</SelectItem>
                      <SelectItem value='WATCH'>观察</SelectItem>
                      <SelectItem value='FOLLOW_UP'>建议复查</SelectItem>
                      <SelectItem value='URGENT'>优先就诊</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='findingFollowUpMonths'>建议复查月数</Label>
                  <Input
                    id='findingFollowUpMonths'
                    type='number'
                    min='1'
                    max='120'
                    value={addingFinding.followUpMonths}
                    onChange={(e) => setAddingFinding({ ...addingFinding, followUpMonths: e.target.value })}
                    placeholder='例如：6'
                  />
                </div>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='findingDetail'>详细描述</Label>
                <Textarea
                  id='findingDetail'
                  value={addingFinding.detail}
                  onChange={(e) => setAddingFinding({ ...addingFinding, detail: e.target.value })}
                  placeholder='记录大小、分级（如 TI-RADS 3类）或医嘱建议'
                  rows={3}
                  required
                />
              </div>
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setAddingFinding(null)}>
                  取消
                </Button>
                <Button
                  type='submit'
                  disabled={
                    addFinding.isPending ||
                    !addingFinding.bodyPart.trim() ||
                    !addingFinding.title.trim() ||
                    !addingFinding.detail.trim()
                  }
                >
                  {addFinding.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                  确认保存
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={addingMetric !== null} onOpenChange={(open) => !open && setAddingMetric(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新增体检指标</DialogTitle>
            <DialogDescription>手动补充 OCR 漏识别的体检项目，系统将自动匹配标准指标库</DialogDescription>
          </DialogHeader>
          {addingMetric && (
            <form onSubmit={handleAddMetric} className='space-y-4'>
              <div className='space-y-2'>
                <Label htmlFor='addMetricName'>指标名称</Label>
                <Input
                  id='addMetricName'
                  value={addingMetric.rawName}
                  onChange={(event) => setAddingMetric({ ...addingMetric, rawName: event.target.value })}
                  placeholder='例如：糖化血红蛋白、LDL-C'
                  required
                />
              </div>
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-2'>
                  <Label htmlFor='addMetricValue'>结果值</Label>
                  <Input
                    id='addMetricValue'
                    value={addingMetric.valueText}
                    onChange={(event) => setAddingMetric({ ...addingMetric, valueText: event.target.value })}
                    placeholder='例如：5.8 或 阴性'
                    required
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='addMetricUnit'>单位</Label>
                  <Input
                    id='addMetricUnit'
                    value={addingMetric.unit}
                    onChange={(event) => setAddingMetric({ ...addingMetric, unit: event.target.value })}
                    placeholder='例如：mmol/L'
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='addMetricRange'>参考范围</Label>
                  <Input
                    id='addMetricRange'
                    value={addingMetric.referenceRange}
                    onChange={(event) => setAddingMetric({ ...addingMetric, referenceRange: event.target.value })}
                    placeholder='例如：3.9-6.1'
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='addMetricFlag'>状态标记</Label>
                  <Select
                    value={addingMetric.flag}
                    onValueChange={(value) =>
                      setAddingMetric({ ...addingMetric, flag: value as ParsedHealthMetricFlag })
                    }
                  >
                    <SelectTrigger id='addMetricFlag' className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position='popper'>
                      <SelectItem value='UNKNOWN'>自动推断</SelectItem>
                      <SelectItem value='NORMAL'>正常</SelectItem>
                      <SelectItem value='HIGH'>偏高</SelectItem>
                      <SelectItem value='LOW'>偏低</SelectItem>
                      <SelectItem value='ABNORMAL'>异常</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setAddingMetric(null)}>
                  取消
                </Button>
                <Button
                  type='submit'
                  disabled={addMetric.isPending || !addingMetric.rawName.trim() || !addingMetric.valueText.trim()}
                >
                  {addMetric.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                  确认新增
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
                  <Select
                    value={editingMetric.flag}
                    onValueChange={(value) =>
                      setEditingMetric({ ...editingMetric, flag: value as ParsedHealthMetricFlag })
                    }
                  >
                    <SelectTrigger id='editMetricFlag' className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position='popper'>
                      <SelectItem value='NORMAL'>正常</SelectItem>
                      <SelectItem value='HIGH'>偏高</SelectItem>
                      <SelectItem value='LOW'>偏低</SelectItem>
                      <SelectItem value='ABNORMAL'>异常</SelectItem>
                      <SelectItem value='UNKNOWN'>未识别</SelectItem>
                    </SelectContent>
                  </Select>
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
        desc={`确认将「${report?.title ?? ''}」移入回收站吗？可在报告列表的回收站中恢复。`}
        cancelBtnText='取消'
        confirmText='移入回收站'
        destructive
        isLoading={deleteReport.isPending}
        handleConfirm={() => void handleDeleteReport()}
      />

      <ConfirmDialog
        open={deletingMetric !== null}
        onOpenChange={(open) => !open && setDeletingMetric(null)}
        title='删除体检指标'
        desc={`确认从本报告中移除指标「${deletingMetric?.rawName ?? ''}」吗？`}
        cancelBtnText='取消'
        confirmText='确认删除'
        destructive
        isLoading={deleteMetric.isPending}
        handleConfirm={() => void handleDeleteMetric()}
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

function formatSeverity(severity: string): string {
  const labels: Record<string, string> = {
    NORMAL: '未见异常',
    WATCH: '观察',
    FOLLOW_UP: '建议复查',
    URGENT: '优先就诊',
  }
  return labels[severity] ?? severity
}

function formatReportType(type: string): string {
  const labels: Record<string, string> = {
    ANNUAL_EXAM: '年度体检',
    OUTPATIENT_LAB: '门诊化验',
    IMAGING: '影像超声',
  }
  return labels[type] ?? type
}
