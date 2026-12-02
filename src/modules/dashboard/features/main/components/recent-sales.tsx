import { Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import type { MainDashboardRecentReport } from '~/shared/services/dashboard.service'

export function RecentReportsList({ reports }: { reports: readonly MainDashboardRecentReport[] }) {
  if (reports.length === 0) {
    return (
      <div className='flex h-[240px] flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground'>
        <span>暂无体检报告记录</span>
        <Link to='/health/reports/new' className='text-primary underline-offset-4 hover:underline'>
          录入第一份报告
        </Link>
      </div>
    )
  }

  return (
    <div className='space-y-4'>
      {reports.map((report) => {
        const displayDate = report.examDate ?? report.createdAt
        return (
          <div key={report.id} className='flex items-center justify-between gap-3'>
            <div className='min-w-0 space-y-1'>
              <Link
                to='/health/reports/$reportId'
                params={{ reportId: report.id }}
                className='block truncate text-sm leading-none font-medium hover:underline'
              >
                {report.title}
              </Link>
              <p className='truncate text-xs text-muted-foreground'>
                {report.personName ?? '未分配人员'} · {new Date(displayDate).toLocaleDateString('zh-CN')} ·{' '}
                {report.metricCount} 项指标
              </p>
            </div>
            <Badge variant={report.abnormalCount > 0 ? 'destructive' : 'outline'} className='shrink-0'>
              {report.abnormalCount > 0 ? `${report.abnormalCount} 项异常` : '全部正常'}
            </Badge>
          </div>
        )
      })}
    </div>
  )
}

export { RecentReportsList as RecentSales }
