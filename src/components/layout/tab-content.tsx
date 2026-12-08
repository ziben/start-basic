import { Outlet } from '@tanstack/react-router'
import { useTabState } from '@/shared/context/tab-context'

export function TabContent() {
  const { tabs } = useTabState()

  if (!tabs || tabs.length === 0) {
    return (
      <div className='flex h-full items-center justify-center'>
        <div className='text-center'>
          <h2 className='text-2xl font-semibold text-muted-foreground'>欢迎</h2>
          <p className='mt-2 text-sm text-muted-foreground'>请从左侧菜单选择一个页面开始</p>
        </div>
      </div>
    )
  }

  return (
    <div className='relative flex min-h-full flex-col'>
      <Outlet />
    </div>
  )
}
