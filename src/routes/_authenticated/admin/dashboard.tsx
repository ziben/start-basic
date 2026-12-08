import { Suspense, lazy } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  Activity,
  AlertCircle,
  CreditCard,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Server,
  Settings,
  Users,
  Zap,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { dashboardQueryKeys } from '~/shared/lib/query-keys'
import { getAdminDashboardSummaryFn } from '~/shared/server-fns/dashboard.fn'

const AdminTrafficChart = lazy(() => import('~/modules/dashboard/features/admin/admin-traffic-chart'))

export const Route = createFileRoute('/_authenticated/admin/dashboard')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: dashboardQueryKeys.admin(),
      queryFn: () => getAdminDashboardSummaryFn(),
      staleTime: CACHE_TIME.SHORT,
    }),
  component: AdminDashboard,
})

function DashboardSkeleton() {
  return (
    <div className='flex flex-col gap-6 px-5 py-7 sm:px-7 lg:px-10 lg:py-8'>
      <div className='flex items-center justify-between'>
        <div className='space-y-1.5'>
          <Skeleton className='h-8 w-48' />
          <Skeleton className='h-4 w-72' />
        </div>
        <Skeleton className='h-9 w-28' />
      </div>
      <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-4'>
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className='h-32 rounded-[10px]' />
        ))}
      </div>
      <div className='grid gap-4 lg:grid-cols-3'>
        <Skeleton className='h-80 rounded-[10px] lg:col-span-2' />
        <Skeleton className='h-80 rounded-[10px]' />
      </div>
    </div>
  )
}

function formatYuan(amountFen: number): string {
  return `¥${(amountFen / 100).toFixed(2)}`
}

function AdminDashboard() {
  const { data: summary, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: dashboardQueryKeys.admin(),
    queryFn: () => getAdminDashboardSummaryFn(),
    staleTime: CACHE_TIME.SHORT,
  })

  if (isLoading && !summary) {
    return <DashboardSkeleton />
  }

  return (
    <div className='flex flex-col gap-6 px-5 py-7 sm:px-7 lg:px-10 lg:py-8'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <div className='flex items-center gap-3'>
            <h1 className='text-2xl font-semibold tracking-tight text-foreground'>系统控制台</h1>
            <Badge variant={error ? 'destructive' : 'success'} className='gap-1.5 py-0.5'>
              <span className='size-1.5 rounded-full bg-current' />
              {error ? '指标获取异常' : '实时统计已连接'}
            </Badge>
          </div>
          <p className='mt-1 text-sm text-muted-foreground'>
            汇总实时用户规模、近 24 小时请求日志与近期审计操作流水
          </p>
        </div>
        <div className='flex items-center gap-2.5'>
          <Button
            variant='outline'
            size='sm'
            disabled={isFetching}
            onClick={() => void refetch()}
            className='h-8 gap-1.5 text-xs'
          >
            <RefreshCw className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            刷新指标
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant='destructive'>
          <AlertCircle />
          <AlertTitle>系统控制台指标加载失败</AlertTitle>
          <AlertDescription>{error instanceof Error ? error.message : '请稍后重试'}</AlertDescription>
        </Alert>
      )}

      {summary && (
        <>
          <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-4'>
            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                  注册用户总数
                </CardTitle>
                <Users className='size-4 text-muted-foreground/70' />
              </CardHeader>
              <CardContent className='space-y-1.5'>
                <div className='text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums'>
                  {summary.users.total.toLocaleString('zh-CN')}
                </div>
                <div className='text-xs text-muted-foreground'>
                  近 30 天新增 {summary.users.newLast30Days} 人 · 活跃会话 {summary.users.activeSessions}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                  24h 请求日志
                </CardTitle>
                <Zap className='size-4 text-muted-foreground/70' />
              </CardHeader>
              <CardContent className='space-y-1.5'>
                <div className='text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums'>
                  {summary.traffic24h.requests.toLocaleString('zh-CN')}
                </div>
                <div className='text-xs text-muted-foreground'>
                  5xx 异常 {summary.traffic24h.errorCount} 次 · 可用率 {summary.traffic24h.availabilityPercent}%
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                  平均处理延迟
                </CardTitle>
                <Activity className='size-4 text-muted-foreground/70' />
              </CardHeader>
              <CardContent className='space-y-1.5'>
                <div className='text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums'>
                  {summary.traffic24h.avgLatencyMs} ms
                </div>
                <div className='text-xs text-muted-foreground'>
                  P95 延迟 {summary.traffic24h.p95LatencyMs} ms
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>
                  业务资产与成交
                </CardTitle>
                <Server className='size-4 text-muted-foreground/70' />
              </CardHeader>
              <CardContent className='space-y-1.5'>
                <div className='text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums'>
                  {formatYuan(summary.business.paidAmountFen)}
                </div>
                <div className='text-xs text-muted-foreground'>
                  成功订单 {summary.business.paidOrdersCount} · 报告 {summary.business.totalHealthReports} · 题库{' '}
                  {summary.business.totalQuestionBanks}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className='grid gap-4 lg:grid-cols-3'>
            <Card className='lg:col-span-2'>
              <CardHeader className='flex flex-row items-center justify-between pb-4'>
                <div>
                  <CardTitle className='text-base font-semibold'>近 24 小时系统请求分布</CardTitle>
                  <CardDescription className='mt-0.5 text-xs'>
                    按 3 小时窗口聚合请求次数与平均响应耗时
                  </CardDescription>
                </div>
                <div className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <span className='size-2 rounded-full bg-primary' />
                  请求量
                </div>
              </CardHeader>
              <CardContent className='pt-0'>
                <Suspense fallback={<Skeleton className='h-[260px] w-full rounded-lg' />}>
                  <AdminTrafficChart data={summary.traffic24h.buckets} />
                </Suspense>
              </CardContent>
            </Card>

            <Card className='flex flex-col'>
              <CardHeader className='pb-4'>
                <div className='flex items-center justify-between'>
                  <CardTitle className='text-base font-semibold'>安全与操作动态</CardTitle>
                  <Link
                    to='/admin/log'
                    className='inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground'
                  >
                    查看全部 <ExternalLink className='size-3' />
                  </Link>
                </div>
                <CardDescription className='mt-0.5 text-xs'>最近审计事件与管理员操作流水</CardDescription>
              </CardHeader>
              <CardContent className='flex-1 space-y-3 pt-0'>
                {summary.recentLogs.length === 0 ? (
                  <p className='py-12 text-center text-xs text-muted-foreground'>暂无审计日志记录</p>
                ) : (
                  summary.recentLogs.map((log) => (
                    <div
                      key={log.id}
                      className='flex items-start gap-3 rounded-lg border border-border/60 bg-muted/30 p-2.5 transition-colors hover:bg-muted/50'
                    >
                      <div className='mt-1 shrink-0'>
                        <span
                          className={`flex size-2 rounded-full ${
                            log.success ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                      </div>
                      <div className='min-w-0 flex-1 space-y-0.5'>
                        <div className='truncate text-xs font-medium text-foreground'>
                          {log.action}
                          {log.message ? ` · ${log.message}` : ''}
                        </div>
                        <div className='flex items-center gap-2 text-[11px] text-muted-foreground'>
                          <span className='truncate'>{log.user}</span>
                          <span>·</span>
                          <span className='shrink-0'>
                            {new Date(log.createdAt).toLocaleString('zh-CN')}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <div>
        <h2 className='mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
          核心管理入口
        </h2>
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
          <Link
            to='/admin/users'
            className='group flex items-center gap-3.5 rounded-[10px] border border-border bg-card p-4 transition-colors duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-primary/40 hover:bg-sidebar focus-visible:ring-3 focus-visible:ring-ring/15 focus-visible:outline-none'
          >
            <div className='flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground'>
              <Users className='size-4' />
            </div>
            <div className='min-w-0 flex-1'>
              <div className='text-sm font-medium text-foreground group-hover:text-primary'>用户与账号</div>
              <div className='truncate text-xs text-muted-foreground'>用户列表、状态与身份认证</div>
            </div>
          </Link>

          <Link
            to='/admin/rbac/roles'
            className='group flex items-center gap-3.5 rounded-[10px] border border-border bg-card p-4 transition-colors duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-primary/40 hover:bg-sidebar focus-visible:ring-3 focus-visible:ring-ring/15 focus-visible:outline-none'
          >
            <div className='flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground'>
              <KeyRound className='size-4' />
            </div>
            <div className='min-w-0 flex-1'>
              <div className='text-sm font-medium text-foreground group-hover:text-primary'>权限与角色</div>
              <div className='truncate text-xs text-muted-foreground'>RBAC 访问控制策略配置</div>
            </div>
          </Link>

          <Link
            to='/admin/system-config'
            className='group flex items-center gap-3.5 rounded-[10px] border border-border bg-card p-4 transition-colors duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-primary/40 hover:bg-sidebar focus-visible:ring-3 focus-visible:ring-ring/15 focus-visible:outline-none'
          >
            <div className='flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground'>
              <Settings className='size-4' />
            </div>
            <div className='min-w-0 flex-1'>
              <div className='text-sm font-medium text-foreground group-hover:text-primary'>系统配置</div>
              <div className='truncate text-xs text-muted-foreground'>运行时参数与特性开关管控</div>
            </div>
          </Link>

          <Link
            to='/admin/payment/orders'
            className='group flex items-center gap-3.5 rounded-[10px] border border-border bg-card p-4 transition-colors duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-primary/40 hover:bg-sidebar focus-visible:ring-3 focus-visible:ring-ring/15 focus-visible:outline-none'
          >
            <div className='flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground'>
              <CreditCard className='size-4' />
            </div>
            <div className='min-w-0 flex-1'>
              <div className='text-sm font-medium text-foreground group-hover:text-primary'>支付与订单</div>
              <div className='truncate text-xs text-muted-foreground'>交易流向、微信商户与订单明细</div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}
