import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'

export function AppHeader() {
  return (
    <Header fixed>
      <Search placeholder='搜索页面或功能' />
      <div className='ms-auto flex items-center gap-2'>
        <ThemeSwitch />
        <ConfigDrawer />
      </div>
    </Header>
  )
}
