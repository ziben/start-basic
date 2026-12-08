import { Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight, Layers, ShieldCheck, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/shared/context/auth-context'
import {
  authenticatedQuickLinks,
  healthFeatures,
  isAdminRole,
  platformCapabilities,
  questionBankFeatures,
  type PlatformCapability,
} from './homepage-data'
import { WorkspacePreview } from './workspace-preview'

function renderCapabilityIcon(id: PlatformCapability['id']) {
  const iconClass = 'size-4 text-primary shrink-0'
  switch (id) {
    case 'sync':
      return <Smartphone className={iconClass} aria-hidden='true' />
    case 'rbac':
      return <ShieldCheck className={iconClass} aria-hidden='true' />
    case 'architecture':
      return <Layers className={iconClass} aria-hidden='true' />
  }
}

export function PortalHomepage() {
  const { user } = useAuth()
  const showAdmin = isAdminRole(user?.role)
  const displayName = user?.name?.trim() || '朋友'

  return (
    <div className='bg-background text-foreground'>
      {/* 1. 首屏非对称分栏 */}
      <section className='mx-auto max-w-6xl px-5 py-12 sm:px-7 sm:py-16 lg:px-10 lg:py-20'>
        <div className='grid items-center gap-10 lg:grid-cols-12 lg:gap-12'>
          <div className='space-y-6 lg:col-span-6'>
            <h1 className='text-3xl font-bold tracking-[-0.03em] text-balance sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]'>
              {user ? `欢迎回来，${displayName}` : '家庭健康档案与个人题库，收进同一处工作台'}
            </h1>

            <p className='max-w-[44ch] text-base leading-relaxed text-pretty text-muted-foreground sm:text-[17px]'>
              {user
                ? '可直接返回工作台概览查看近期体检动态与复查计划，或从下方入口继续处理健康记录与题库试卷。'
                : '集中管理家庭成员体检报告、跨期指标趋势与慢病随手记，同时维护个人题库并编排可直接打印的试卷。'}
            </p>

            <div className='flex flex-wrap items-center gap-3 pt-1'>
              {user ? (
                <>
                  <Button asChild size='lg'>
                    <Link to='/dashboard'>
                      进入工作台
                      <ArrowRight className='size-4' aria-hidden='true' />
                    </Link>
                  </Button>
                  <Button asChild variant='outline' size='lg'>
                    <Link to='/health/reports/new'>新建体检识别</Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild size='lg'>
                    <Link to='/sign-up'>
                      立即开始
                      <ArrowRight className='size-4' aria-hidden='true' />
                    </Link>
                  </Button>
                  <Button asChild variant='outline' size='lg'>
                    <Link to='/sign-in'>登录工作台</Link>
                  </Button>
                  <Link
                    to='/m'
                    className='inline-flex items-center gap-1 px-2 py-2 text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                  >
                    移动端入口
                  </Link>
                </>
              )}
            </div>

            {user && (
              <div className='border-t border-border pt-4'>
                <div className='flex flex-wrap items-center gap-x-4 gap-y-2 text-sm'>
                  {authenticatedQuickLinks.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className='font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                    >
                      {item.label}
                    </Link>
                  ))}
                  {showAdmin && (
                    <Link
                      to='/admin'
                      className='font-medium text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                    >
                      管理后台
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className='lg:col-span-6'>
            <WorkspacePreview />
          </div>
        </div>
      </section>

      {/* 2. 两大核心场景双栏索引 */}
      <section className='border-t border-border'>
        <div className='mx-auto max-w-6xl px-5 py-14 sm:px-7 sm:py-20 lg:px-10'>
          <div className='grid grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-16'>
            <div>
              <div className='flex items-end justify-between gap-4 pb-5'>
                <div className='space-y-1.5'>
                  <h2 className='text-2xl font-bold tracking-[-0.02em]'>家庭健康与慢病管理</h2>
                  <p className='text-sm text-muted-foreground'>从体检报告归档到日常体征随记，按成员长期沉淀。</p>
                </div>
                <Link
                  to='/health/persons'
                  className='inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                >
                  查看档案
                  <ArrowRight className='size-3.5' aria-hidden='true' />
                </Link>
              </div>

              <div className='divide-y divide-border border-y border-border'>
                {healthFeatures.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className='group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-sidebar/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:px-2'
                  >
                    <div className='min-w-0 space-y-1'>
                      <div className='text-sm font-semibold text-foreground transition-colors group-hover:text-primary'>
                        {item.title}
                      </div>
                      <p className='text-sm text-muted-foreground'>{item.description}</p>
                    </div>
                    <ArrowUpRight
                      className='size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary'
                      aria-hidden='true'
                    />
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <div className='flex items-end justify-between gap-4 pb-5'>
                <div className='space-y-1.5'>
                  <h2 className='text-2xl font-bold tracking-[-0.02em]'>个人题库与组卷工作台</h2>
                  <p className='text-sm text-muted-foreground'>面向日常整理与纸质练习的题库维护和编排工具。</p>
                </div>
                <Link
                  to='/question-bank'
                  className='inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                >
                  打开题库
                  <ArrowRight className='size-3.5' aria-hidden='true' />
                </Link>
              </div>

              <div className='divide-y divide-border border-y border-border'>
                {questionBankFeatures.map((item) => (
                  <Link
                    key={item.title}
                    to={item.to}
                    search={{ view: item.view }}
                    className='group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-sidebar/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:px-2'
                  >
                    <div className='min-w-0 space-y-1'>
                      <div className='text-sm font-semibold text-foreground transition-colors group-hover:text-primary'>
                        {item.title}
                      </div>
                      <p className='text-sm text-muted-foreground'>{item.description}</p>
                    </div>
                    <ArrowUpRight
                      className='size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary'
                      aria-hidden='true'
                    />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. 平台底座能力带 */}
      <section className='border-y border-border bg-sidebar'>
        <div className='mx-auto max-w-6xl px-5 py-12 sm:px-7 sm:py-14 lg:px-10'>
          <div className='grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0'>
            {platformCapabilities.map((item, index) => (
              <div
                key={item.id}
                className={
                  index === 0
                    ? 'pb-6 md:pr-8 md:pb-0'
                    : index === 1
                      ? 'py-6 md:px-8 md:py-0'
                      : 'pt-6 md:pt-0 md:pl-8'
                }
              >
                <div className='mb-2 flex items-center gap-2'>
                  {renderCapabilityIcon(item.id)}
                  <h3 className='text-sm font-semibold text-foreground'>{item.title}</h3>
                </div>
                <p className='text-sm leading-relaxed text-muted-foreground'>{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. 底部收束行动区 */}
      <section className='mx-auto max-w-6xl px-5 py-14 sm:px-7 sm:py-18 lg:px-10'>
        <div className='flex flex-col justify-between gap-6 rounded-2xl border border-border bg-secondary/60 px-6 py-9 sm:flex-row sm:items-center sm:px-10 sm:py-11'>
          <div className='max-w-xl space-y-2'>
            <h2 className='text-xl font-bold tracking-[-0.02em] sm:text-2xl'>
              {user ? '继续管理你的健康档案与题库' : '建立你的个人与家庭工作台'}
            </h2>
            <p className='text-sm leading-relaxed text-muted-foreground'>
              {user
                ? '所有体检报告、复查提醒与已组试卷都会在账号下安全保存，也可切换至移动端视图随手查看。'
                : '注册账号即可开始录入家庭健康档案、追踪体检指标变化，或整理属于自己的题库与试卷。'}
            </p>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-3'>
            {user ? (
              <>
                <Button asChild size='lg'>
                  <Link to='/dashboard'>前往工作台</Link>
                </Button>
                <Button asChild variant='outline' size='lg'>
                  <Link to='/m'>移动端视图</Link>
                </Button>
              </>
            ) : (
              <>
                <Button asChild size='lg'>
                  <Link to='/sign-up'>创建账号</Link>
                </Button>
                <Button asChild variant='outline' size='lg'>
                  <Link to='/sign-in'>登录</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
