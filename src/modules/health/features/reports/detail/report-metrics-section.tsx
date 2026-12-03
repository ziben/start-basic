import { useState, type FormEvent, type ReactElement } from 'react'
import { Activity, Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '~/components/confirm-dialog'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Checkbox } from '~/components/ui/checkbox'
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
import {
  useAddHealthMetric,
  useDeleteHealthMetric,
  useUpdateHealthMetric,
} from '../../../shared/hooks/use-health-reports'
import type { ParsedHealthMetricFlag } from '../../../shared/ocr/parse-health-report-text'
import {
  ABNORMAL_SET,
  UNCATEGORIZED,
  flagVariant,
  formatFlag,
  type MetricAddDraft,
  type MetricEditDraft,
  type ReportMetricRow,
} from './report-detail-types'

interface ReportMetricsSectionProps {
  readonly reportId: string
  readonly hasReport: boolean
  readonly isLoading: boolean
  readonly metrics: readonly ReportMetricRow[]
}

export function ReportMetricsSection({
  reportId,
  hasReport,
  isLoading,
  metrics,
}: ReportMetricsSectionProps): ReactElement {
  const addMetric = useAddHealthMetric()
  const updateMetric = useUpdateHealthMetric()
  const deleteMetric = useDeleteHealthMetric()

  const [onlyAbnormal, setOnlyAbnormal] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [addingMetric, setAddingMetric] = useState<MetricAddDraft | null>(null)
  const [editingMetric, setEditingMetric] = useState<MetricEditDraft | null>(null)
  const [deletingMetric, setDeletingMetric] = useState<{ id: string; rawName: string } | null>(null)

  const categories = [...new Set(metrics.map((m) => m.metric?.category).filter((c): c is string => Boolean(c)))]
  const hasUncategorized = metrics.some((m) => !m.metric?.category)

  const visibleMetrics = metrics.filter((metric) => {
    if (onlyAbnormal && !ABNORMAL_SET.has(metric.flag)) return false
    if (selectedCategory === UNCATEGORIZED) return !metric.metric?.category
    if (selectedCategory) return metric.metric?.category === selectedCategory
    return true
  })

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

  return (
    <>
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
            <div className='flex items-center gap-2'>
              <Checkbox
                id='detail-only-abnormal'
                checked={onlyAbnormal}
                onCheckedChange={(checked) => setOnlyAbnormal(checked === true)}
              />
              <Label htmlFor='detail-only-abnormal' className='cursor-pointer text-sm font-normal'>
                仅看异常指标
              </Label>
            </div>
            {hasReport && (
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
                    <Badge variant={flagVariant(metric.flag)}>{formatFlag(metric.flag)}</Badge>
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
              {!isLoading && hasReport && visibleMetrics.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className='h-24 text-center text-muted-foreground'>
                    {onlyAbnormal || selectedCategory ? '当前筛选条件下无指标' : '暂无指标明细'}
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && !hasReport && (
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
    </>
  )
}
