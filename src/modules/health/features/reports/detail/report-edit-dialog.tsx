import type { FormEvent, ReactElement } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '~/components/ui/button'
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
import type { HealthReportTypeOption } from '../../../shared/hooks/use-health-reports'
import type { ReportEditDraft } from './report-detail-types'

interface ReportEditDialogProps {
  readonly draft: ReportEditDraft | null
  readonly persons: ReadonlyArray<{ readonly id: string; readonly name: string }>
  readonly isPending: boolean
  readonly onDraftChange: (next: ReportEditDraft | null) => void
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export function ReportEditDialog({
  draft,
  persons,
  isPending,
  onDraftChange,
  onSubmit,
}: ReportEditDialogProps): ReactElement {
  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && onDraftChange(null)}>
      <DialogContent className='max-w-lg'>
        <DialogHeader>
          <DialogTitle>编辑报告信息</DialogTitle>
          <DialogDescription>修改报告标题、归属人员、机构与总检结论</DialogDescription>
        </DialogHeader>
        {draft && (
          <form onSubmit={onSubmit} className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='editReportTitle'>报告标题</Label>
              <Input
                id='editReportTitle'
                value={draft.title}
                onChange={(event) => onDraftChange({ ...draft, title: event.target.value })}
                required
              />
            </div>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='editReportPerson'>归属人员</Label>
                <Select
                  value={draft.personId || '__NONE__'}
                  onValueChange={(value) => onDraftChange({ ...draft, personId: value === '__NONE__' ? '' : value })}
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
                  value={draft.examDate}
                  onChange={(event) => onDraftChange({ ...draft, examDate: event.target.value })}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='editReportInstitution'>体检机构</Label>
                <Input
                  id='editReportInstitution'
                  value={draft.institution}
                  onChange={(event) => onDraftChange({ ...draft, institution: event.target.value })}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='editReportType'>报告类型</Label>
                <Select
                  value={draft.reportType}
                  onValueChange={(value) => onDraftChange({ ...draft, reportType: value as HealthReportTypeOption })}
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
                value={draft.summaryText}
                onChange={(event) => onDraftChange({ ...draft, summaryText: event.target.value })}
                rows={3}
              />
            </div>
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => onDraftChange(null)}>
                取消
              </Button>
              <Button type='submit' disabled={isPending || !draft.title.trim()}>
                {isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                保存
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
