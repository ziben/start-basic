import type { ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { FileText } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { formatReportType, type HealthPersonProfileData } from './profile-types'

interface ProfileReportsTabProps {
  readonly reports: HealthPersonProfileData['reports']
}

export function ProfileReportsTab({ reports }: ProfileReportsTabProps): ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center text-base'>
          <FileText className='mr-2 h-4 w-4' />
          历次体检与就诊报告（{reports.length} 份）
        </CardTitle>
      </CardHeader>
      <CardContent>
        {reports.length === 0 ? (
          <div className='py-8 text-center text-sm text-muted-foreground'>暂无归档报告</div>
        ) : (
          <div className='divide-y'>
            {reports.map((rep) => (
              <div key={rep.id} className='flex flex-wrap items-center justify-between gap-3 py-3'>
                <div>
                  <Link
                    to='/health/reports/$reportId'
                    params={{ reportId: rep.id }}
                    className='font-medium hover:underline'
                  >
                    {rep.title}
                  </Link>
                  <div className='text-xs text-muted-foreground'>
                    {rep.examDate ? new Date(rep.examDate).toLocaleDateString('zh-CN') : '未填日期'}
                    {rep.institution ? ` · ${rep.institution}` : ''}
                    {` · ${formatReportType(rep.reportType)} · ${rep.metricCount} 项指标`}
                  </div>
                  {rep.summaryText && <p className='mt-1 text-xs text-muted-foreground'>结论：{rep.summaryText}</p>}
                </div>
                <div className='flex items-center gap-2'>
                  <Badge variant={rep.abnormalCount > 0 ? 'destructive' : 'outline'}>
                    {rep.abnormalCount > 0 ? `${rep.abnormalCount} 项异常` : '正常'}
                  </Badge>
                  <Button asChild variant='ghost' size='sm'>
                    <Link to='/health/reports/$reportId' params={{ reportId: rep.id }}>
                      查看
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
