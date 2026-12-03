import { Suspense, lazy } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Activity, AlertCircle, BookOpen, CalendarClock, Download, FileText, RefreshCw, Users } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Main } from '@/components/layout/main'
import { TopNav } from '@/components/layout/top-nav'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { dashboardQueryKeys } from '~/shared/lib/query-keys'
import { getMainDashboardSummaryFn } from '~/shared/server-fns/dashboard.fn'
import type { MainDashboardSummary } from '~/shared/services/dashboard.service'
import { Analytics } from './components/analytics'
import { RecentReportsList } from './components/recent-sales'

const Overview = lazy(() => import('./components/overview').then((m) => ({ default: m.Overview })))

const topNav = [
  { title: '工作台', href: '/dashboard', isActive: true },
  { title: '体检报告', href: '/health/reports', isActive: false },
  { title: '题库管理', href: '/question-bank', isActive: false },
  { title: '个人设置', href: '/settings', isActive: false },
  { title: '帮助中心', href: '/help-center', isActive: false },
]

function downloadSummaryJson(summary: MainDashboardSummary): void {
  const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `dashboard-summary-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export default function Dashboard() {
  const { data: summary, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: dashboardQueryKeys.main(),
    queryFn: () => getMainDashboardSummaryFn(),
    staleTime: CACHE_TIME.SHORT,
  })

  return (
    <Main>
      <div className='mb-4 flex items-center gap-4'>
        <TopNav links={topNav} />
      </div>

      <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
        <h1 className='text-2xl font-bold tracking-tight'>工作台概览</h1>
        <div className='flex items-center gap-2'>
          <Button variant='outline' size='sm' onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button
            size='sm'
            disabled={!summary}
            onClick={() => {
              if (summary) downloadSummaryJson(summary)
            }}
          >
            <Download className='mr-2 h-4 w-4' />
            导出概览
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant='destructive' className='mb-4'>
          <AlertCircle />
          <AlertTitle>概览数据加载失败</AlertTitle>
          <AlertDescription>{error instanceof Error ? error.message : '请稍后重试'}</AlertDescription>
        </Alert>
      )}

      {isLoading || !summary ? (
        <div className='space-y-4'>
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {[1, 2, 3, 4].map((item) => (
              <Skeleton key={item} className='h-28 rounded-xl' />
            ))}
          </div>
          <Skeleton className='h-80 rounded-xl' />
        </div>
      ) : (
        <Tabs defaultValue='overview' className='space-y-4'>
          <div className='w-full overflow-x-auto pb-2'>
            <TabsList>
              <TabsTrigger value='overview'>概览</TabsTrigger>
              <TabsTrigger value='analytics'>趋势分析</TabsTrigger>
              <TabsTrigger value='reports'>最近报告</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value='overview' className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium'>健康档案人员</CardTitle>
                  <Users className='h-4 w-4 text-muted-foreground' />
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>{summary.health.personCount}</div>
                  <p className='text-xs text-muted-foreground'>共归档 {summary.health.reportCount} 份报告</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium'>异常体检指标</CardTitle>
                  <Activity className='h-4 w-4 text-muted-foreground' />
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>{summary.health.abnormalMetricCount}</div>
                  <p className='text-xs text-muted-foreground'>总计 {summary.health.metricCount} 项指标</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium'>个人题库与题目</CardTitle>
                  <BookOpen className='h-4 w-4 text-muted-foreground' />
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>{summary.questionBank.questionCount}</div>
                  <p className='text-xs text-muted-foreground'>{summary.questionBank.bankCount} 个题库</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium'>已组试卷</CardTitle>
                  <FileText className='h-4 w-4 text-muted-foreground' />
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>{summary.questionBank.paperCount}</div>
                  <p className='text-xs text-muted-foreground'>支持在线编排与打印</p>
                </CardContent>
              </Card>
            </div>

            <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
              <Card className='col-span-1 lg:col-span-4'>
                <CardHeader>
                  <CardTitle>近 6 个月活动趋势</CardTitle>
                  <CardDescription>体检报告录入与题库组卷月度统计</CardDescription>
                </CardHeader>
                <CardContent className='ps-2'>
                  <Suspense fallback={<Skeleton className='h-[320px] w-full rounded-lg' />}>
                    <Overview data={summary.monthlyActivity} />
                  </Suspense>
                </CardContent>
              </Card>

              <Card className='col-span-1 lg:col-span-3'>
                <CardHeader className='flex flex-row items-center justify-between'>
                  <div>
                    <CardTitle>最近体检报告</CardTitle>
                    <CardDescription>共 {summary.health.reportCount} 份已归档报告</CardDescription>
                  </div>
                  <Button asChild variant='ghost' size='sm'>
                    <Link to='/health/reports'>全部</Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  <RecentReportsList reports={summary.recentReports} />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between'>
                <div>
                  <CardTitle className='flex items-center text-base'>
                    <CalendarClock className='mr-2 h-4 w-4' />
                    家庭健康复查提醒
                  </CardTitle>
                  <CardDescription>近 30 天内到期及已逾期的随访计划</CardDescription>
                </div>
                <Button asChild variant='ghost' size='sm'>
                  <Link to='/health/persons'>人员档案</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {!summary.upcomingFollowUps || summary.upcomingFollowUps.length === 0 ? (
                  <p className='py-4 text-center text-sm text-muted-foreground'>近期暂无待办复查计划</p>
                ) : (
                  <div className='divide-y'>
                    {summary.upcomingFollowUps.map((item) => (
                      <div key={item.id} className='flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm'>
                        <div>
                          <Link
                            to='/health/persons/$personId'
                            params={{ personId: item.personId }}
                            className='font-medium hover:underline'
                          >
                            {item.personName} · {item.title}
                          </Link>
                          <div className='text-xs text-muted-foreground'>
                            计划日期：{new Date(item.dueDate).toLocaleDateString('zh-CN')}
                          </div>
                        </div>
                        <Badge variant={item.isOverdue ? 'destructive' : 'outline'}>
                          {item.isOverdue ? `已逾期 ${Math.abs(item.daysUntilDue)} 天` : `${item.daysUntilDue} 天后到期`}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value='analytics' className='space-y-4'>
            <Analytics summary={summary} />
          </TabsContent>

          <TabsContent value='reports' className='space-y-4'>
            <Card>
              <CardHeader className='flex flex-row items-center justify-between'>
                <div>
                  <CardTitle>最近体检报告明细</CardTitle>
                  <CardDescription>点击报告标题查看指标与异常情况</CardDescription>
                </div>
                <Button asChild size='sm'>
                  <Link to='/health/reports/new'>新建体检识别</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {summary.recentReports.length === 0 ? (
                  <p className='py-8 text-center text-sm text-muted-foreground'>暂无体检报告</p>
                ) : (
                  <div className='divide-y'>
                    {summary.recentReports.map((report) => (
                      <div key={report.id} className='flex items-center justify-between gap-3 py-3'>
                        <div className='min-w-0'>
                          <Link
                            to='/health/reports/$reportId'
                            params={{ reportId: report.id }}
                            className='font-medium hover:underline'
                          >
                            {report.title}
                          </Link>
                          <div className='text-xs text-muted-foreground'>
                            {report.personName ?? '未分配人员'} · {report.metricCount} 项指标
                          </div>
                        </div>
                        <Badge variant={report.abnormalCount > 0 ? 'destructive' : 'outline'}>
                          {report.abnormalCount > 0 ? `${report.abnormalCount} 项异常` : '正常'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </Main>
  )
}
