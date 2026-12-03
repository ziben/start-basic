import { useState, type FormEvent, type ReactElement } from 'react'
import { CalendarPlus, ClipboardList, Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { Textarea } from '~/components/ui/textarea'
import {
  useAddHealthFinding,
  useCreateHealthFollowUp,
  useDeleteHealthFinding,
} from '../../../shared/hooks/use-health-care'
import type { HealthFindingSeverityValue } from '../../../shared/services/health-report.service'
import {
  computeDueDateIso,
  formatSeverity,
  severityVariant,
  type FindingAddDraft,
  type ReportFindingRow,
} from './report-detail-types'

interface ReportFindingsSectionProps {
  readonly reportId: string
  readonly personId: string | null
  readonly examDate: Date | string | null
  readonly findings: readonly ReportFindingRow[]
}

export function ReportFindingsSection({
  reportId,
  personId,
  examDate,
  findings,
}: ReportFindingsSectionProps): ReactElement {
  const addFinding = useAddHealthFinding()
  const deleteFinding = useDeleteHealthFinding()
  const createFollowUp = useCreateHealthFollowUp()
  const [addingFinding, setAddingFinding] = useState<FindingAddDraft | null>(null)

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

  async function handleCreateFollowUpFromFinding(finding: ReportFindingRow): Promise<void> {
    if (!personId) {
      toast.error('请先为报告分配归属人员后再生成复查计划')
      return
    }
    const dueDate = computeDueDateIso(examDate, finding.followUpMonths)
    try {
      await createFollowUp.mutateAsync({
        personId,
        reportId,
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
    <>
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
                      <Badge variant={severityVariant(finding.severity)}>{formatSeverity(finding.severity)}</Badge>
                      {finding.followUpMonths && (
                        <span className='text-xs text-muted-foreground'>建议 {finding.followUpMonths} 个月后复查</span>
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
    </>
  )
}
