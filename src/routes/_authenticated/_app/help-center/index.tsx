import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Activity, BookOpen, HelpCircle, Keyboard, Search, Settings, ShieldCheck } from 'lucide-react'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export const Route = createFileRoute('/_authenticated/_app/help-center/')({
  component: HelpCenterPage,
})

const QUICK_GUIDES = [
  {
    id: 'health',
    title: '健康档案与体检识别',
    description: '建立家人档案，上传 TXT/CSV 或接入 OCR 识别体检报告，查看多期趋势与异常指标。',
    to: '/health/reports' as const,
    actionLabel: '前往体检报告',
    icon: Activity,
  },
  {
    id: 'question-bank',
    title: '题库管理与组卷打印',
    description: '管理个人/公开题库，批量导入试题、编排试卷分节与分值，并直接打印或导出。',
    to: '/question-bank' as const,
    actionLabel: '前往题库中心',
    icon: BookOpen,
  },
  {
    id: 'settings',
    title: '个人资料与偏好设置',
    description: '维护显示名称、头像、界面语言、浅色/深色主题及邮件通知与侧边栏偏好。',
    to: '/settings' as const,
    actionLabel: '打开个人设置',
    icon: Settings,
  },
  {
    id: 'admin',
    title: '系统控制台与权限治理',
    description: '管理员可在此查看 24 小时请求吞吐、动态切换模块开关与管理 RBAC 角色权限。',
    to: '/admin/dashboard' as const,
    actionLabel: '进入系统控制台',
    icon: ShieldCheck,
  },
]

const FAQS = [
  {
    id: 'health-upload',
    category: '健康档案',
    question: '新建体检报告支持哪些导入方式？',
    answer:
      '支持直接粘贴文本、上传 .txt / .csv / .tsv / .md 文件并在本地读取解析；若在系统配置中设置了 health.ocr.endpoint，还可直接上传图片或 PDF 调用外部 OCR 接口提取文本。',
  },
  {
    id: 'health-trend',
    category: '健康档案',
    question: '为什么跨期比较中某些指标显示“单位不一致，不可直接比较”？',
    answer:
      '当同一人员在不同期次报告中同一指标的计量单位不同时，系统会标记为不可直接比较并跳过数值差值计算，避免误判趋势；可在报告详情页对误识别的单位进行手动修正。',
  },
  {
    id: 'preferences',
    category: '账号设置',
    question: '修改界面语言、通知偏好或侧边栏显示项后会持久化吗？',
    answer:
      '会。在设置页的「账号」「通知」「显示」中保存后，系统会将偏好写入用户偏好表，跨设备登录后仍会保留设置；外观主题保存在浏览器本地以便首屏无闪烁应用。',
  },
  {
    id: 'module-flags',
    category: '系统管理',
    question: '访问某个业务页面提示“模块未启用”如何处理？',
    answer:
      '管理员可在系统控制台「模块诊断」或「系统配置」中检查对应特性开关（如 module.health.enabled），启用并刷新运行时配置后即可恢复访问。',
  },
  {
    id: 'rbac-403',
    category: '权限排查',
    question: '遇到 401 或 403 错误该如何定位？',
    answer:
      '401 表示登录会话失效或未登录，重新登录即可；403 表示当前账号缺少对应角色或组织权限，请联系管理员在「RBAC 角色权限」或「成员管理」中核对授权。',
  },
]

function HelpCenterPage() {
  const [keyword, setKeyword] = useState('')
  const normalized = keyword.trim().toLowerCase()

  const filteredGuides = QUICK_GUIDES.filter(
    (item) =>
      !normalized ||
      item.title.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized)
  )

  const filteredFaqs = FAQS.filter(
    (item) =>
      !normalized ||
      item.category.toLowerCase().includes(normalized) ||
      item.question.toLowerCase().includes(normalized) ||
      item.answer.toLowerCase().includes(normalized)
  )

  return (
    <AppHeaderMain fixed>
      <div className='mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>帮助中心</h2>
          <p className='text-muted-foreground'>快速上手核心功能、快捷键与常见问题排查</p>
        </div>
        <div className='relative w-full sm:w-80'>
          <Search className='absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground' />
          <Input
            aria-label='搜索帮助内容'
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder='搜索指引或常见问题...'
            className='pl-8'
          />
        </div>
      </div>

      <div className='mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        {filteredGuides.map((guide) => {
          const Icon = guide.icon
          return (
            <Card key={guide.id} className='flex flex-col justify-between'>
              <CardHeader className='pb-3'>
                <div className='mb-2 flex h-9 w-9 items-center justify-center rounded-lg border bg-muted/50'>
                  <Icon className='h-4 w-4' />
                </div>
                <CardTitle className='text-base'>{guide.title}</CardTitle>
                <CardDescription className='text-xs leading-relaxed'>{guide.description}</CardDescription>
              </CardHeader>
              <CardContent className='pt-0'>
                <Button asChild variant='outline' size='sm' className='w-full'>
                  <Link to={guide.to}>{guide.actionLabel}</Link>
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className='grid gap-4 lg:grid-cols-3'>
        <Card className='lg:col-span-2'>
          <CardHeader>
            <CardTitle className='flex items-center text-base'>
              <HelpCircle className='mr-2 h-4 w-4' />
              常见问题
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            {filteredFaqs.length === 0 ? (
              <p className='py-6 text-center text-sm text-muted-foreground'>未找到匹配的帮助条目</p>
            ) : (
              filteredFaqs.map((faq) => (
                <div key={faq.id} className='rounded-lg border p-4'>
                  <div className='mb-1.5 flex items-center gap-2'>
                    <Badge variant='secondary'>{faq.category}</Badge>
                    <h3 className='text-sm font-semibold'>{faq.question}</h3>
                  </div>
                  <p className='text-sm leading-relaxed text-muted-foreground'>{faq.answer}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center text-base'>
              <Keyboard className='mr-2 h-4 w-4' />
              快捷键参考
            </CardTitle>
            <CardDescription>提升日常检索与页面切换效率</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3 text-sm'>
            <div className='flex items-center justify-between rounded-md border px-3 py-2'>
              <span>打开全局命令面板</span>
              <kbd className='rounded bg-muted px-2 py-0.5 font-mono text-xs'>Ctrl / ⌘ + K</kbd>
            </div>
            <div className='flex items-center justify-between rounded-md border px-3 py-2'>
              <span>切换侧边栏展开/收起</span>
              <kbd className='rounded bg-muted px-2 py-0.5 font-mono text-xs'>Ctrl / ⌘ + B</kbd>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppHeaderMain>
  )
}
