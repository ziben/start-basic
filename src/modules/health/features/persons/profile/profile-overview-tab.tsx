import { useState, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { Activity, CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { useUpdateHealthFollowUpStatus } from '../../../shared/hooks/use-health-care'
import { formatFlag, formatSeverity, type HealthPersonProfileData } from './profile-types'

interface ProfileOverviewTabProps {
  readonly profile: HealthPersonProfileData
}

export function ProfileOverviewTab({ profile }: ProfileOverviewTabProps): ReactElement {
  const updateFollowUpStatus = useUpdateHealthFollowUpStatus()
  const [nowMs] = useState(() => Date.now())
  const pendingFollowUps = profile.followUps.filter((f) => f.status === 'PENDING')

  return (
    <div className='space-y-4'>
      <div className='grid gap-4 lg:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center text-base'>
              <CalendarClock className='mr-2 h-4 w-4' />
              待复查与随访提醒
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingFollowUps.length === 0 ? (
              <div className='py-6 text-center text-sm text-muted-foreground'>暂无待办复查计划</div>
            ) : (
              <div className='space-y-2'>
                {pendingFollowUps.map((item) => {
                  const isOverdue = new Date(item.dueDate).getTime() < nowMs
                  return (
                    <div
                      key={item.id}
                      className='flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm'
                    >
                      <div>
                        <div className='font-medium'>{item.title}</div>
                        <div className='text-xs text-muted-foreground'>
                          计划日期：{new Date(item.dueDate).toLocaleDateString('zh-CN')}
                          {isOverdue && (
                            <Badge variant='destructive' className='ml-2 text-xs'>
                              已逾期
                            </Badge>
                          )}
                        </div>
                      </div>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        onClick={() =>
                          void updateFollowUpStatus.mutateAsync({
                            followUpId: item.id,
                            status: 'COMPLETED',
                          })
                        }
                      >
                        <CheckCircle2 className='mr-1 h-3.5 w-3.5' />
                        标记完成
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center text-base'>
              <Activity className='mr-2 h-4 w-4' />
              最近一次异常指标
            </CardTitle>
          </CardHeader>
          <CardContent>
            {profile.latestAbnormalMetrics.length === 0 ? (
              <div className='py-6 text-center text-sm text-muted-foreground'>最新报告暂无异常指标</div>
            ) : (
              <div className='space-y-2'>
                {profile.latestAbnormalMetrics.map((m) => (
                  <div
                    key={m.id}
                    className='flex items-center justify-between rounded-md border px-3 py-2 text-sm'
                  >
                    <div>
                      <span className='font-medium'>{m.rawName}</span>
                      {m.category && (
                        <Badge variant='secondary' className='ml-2 text-xs font-normal'>
                          {m.category}
                        </Badge>
                      )}
                    </div>
                    <div className='flex items-center gap-2'>
                      <span className='font-semibold'>
                        {m.valueText} {m.unit ?? ''}
                      </span>
                      <Badge variant='destructive'>{formatFlag(m.flag)}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className='flex items-center text-base'>
            <ClipboardList className='mr-2 h-4 w-4' />
            影像与非数值发现汇总
          </CardTitle>
        </CardHeader>
        <CardContent>
          {profile.findings.length === 0 ? (
            <div className='py-6 text-center text-sm text-muted-foreground'>
              暂无记录的影像或超声发现，可在体检报告详情页补充结节/脂肪肝等非数值结论
            </div>
          ) : (
            <div className='space-y-2'>
              {profile.findings.map((finding) => (
                <div key={finding.id} className='rounded-md border p-3 text-sm'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <div className='font-medium'>
                      [{finding.bodyPart}] {finding.title}
                    </div>
                    <div className='flex items-center gap-2'>
                      <Badge variant={finding.severity === 'NORMAL' ? 'outline' : 'destructive'}>
                        {formatSeverity(finding.severity)}
                      </Badge>
                      <Link
                        to='/health/reports/$reportId'
                        params={{ reportId: finding.reportId }}
                        className='text-xs text-primary hover:underline'
                      >
                        {finding.reportTitle}
                      </Link>
                    </div>
                  </div>
                  <p className='mt-1 text-xs text-muted-foreground'>{finding.detail}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
