import type { ReactElement } from 'react'
import { z } from 'zod'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

const moduleDisabledSearchSchema = z.object({
  module: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/(errors)/module-disabled')({
  validateSearch: moduleDisabledSearchSchema,
  component: ModuleDisabledPage,
})

function ModuleDisabledPage(): ReactElement {
  const { module } = Route.useSearch()
  const navigate = useNavigate()
  const { history } = useRouter()

  return (
    <div className='h-svh'>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center'>
        <h1 className='text-[7rem] leading-tight font-bold'>403</h1>
        <span className='font-medium'>模块未启用</span>
        <p className='text-muted-foreground'>
          {module ? `功能模块“${module}”当前已禁用，请联系管理员启用后再试。` : '当前功能模块已禁用，请联系管理员启用后再试。'}
        </p>
        <div className='mt-6 flex gap-4'>
          <Button variant='outline' onClick={() => history.go(-1)}>
            返回上一页
          </Button>
          <Button onClick={() => navigate({ to: '/' })}>返回首页</Button>
        </div>
      </div>
    </div>
  )
}
