import { useState, type FormEvent, type ReactElement } from 'react'
import { CalendarClock, CalendarPlus, Pill, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { buildFollowUpsIcs, sanitizeFileName, triggerTextDownload } from '../../../shared/export/health-export'
import {
  useCreateHealthFollowUp,
  useCreateHealthMedication,
  useDeleteHealthFollowUp,
  useDeleteHealthMedication,
  useUpdateHealthFollowUpStatus,
  useUpdateHealthMedication,
} from '../../../shared/hooks/use-health-care'
import type { HealthPersonProfileData } from './profile-types'

interface ProfileCareTabProps {
  readonly personId: string
  readonly personName: string
  readonly medications: HealthPersonProfileData['medications']
  readonly followUps: HealthPersonProfileData['followUps']
}

export function ProfileCareTab({
  personId,
  personName,
  medications,
  followUps,
}: ProfileCareTabProps): ReactElement {
  const createMedication = useCreateHealthMedication()
  const updateMedication = useUpdateHealthMedication()
  const deleteMedication = useDeleteHealthMedication()
  const createFollowUp = useCreateHealthFollowUp()
  const updateFollowUpStatus = useUpdateHealthFollowUpStatus()
  const deleteFollowUp = useDeleteHealthFollowUp()

  const [medName, setMedName] = useState('')
  const [medDosage, setMedDosage] = useState('')
  const [medFrequency, setMedFrequency] = useState('')
  const [medPurpose, setMedPurpose] = useState('')
  const [medStartDate, setMedStartDate] = useState(() => new Date().toISOString().slice(0, 10))

  const [followTitle, setFollowTitle] = useState('')
  const [followDueDate, setFollowDueDate] = useState('')
  const [followNote, setFollowNote] = useState('')

  const hasPendingFollowUps = followUps.some((item) => item.status === 'PENDING')

  async function handleAddMedication(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      await createMedication.mutateAsync({
        personId,
        name: medName,
        dosage: medDosage || undefined,
        frequency: medFrequency || undefined,
        purpose: medPurpose || undefined,
        startDate: medStartDate,
      })
      setMedName('')
      setMedDosage('')
      setMedFrequency('')
      setMedPurpose('')
      toast.success('用药记录已添加')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '添加用药失败')
    }
  }

  async function handleAddFollowUp(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      await createFollowUp.mutateAsync({
        personId,
        title: followTitle,
        dueDate: followDueDate,
        note: followNote || undefined,
      })
      setFollowTitle('')
      setFollowDueDate('')
      setFollowNote('')
      toast.success('复查计划已创建')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '创建复查计划失败')
    }
  }

  return (
    <div className='grid gap-4 lg:grid-cols-2'>
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center text-base'>
            <Pill className='mr-2 h-4 w-4' />
            用药清单
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <form onSubmit={handleAddMedication} className='grid gap-3 sm:grid-cols-2'>
            <div className='space-y-1.5'>
              <Label htmlFor='medName'>药品名称</Label>
              <Input
                id='medName'
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                placeholder='例如：阿托伐他汀'
                required
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='medDosage'>剂量</Label>
              <Input
                id='medDosage'
                value={medDosage}
                onChange={(e) => setMedDosage(e.target.value)}
                placeholder='例如：20mg'
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='medFrequency'>频次</Label>
              <Input
                id='medFrequency'
                value={medFrequency}
                onChange={(e) => setMedFrequency(e.target.value)}
                placeholder='例如：每日一次'
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='medPurpose'>用途</Label>
              <Input
                id='medPurpose'
                value={medPurpose}
                onChange={(e) => setMedPurpose(e.target.value)}
                placeholder='例如：降血脂'
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='medStartDate'>开始日期</Label>
              <Input
                id='medStartDate'
                type='date'
                value={medStartDate}
                onChange={(e) => setMedStartDate(e.target.value)}
                required
              />
            </div>
            <div className='flex items-end'>
              <Button type='submit' className='w-full' disabled={createMedication.isPending || !medName.trim()}>
                新增用药
              </Button>
            </div>
          </form>

          <div className='space-y-2 border-t pt-3'>
            {medications.length === 0 ? (
              <div className='py-4 text-center text-sm text-muted-foreground'>暂无用药记录</div>
            ) : (
              medications.map((med) => (
                <div
                  key={med.id}
                  className='flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm'
                >
                  <div>
                    <div className='font-medium'>
                      {med.name}
                      {med.dosage ? ` · ${med.dosage}` : ''}
                      {med.frequency ? ` · ${med.frequency}` : ''}
                    </div>
                    <div className='text-xs text-muted-foreground'>
                      {med.purpose ? `${med.purpose} · ` : ''}
                      {new Date(med.startDate).toLocaleDateString('zh-CN')} 起
                    </div>
                  </div>
                  <div className='flex items-center gap-1'>
                    <Badge variant={med.status === 'ACTIVE' ? 'default' : 'secondary'}>
                      {med.status === 'ACTIVE' ? '在服' : med.status === 'PAUSED' ? '暂停' : '已停用'}
                    </Badge>
                    {med.status === 'ACTIVE' ? (
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() =>
                          void updateMedication.mutateAsync({
                            medicationId: med.id,
                            status: 'STOPPED',
                            endDate: new Date().toISOString().slice(0, 10),
                          })
                        }
                      >
                        停药
                      </Button>
                    ) : (
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() =>
                          void updateMedication.mutateAsync({
                            medicationId: med.id,
                            status: 'ACTIVE',
                            endDate: null,
                          })
                        }
                      >
                        恢复服用
                      </Button>
                    )}
                    <Button
                      type='button'
                      variant='ghost'
                      size='sm'
                      className='text-destructive hover:text-destructive'
                      onClick={() => void deleteMedication.mutateAsync({ medicationId: med.id })}
                    >
                      <Trash2 className='h-4 w-4' />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className='flex flex-row items-center justify-between gap-2'>
          <CardTitle className='flex items-center text-base'>
            <CalendarClock className='mr-2 h-4 w-4' />
            复查与随访计划
          </CardTitle>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={!hasPendingFollowUps}
            onClick={() =>
              triggerTextDownload(
                buildFollowUpsIcs(personName, followUps),
                `${sanitizeFileName(personName, 'member')}-followups.ics`,
                'text/calendar;charset=utf-8'
              )
            }
          >
            <CalendarPlus className='mr-1.5 h-3.5 w-3.5' />
            导出日历 (.ics)
          </Button>
        </CardHeader>
        <CardContent className='space-y-4'>
          <form onSubmit={handleAddFollowUp} className='grid gap-3 sm:grid-cols-2'>
            <div className='space-y-1.5 sm:col-span-2'>
              <Label htmlFor='followTitle'>复查事项</Label>
              <Input
                id='followTitle'
                value={followTitle}
                onChange={(e) => setFollowTitle(e.target.value)}
                placeholder='例如：6个月后复查甲状腺超声'
                required
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='followDueDate'>计划复查日期</Label>
              <Input
                id='followDueDate'
                type='date'
                value={followDueDate}
                onChange={(e) => setFollowDueDate(e.target.value)}
                required
              />
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='followNote'>备注</Label>
              <Input
                id='followNote'
                value={followNote}
                onChange={(e) => setFollowNote(e.target.value)}
                placeholder='预约科室或注意事项'
              />
            </div>
            <div className='sm:col-span-2'>
              <Button
                type='submit'
                className='w-full'
                disabled={createFollowUp.isPending || !followTitle.trim() || !followDueDate}
              >
                新增复查计划
              </Button>
            </div>
          </form>

          <div className='space-y-2 border-t pt-3'>
            {followUps.length === 0 ? (
              <div className='py-4 text-center text-sm text-muted-foreground'>暂无复查计划</div>
            ) : (
              followUps.map((f) => (
                <div
                  key={f.id}
                  className='flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm'
                >
                  <div>
                    <div className='font-medium'>{f.title}</div>
                    <div className='text-xs text-muted-foreground'>
                      {new Date(f.dueDate).toLocaleDateString('zh-CN')}
                      {f.note ? ` · ${f.note}` : ''}
                    </div>
                  </div>
                  <div className='flex items-center gap-1'>
                    <Badge
                      variant={
                        f.status === 'PENDING' ? 'outline' : f.status === 'COMPLETED' ? 'secondary' : 'destructive'
                      }
                    >
                      {f.status === 'PENDING' ? '待复查' : f.status === 'COMPLETED' ? '已完成' : '已忽略'}
                    </Badge>
                    {f.status === 'PENDING' && (
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() =>
                          void updateFollowUpStatus.mutateAsync({
                            followUpId: f.id,
                            status: 'COMPLETED',
                          })
                        }
                      >
                        完成
                      </Button>
                    )}
                    <Button
                      type='button'
                      variant='ghost'
                      size='sm'
                      className='text-destructive hover:text-destructive'
                      onClick={() => void deleteFollowUp.mutateAsync({ followUpId: f.id })}
                    >
                      <Trash2 className='h-4 w-4' />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
