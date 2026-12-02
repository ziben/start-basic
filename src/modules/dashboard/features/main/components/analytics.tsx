import { Suspense, lazy } from 'react'
import { Activity, AlertTriangle, BookOpen, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { MainDashboardSummary } from '~/shared/services/dashboard.service'

const AnalyticsChart = lazy(() => import('./analytics-chart').then((m) => ({ default: m.AnalyticsChart })))

export function Analytics({ summary }: { summary: MainDashboardSummary }) {
  const normalCount = Math.max(0, summary.health.metricCount - summary.health.abnormalMetricCount)
  const abnormalRate =
    summary.health.metricCount > 0
      ? Math.round((summary.health.abnormalMetricCount / summary.health.metricCount) * 100)
      : 0

  return (
    <div className='space-y-4'>
      <Card>
        <CardHeader>
          <CardTitle>近 6 个月使用趋势</CardTitle>
          <CardDescription>体检报告录入与题库组卷/导入月度频次</CardDescription>
        </CardHeader>
        <CardContent className='px-6'>
          <Suspense fallback={<Skeleton className='h-[300px] w-full rounded-lg' />}>
            <AnalyticsChart data={summary.monthlyActivity} />
          </Suspense>
        </CardContent>
      </Card>

      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>累计解析指标</CardTitle>
            <Activity className='h-4 w-4 text-muted-foreground' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>{summary.health.metricCount}</div>
            <p className='text-xs text-muted-foreground'>正常 {normalCount} 项</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>异常指标占比</CardTitle>
            <AlertTriangle className='h-4 w-4 text-muted-foreground' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>{abnormalRate}%</div>
            <p className='text-xs text-muted-foreground'>异常 {summary.health.abnormalMetricCount} 项</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>个人题库 / 题目</CardTitle>
            <BookOpen className='h-4 w-4 text-muted-foreground' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>{summary.questionBank.questionCount}</div>
            <p className='text-xs text-muted-foreground'>分布在 {summary.questionBank.bankCount} 个题库</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
            <CardTitle className='text-sm font-medium'>组卷数量</CardTitle>
            <FileText className='h-4 w-4 text-muted-foreground' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>{summary.questionBank.paperCount}</div>
            <p className='text-xs text-muted-foreground'>可随时打印或导出</p>
          </CardContent>
        </Card>
      </div>

      <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
        <Card className='col-span-1 lg:col-span-4'>
          <CardHeader>
            <CardTitle>数据构成</CardTitle>
            <CardDescription>个人核心业务资产数量分布</CardDescription>
          </CardHeader>
          <CardContent>
            <SimpleBarList
              items={[
                { name: '健康档案人员', value: summary.health.personCount },
                { name: '体检报告', value: summary.health.reportCount },
                { name: '题库数量', value: summary.questionBank.bankCount },
                { name: '试卷数量', value: summary.questionBank.paperCount },
              ]}
              barClass='bg-primary'
              valueFormatter={(n) => `${n}`}
            />
          </CardContent>
        </Card>

        <Card className='col-span-1 lg:col-span-3'>
          <CardHeader>
            <CardTitle>最近操作记录</CardTitle>
            <CardDescription>当前账号近期审计事件</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.recentActivities.length === 0 ? (
              <p className='text-sm text-muted-foreground'>暂无近期操作日志</p>
            ) : (
              <ul className='space-y-2.5'>
                {summary.recentActivities.slice(0, 5).map((item) => (
                  <li key={item.id} className='flex items-center justify-between gap-2 text-xs'>
                    <div className='min-w-0 flex-1'>
                      <div className='truncate font-medium'>{item.action}</div>
                      <div className='truncate text-muted-foreground'>
                        {item.targetType} · {new Date(item.createdAt).toLocaleString('zh-CN')}
                      </div>
                    </div>
                    <Badge variant={item.success ? 'outline' : 'destructive'}>
                      {item.success ? '成功' : '失败'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function SimpleBarList({
  items,
  valueFormatter,
  barClass,
}: {
  items: { name: string; value: number }[]
  valueFormatter: (n: number) => string
  barClass: string
}) {
  const max = Math.max(...items.map((i) => i.value), 1)
  return (
    <ul className='space-y-3'>
      {items.map((i) => {
        const width = `${Math.round((i.value / max) * 100)}%`
        return (
          <li key={i.name} className='flex items-center justify-between gap-3'>
            <div className='min-w-0 flex-1'>
              <div className='mb-1 truncate text-xs text-muted-foreground'>{i.name}</div>
              <div className='h-2.5 w-full rounded-full bg-muted'>
                <div className={`h-2.5 rounded-full ${barClass}`} style={{ width }} />
              </div>
            </div>
            <div className='ps-2 text-xs font-medium tabular-nums'>{valueFormatter(i.value)}</div>
          </li>
        )
      })}
    </ul>
  )
}
