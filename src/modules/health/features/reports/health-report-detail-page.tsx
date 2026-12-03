import { useState, type FormEvent, type ReactElement } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { AlertCircle, ArrowLeft, Download, FileText, GitCompareArrows, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '~/components/confirm-dialog'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { buildReportMetricsCsv, sanitizeFileName, triggerTextDownload } from '../../shared/export/health-export'
import { useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import {
  useDeleteHealthReport,
  useHealthReportQuery,
  useUpdateHealthReport,
  type HealthReportTypeOption,
} from '../../shared/hooks/use-health-reports'
import { formatDate, formatReportType, type ReportEditDraft } from './detail/report-detail-types'
import { ReportEditDialog } from './detail/report-edit-dialog'
import { ReportFindingsSection } from './detail/report-findings-section'
import { ReportMetricsSection } from './detail/report-metrics-section'
import { ReportRawOcrDialog } from './detail/report-raw-ocr-dialog'

interface HealthReportDetailPageProps {
  readonly reportId: string
}

export function HealthReportDetailPage({ reportId }: HealthReportDetailPageProps): ReactElement {
  const navigate = useNavigate()
  const { data: report, error, isLoading } = useHealthReportQuery(reportId)
  const { data: persons = [] } = useHealthPersonsQuery()
  const updateReport = useUpdateHealthReport()
  const deleteReport = useDeleteHealthReport()

  const [ocrDialogOpen, setOcrDialogOpen] = useState(false)
  const [editingReport, setEditingReport] = useState<ReportEditDraft | null>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  const metrics = report?.metrics ?? []
  const findings = report?.findings ?? []
  const totalCount = metrics.length
  const normalCount = metrics.filter((m) => m.flag === 'NORMAL').length
  const highCount = metrics.filter((m) => m.flag === 'HIGH').length
  const lowCount = metrics.filter((m) => m.flag === 'LOW').length
  const otherAbnormalCount = metrics.filter((m) => m.flag === 'ABNORMAL').length
  const abnormalCount = highCount + lowCount + otherAbnormalCount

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
            {report?.reportType && <Badge variant='secondary'>{formatReportType(report.reportType)}</Badge>}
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
              onClick={() =>
                triggerTextDownload(
                  buildReportMetricsCsv(report.metrics),
                  `${sanitizeFileName(report.title, 'health-report')}.csv`,
                  'text/csv;charset=utf-8'
                )
              }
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

      <ReportMetricsSection reportId={reportId} hasReport={Boolean(report)} isLoading={isLoading} metrics={metrics} />

      {report && (
        <ReportFindingsSection
          reportId={reportId}
          personId={report.personId ?? null}
          examDate={report.examDate}
          findings={findings}
        />
      )}

      <ReportRawOcrDialog
        open={ocrDialogOpen}
        sourceFileName={report?.sourceFileName}
        ocrText={report?.ocrText}
        onOpenChange={setOcrDialogOpen}
      />

      <ReportEditDialog
        draft={editingReport}
        persons={persons}
        isPending={updateReport.isPending}
        onDraftChange={setEditingReport}
        onSubmit={handleSaveReport}
      />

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
    </AppHeaderMain>
  )
}
