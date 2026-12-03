import type { ReactElement } from 'react'
import { Printer } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import type { HealthPersonService } from '../../shared/services/health-person.service'

type PersonProfileData = Awaited<ReturnType<typeof HealthPersonService.getProfileForUser>>

interface HealthVisitSummaryDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly profile: PersonProfileData
}

export function HealthVisitSummaryDialog({
  open,
  onOpenChange,
  profile,
}: HealthVisitSummaryDialogProps): ReactElement {
  const { person, medications, recentAbnormalHistory, findings, vitalLogs } = profile
  const activeMedications = medications.filter((m) => m.status === 'ACTIVE')
  const watchFindings = findings.filter((f) => f.severity !== 'NORMAL')
  const latestVitals = [...vitalLogs].reverse().slice(0, 6)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] max-w-3xl overflow-y-auto print:max-h-none print:border-0 print:shadow-none'>
        <DialogHeader>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div>
              <DialogTitle>就诊健康摘要（一页纸）</DialogTitle>
              <DialogDescription>门诊就医时可打印携带或直接出示给接诊医生</DialogDescription>
            </div>
            <Button type='button' variant='outline' size='sm' className='print:hidden' onClick={() => window.print()}>
              <Printer className='mr-2 h-4 w-4' />
              打印 / 导出 PDF
            </Button>
          </div>
        </DialogHeader>

        <div className='space-y-4 text-sm'>
          <section className='rounded-lg border p-3'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div className='text-base font-semibold'>
                {person.name}
                {person.relationLabel ? `（${person.relationLabel}）` : ''}
              </div>
              <div className='flex flex-wrap gap-2 text-xs text-muted-foreground'>
                <span>性别：{person.gender ?? '未填'}</span>
                <span>· 年龄：{person.ageYears !== null ? `${person.ageYears} 岁` : '未填'}</span>
                <span>· 血型：{person.bloodType ?? '未填'}</span>
                <span>· 身高：{person.heightCm ? `${person.heightCm} cm` : '未填'}</span>
                <span>· 体重：{person.latestWeightKg ? `${person.latestWeightKg} kg` : '未填'}</span>
                {person.bmi !== null && <span>· BMI：{person.bmi}</span>}
              </div>
            </div>

            <div className='mt-2 flex flex-wrap items-center gap-2'>
              <span className='text-xs font-medium text-muted-foreground'>过敏史：</span>
              {person.allergies.length > 0 ? (
                person.allergies.map((item) => (
                  <Badge key={item} variant='destructive'>
                    {item}
                  </Badge>
                ))
              ) : (
                <span className='text-xs text-muted-foreground'>无已知药物/食物过敏</span>
              )}
            </div>

            <div className='mt-2 flex flex-wrap items-center gap-2'>
              <span className='text-xs font-medium text-muted-foreground'>慢病标签：</span>
              {person.chronicConditions.length > 0 ? (
                person.chronicConditions.map((item) => (
                  <Badge key={item} variant='secondary'>
                    {item}
                  </Badge>
                ))
              ) : (
                <span className='text-xs text-muted-foreground'>无记录慢病</span>
              )}
            </div>
          </section>

          <section className='rounded-lg border p-3'>
            <h4 className='mb-2 font-semibold'>当前在服药物（{activeMedications.length} 项）</h4>
            {activeMedications.length === 0 ? (
              <div className='text-xs text-muted-foreground'>暂无在服药物</div>
            ) : (
              <ul className='space-y-1 text-xs'>
                {activeMedications.map((med) => (
                  <li key={med.id} className='flex flex-wrap justify-between gap-2 border-b py-1 last:border-b-0'>
                    <span className='font-medium'>
                      {med.name}
                      {med.dosage ? ` · ${med.dosage}` : ''}
                      {med.frequency ? ` · ${med.frequency}` : ''}
                    </span>
                    <span className='text-muted-foreground'>
                      {med.purpose ? `用途：${med.purpose} · ` : ''}
                      {new Date(med.startDate).toLocaleDateString('zh-CN')} 起
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className='rounded-lg border p-3'>
            <h4 className='mb-2 font-semibold'>近 3 次体检异常摘要</h4>
            {recentAbnormalHistory.length === 0 ? (
              <div className='text-xs text-muted-foreground'>近期体检未见异常化验指标</div>
            ) : (
              <div className='space-y-2'>
                {recentAbnormalHistory.map((rep) => (
                  <div key={rep.reportId} className='border-b pb-2 last:border-b-0 last:pb-0'>
                    <div className='text-xs font-medium'>
                      {rep.title}
                      {rep.examDate ? ` · ${new Date(rep.examDate).toLocaleDateString('zh-CN')}` : ''}
                      {rep.institution ? ` · ${rep.institution}` : ''}
                    </div>
                    <div className='mt-1 flex flex-wrap gap-1.5'>
                      {rep.abnormalMetrics.map((m) => (
                        <Badge key={m.id} variant='outline' className='text-xs'>
                          {m.rawName}: {m.valueText} {m.unit ?? ''}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className='rounded-lg border p-3'>
            <h4 className='mb-2 font-semibold'>影像与非数值发现</h4>
            {watchFindings.length === 0 ? (
              <div className='text-xs text-muted-foreground'>暂无须重点随访的影像或结节发现</div>
            ) : (
              <ul className='space-y-1 text-xs'>
                {watchFindings.map((finding) => (
                  <li key={finding.id} className='border-b py-1 last:border-b-0'>
                    <span className='font-medium'>
                      [{finding.bodyPart}] {finding.title}
                    </span>
                    <span className='ml-2 text-muted-foreground'>{finding.detail}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className='rounded-lg border p-3'>
            <h4 className='mb-2 font-semibold'>近期日常自测体征</h4>
            {latestVitals.length === 0 ? (
              <div className='text-xs text-muted-foreground'>暂无日常自测记录</div>
            ) : (
              <div className='grid gap-1.5 sm:grid-cols-2'>
                {latestVitals.map((v) => (
                  <div key={v.id} className='flex items-center justify-between rounded bg-muted/40 px-2 py-1 text-xs'>
                    <span>
                      {formatVitalLabel(v.type)}
                      {v.context ? ` (${v.context})` : ''}
                    </span>
                    <span className='font-medium'>
                      {v.type === 'BLOOD_PRESSURE' && v.valueSecondary !== null
                        ? `${v.valuePrimary}/${v.valueSecondary}`
                        : v.valuePrimary}{' '}
                      {v.unit} · {new Date(v.measuredAt).toLocaleDateString('zh-CN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <DialogFooter className='print:hidden'>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function formatVitalLabel(type: string): string {
  const labels: Record<string, string> = {
    BLOOD_PRESSURE: '血压',
    BLOOD_GLUCOSE: '血糖',
    WEIGHT: '体重',
    HEART_RATE: '心率',
    SPO2: '血氧',
  }
  return labels[type] ?? type
}
