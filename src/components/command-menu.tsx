import React from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, ChevronRight, Laptop, Loader2, Moon, Sun, User, Building } from 'lucide-react'
import { globalSearchFn } from '~/modules/admin/shared/sidebar/search-api.fn'
import { useSidebar } from '~/modules/admin/shared/sidebar'
import { iconResolver } from '@/shared/utils/icon-resolver'
import { useAuth } from '@/shared/context/auth-context'
import { useSearch } from '@/shared/context/search-provider'
import { useTheme } from '@/shared/context/theme-provider'
import { useTabState } from '@/shared/context/tab-context'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import type { NavCollapsible, NavGroup, NavLink, NavItem } from '@/components/layout/types'
import { ScrollArea } from './ui/scroll-area'

type GlobalSearchUser = {
  id: string
  name: string | null
  email: string
}

type GlobalSearchOrg = {
  id: string
  name: string
  slug: string | null
}

export function CommandMenu() {
  const navigate = useNavigate()
  const { setTheme } = useTheme()
  const { open, setOpen } = useSearch()
  const { user } = useAuth()

  const isAdmin = React.useMemo(() => {
    const roles = (user?.role ?? '')
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean)
    return roles.includes('admin') || roles.includes('superadmin')
  }, [user?.role])

  const [search, setSearch] = React.useState('')
  const [isSearching, setIsSearching] = React.useState(false)
  const [searchResults, setSearchResults] = React.useState<{
    users: GlobalSearchUser[]
    orgs: GlobalSearchOrg[]
  }>({ users: [], orgs: [] })
  const requestIdRef = React.useRef(0)

  React.useEffect(() => {
    const keyword = search.trim()
    if (!open || !isAdmin || keyword.length < 2) {
      return
    }

    const requestId = ++requestIdRef.current
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const results = await globalSearchFn({ data: keyword })
        if (requestId === requestIdRef.current) {
          setSearchResults(results)
        }
      } catch {
        if (requestId === requestIdRef.current) {
          setSearchResults({ users: [], orgs: [] })
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setIsSearching(false)
        }
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      setIsSearching(false)
    }
  }, [search, open, isAdmin])

  const runCommand = React.useCallback(
    (command: () => unknown) => {
      setOpen(false)
      setSearch('')
      command()
    },
    [setOpen]
  )

  const { data: appSidebar } = useSidebar(iconResolver, 'APP', { enabled: open })
  const { data: adminSidebar } = useSidebar(iconResolver, 'ADMIN', { enabled: open && isAdmin })

  const { tabs } = useTabState()

  const navGroups = React.useMemo(() => {
    const groups: NavGroup[] = []

    if (tabs.length > 0) {
      groups.push({
        title: '已打开标签',
        items: tabs.map((tab) => ({
          title: tab.title,
          url: tab.path,
          icon: tab.icon || ArrowRight,
        })),
      })
    }

    const addGroups = (sourceGroups: NavGroup[]) => {
      sourceGroups.forEach((sourceGroup) => {
        const existingGroup = groups.find((g) => g.title === sourceGroup.title)
        if (existingGroup) {
          sourceGroup.items.forEach((item) => {
            const itemKey = 'url' in item ? item.url : item.title
            const exists = existingGroup.items.some((i) => ('url' in i ? i.url === itemKey : i.title === itemKey))
            if (!exists) {
              existingGroup.items.push(item)
            }
          })
        } else {
          groups.push({ ...sourceGroup, items: [...sourceGroup.items] })
        }
      })
    }

    if (appSidebar) addGroups(appSidebar.navGroups)
    if (isAdmin && adminSidebar) addGroups(adminSidebar.navGroups)

    return groups
  }, [appSidebar, adminSidebar, isAdmin, tabs])

  const isNavLink = (item: NavItem): item is NavLink => 'url' in item
  const displayedSearchResults =
    !isAdmin || search.trim().length < 2 ? { users: [], orgs: [] } : searchResults

  return (
    <CommandDialog modal open={open} onOpenChange={setOpen}>
      <CommandInput placeholder='搜索页面、功能或命令...' value={search} onValueChange={setSearch} />
      <CommandList>
        <ScrollArea type='hover' className='h-72 pe-1'>
          {isSearching ? (
            <div className='flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground'>
              <Loader2 className='size-3.5 animate-spin' />
              正在检索...
            </div>
          ) : (
            <CommandEmpty>未找到匹配结果</CommandEmpty>
          )}
          {navGroups.map((group: NavGroup) => (
            <CommandGroup key={group.title} heading={group.title}>
              {group.items.map((navItem: NavItem, i: number) => {
                if (isNavLink(navItem) && navItem.url)
                  return (
                    <CommandItem
                      key={`${navItem.url}-${i}`}
                      value={`${group.title} ${navItem.title} ${navItem.url}`}
                      onSelect={() => {
                        runCommand(() => navigate({ to: navItem.url as never }))
                      }}
                    >
                      <div className='flex size-4 items-center justify-center'>
                        <ArrowRight className='size-2 text-muted-foreground/80' />
                      </div>
                      {navItem.title}
                    </CommandItem>
                  )

                return (navItem as NavCollapsible).items?.map((subItem, idx) => (
                  <CommandItem
                    key={`${navItem.title}-${subItem.url}-${idx}`}
                    value={`${group.title} ${navItem.title} ${subItem.title} ${subItem.url}`}
                    onSelect={() => {
                      runCommand(() => navigate({ to: subItem.url as never }))
                    }}
                  >
                    <div className='flex size-4 items-center justify-center'>
                      <ArrowRight className='size-2 text-muted-foreground/80' />
                    </div>
                    {navItem.title} <ChevronRight className='mx-1 h-3 w-3' /> {subItem.title}
                  </CommandItem>
                ))
              })}
            </CommandGroup>
          ))}

          {displayedSearchResults.users.length > 0 && (
            <CommandGroup heading='用户'>
              {displayedSearchResults.users.map((u) => (
                <CommandItem
                  key={u.id}
                  value={`user ${u.name ?? ''} ${u.email}`}
                  onSelect={() => {
                    runCommand(() =>
                      navigate({
                        to: '/admin/users',
                        search: (prev) => ({ ...prev, filter: u.id }),
                      })
                    )
                  }}
                >
                  <User className='size-4' />
                  <div className='flex flex-col'>
                    <span>{u.name}</span>
                    <span className='text-xs text-muted-foreground'>{u.email}</span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {displayedSearchResults.orgs.length > 0 && (
            <CommandGroup heading='组织'>
              {displayedSearchResults.orgs.map((org) => (
                <CommandItem
                  key={org.id}
                  value={`org ${org.name} ${org.slug ?? ''}`}
                  onSelect={() => {
                    runCommand(() =>
                      navigate({
                        to: '/admin/organizations',
                        search: (prev) => ({ ...prev, filter: org.id }),
                      })
                    )
                  }}
                >
                  <Building className='size-4' />
                  <div className='flex flex-col'>
                    <span>{org.name}</span>
                    <span className='text-xs text-muted-foreground'>{org.slug}</span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          <CommandSeparator />
          <CommandGroup heading='外观主题'>
            <CommandItem onSelect={() => runCommand(() => setTheme('light'))}>
              <Sun /> <span>浅色</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => setTheme('dark'))}>
              <Moon className='scale-90' />
              <span>深色</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => setTheme('system'))}>
              <Laptop />
              <span>跟随系统</span>
            </CommandItem>
          </CommandGroup>
        </ScrollArea>
      </CommandList>
    </CommandDialog>
  )
}
