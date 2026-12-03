import { useDeferredValue, useState, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, FileText, GitMerge, Loader2, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '~/components/confirm-dialog'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '@/components/ui/badge'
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
import { useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import {
  useDeleteHealthReport,
  useDeletedHealthReportsQuery,
  useHealthReportsQuery,
  useRestoreHealthReport,
  type HealthReportFilters,
} from '../../shared/hooks/use-health-reports'
import { HealthCatalogMergeDialog } from '../comparison/health-catalog-merge-dialog'

export function HealthReportsPage(): ReactElement {
  const [filters, setFilters] = useState<HealthReportFilters>({ page: 1, pageSize: 10, filter: '' })
  const [deletingReport, setDeletingReport] = useState<{ id: string; title: string } | null>(null)
  const [trashOpen, setTrashOpen] = useState(false)
  const [mergeOpen, setMergeOpen] = useState(false)
  const deferredFilters = useDeferredValue(filters)
  const { data, error, isFetching, isLoading } = useHealthReportsQuery(deferredFilters)
  const { data: persons = [], error: personsError } = useHealthPersonsQuery()
  const deleteReport = useDeleteHealthReport()
  const reports = data?.items ?? []
  const page = filters.page ?? 1
  const pageCount = data?.pageCount ?? 0
  const isUpdating = isFetching || filters !== deferredFilters

  async function handleConfirmDelete(): Promise<void> {
    if (!deletingReport) return
    try {
      await deleteReport.mutateAsync(deletingReport.id)
      setDeletingReport(null)
      toast.success('体检报告已移入回收站')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除体检报告失败')
    }
  }

  return (
    <AppHeaderMain fixed>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>体检报告</h2>
          <p className='text-muted-foreground'>管理 OCR 文本解析后的体检指标数据</p>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button type='button' variant='outline' onClick={() => setTrashOpen(true)}>
            <Trash2 className='mr-2 h-4 w-4' />
            回收站
          </Button>
          <Button type='button' variant='outline' onClick={() => setMergeOpen(true)}>
            <GitMerge className='mr-2 h-4 w-4' />
            指标归并
          </Button>
          <Button asChild variant='outline'>
            <Link to='/health/persons'>人员档案</Link>
          </Button>
          <Button asChild variant='outline'>
            <Link to='/health/compare'>跨期与趋势</Link>
          </Button>
          <Button asChild>
            <Link to='/health/reports/new'>
              <Plus className='mr-2 h-4 w-4' />
              新建识别
            </Link>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant='destructive' className='mb-4'>
          <AlertCircle />
          <AlertTitle>报告列表加载失败</AlertTitle>
          <AlertDescription>{error instanceof Error ? error.message : '请稍后重试'}</AlertDescription>
        </Alert>
      )}

      {personsError && (
        <Alert variant='destructive' className='mb-4'>
          <AlertCircle />
          <AlertTitle>人员筛选加载失败</AlertTitle>
          <AlertDescription>{personsError instanceof Error ? personsError.message : '请稍后重试'}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className='gap-3 lg:flex-row lg:items-center lg:justify-between'>
          <CardTitle className='flex items-center text-base'>
            <FileText className='mr-2 h-4 w-4' />
            报告列表
            {isFetching && <Loader2 className='ml-2 h-4 w-4 animate-spin text-muted-foreground' />}
          </CardTitle>
          <div className='flex w-full flex-col gap-3 sm:flex-row lg:w-auto'>
            <div className='flex items-center gap-2'>
              <Label htmlFor='report-person-filter' className='shrink-0'>
                人员
              </Label>
              <Select
                value={filters.personId ?? '__ALL__'}
                onValueChange={(value) =>
                  setFilters((current) => ({
                    ...current,
                    personId: value === '__ALL__' ? undefined : value,
                    page: 1,
                  }))
                }
              >
                <SelectTrigger id='report-person-filter' className='w-full sm:w-40'>
                  <SelectValue placeholder='全部人员' />
                </SelectTrigger>
                <SelectContent position='popper'>
                  <SelectItem value='__ALL__'>全部人员</SelectItem>
                  {persons.map((person) => (
                    <SelectItem key={person.id} value={person.id}>
                      {person.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='relative w-full sm:w-72'>
              <Search className='absolute top-2.5 left-2 h-4 w-4 text-muted-foreground' />
              <Input
                aria-label='搜索报告'
                value={filters.filter ?? ''}
                onChange={(event) => setFilters((current) => ({ ...current, filter: event.target.value, page: 1 }))}
                placeholder='搜索标题或文件名'
                className='pl-8'
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>人员</TableHead>
                <TableHead>标题</TableHead>
                <TableHead>体检日期</TableHead>
                <TableHead>指标 / 异常</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className='text-right'>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={6} className='h-28 text-center text-muted-foreground'>
                    正在加载体检报告...
                  </TableCell>
                </TableRow>
              )}
              {reports.map((report) => (
                <TableRow key={report.id}>
                  <TableCell>{report.person?.name ?? '未分配'}</TableCell>
                  <TableCell className='font-medium'>{report.title}</TableCell>
                  <TableCell>{formatDate(report.examDate)}</TableCell>
                  <TableCell>
                    <div className='flex items-center gap-2'>
                      <span>{report.metricCount} 项</span>
                      {report.abnormalCount > 0 ? (
                        <Badge variant='destructive'>{report.abnormalCount} 项异常</Badge>
                      ) : (
                        <Badge variant='outline'>正常</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant='secondary'>{formatStatus(report.status)}</Badge>
                  </TableCell>
                  <TableCell className='text-right'>
                    <div className='inline-flex items-center gap-1'>
                      <Button asChild variant='ghost' size='sm'>
                        <Link to='/health/reports/$reportId' params={{ reportId: report.id }}>
                          查看
                        </Link>
                      </Button>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        aria-label={`删除 ${report.title}`}
                        className='text-destructive hover:text-destructive'
                        onClick={() => setDeletingReport({ id: report.id, title: report.title })}
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && !error && reports.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className='h-28 text-center text-muted-foreground'>
                    {filters.filter?.trim() || filters.personId ? '没有符合筛选条件的报告' : '暂无体检报告'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <div className='mt-4 flex flex-wrap items-center justify-between gap-3'>
            <div className='text-sm text-muted-foreground' role='status'>
              {data
                ? `共 ${data.total} 份报告，第 ${page} / ${Math.max(1, pageCount)} 页`
                : error
                  ? '报告数量加载失败'
                  : '正在加载报告数量...'}
            </div>
            <div className='flex flex-wrap items-center gap-2'>
              <Label htmlFor='report-page-size'>每页</Label>
              <Select
                value={String(filters.pageSize ?? 10)}
                onValueChange={(value) =>
                  setFilters((current) => ({ ...current, pageSize: Number(value), page: 1 }))
                }
              >
                <SelectTrigger id='report-page-size' className='w-24'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position='popper'>
                  {[10, 20, 50].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size} 条
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant='outline'
                size='sm'
                disabled={page <= 1 || isUpdating}
                onClick={() => setFilters((current) => ({ ...current, page: page - 1 }))}
              >
                上一页
              </Button>
              <Button
                variant='outline'
                size='sm'
                disabled={!data || page >= pageCount || isUpdating}
                onClick={() => setFilters((current) => ({ ...current, page: page + 1 }))}
              >
                下一页
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deletingReport !== null}
        onOpenChange={(open) => !open && setDeletingReport(null)}
        title='删除体检报告'
        desc={`确认将「${deletingReport?.title ?? ''}」移入回收站吗？可在报告列表的回收站中恢复。`}
        cancelBtnText='取消'
        confirmText='移入回收站'
        destructive
        isLoading={deleteReport.isPending}
        handleConfirm={() => void handleConfirmDelete()}
      />

      {trashOpen && <HealthReportsTrashDialog open={trashOpen} onOpenChange={setTrashOpen} />}
      {mergeOpen && <HealthCatalogMergeDialog open={mergeOpen} onOpenChange={setMergeOpen} />}
    </AppHeaderMain>
  )
}

function HealthReportsTrashDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const { data: deletedReports = [], isLoading, error } = useDeletedHealthReportsQuery(open)
  const restoreReport = useRestoreHealthReport()

  async function handleRestore(reportId: string, title: string): Promise<void> {
    try {
      await restoreReport.mutateAsync(reportId)
      toast.success(`已恢复报告「${title}」`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '恢复报告失败')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-2xl'>
        <DialogHeader>
          <DialogTitle>报告回收站</DialogTitle>
          <DialogDescription>已删除的体检报告可随时恢复到正常列表</DialogDescription>
        </DialogHeader>
        {isLoading && <div className='py-6 text-center text-sm text-muted-foreground'>正在加载回收站...</div>}
        {error && <div className='text-sm text-destructive'>{error.message}</div>}
        {!isLoading && !error && (
          <div className='max-h-72 space-y-2 overflow-y-auto'>
            {deletedReports.length === 0 ? (
              <div className='py-6 text-center text-sm text-muted-foreground'>回收站为空</div>
            ) : (
              deletedReports.map((item) => (
                <div key={item.id} className='flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm'>
                  <div>
                    <div className='font-medium'>{item.title}</div>
                    <div className='text-xs text-muted-foreground'>
                      {item.person?.name ?? '未分配'} · {item.metricCount} 项指标 · 删除于{' '}
                      {formatDate(item.deletedAt)}
                    </div>
                  </div>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={restoreReport.isPending}
                    onClick={() => void handleRestore(item.id, item.title)}
                  >
                    <RotateCcw className='mr-1.5 h-3.5 w-3.5' />
                    恢复
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function formatDate(value: Date | string | null): string {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('zh-CN')
}

function formatStatus(status: string): string {
  const labels: Record<string, string> = {
    DRAFT: '草稿',
    OCR_TEXT_READY: '文本就绪',
    PARSED: '已解析',
    FAILED: '解析失败',
  }
  return labels[status] ?? status
}
