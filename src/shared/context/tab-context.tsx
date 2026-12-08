import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useLocation } from '@tanstack/react-router'
import { toast } from 'sonner'
import type { Tab, TabStateContextValue, TabActionContextValue, TabScope } from '@/shared/types/tab-types'
import { MAX_TABS } from '@/shared/types/tab-types'
import { dedupeTabs, getTabScope, getTitleForPath, normalizeTabPath } from './tab-utils'

const TabStateContext = createContext<TabStateContextValue | undefined>(undefined)
const TabActionContext = createContext<TabActionContextValue | undefined>(undefined)

const STORAGE_KEY = 'admin-tabs'

function getDefaultTabs(): Tab[] {
  return [
    {
      id: 'tab-dashboard-app',
      title: '控制台',
      path: '/dashboard',
      order: -1,
      closable: false,
      sortable: false,
      scope: 'APP',
      icon: undefined,
    },
    {
      id: 'tab-dashboard-admin',
      title: '系统概览',
      path: '/admin/dashboard',
      order: -1,
      closable: false,
      sortable: false,
      scope: 'ADMIN',
      icon: undefined,
    },
  ]
}

export function TabProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const navigate = useNavigate()
  const location = useLocation()
  type NavigateTo = Parameters<typeof navigate>[0]['to']

  const currentScope = useMemo((): TabScope => {
    return getTabScope(location.pathname)
  }, [location.pathname])

  const [tabs, setTabs] = useState<Tab[]>(() => getDefaultTabs())
  const isHydratedRef = useRef(false)
  const tabsRef = useRef(tabs)
  const pathnameRef = useRef(location.pathname)
  const scopeRef = useRef(currentScope)

  useEffect(() => {
    tabsRef.current = tabs
    pathnameRef.current = location.pathname
    scopeRef.current = currentScope
  }, [tabs, location.pathname, currentScope])

  const scopedTabs = useMemo(() => {
    return tabs.filter((t) => t.scope === currentScope)
  }, [tabs, currentScope])

  const activeTabId = useMemo(() => {
    const normalizedPath = normalizeTabPath(location.pathname)
    const matchingTab = scopedTabs.find((tab) => tab.path === normalizedPath)
    return matchingTab ? matchingTab.id : null
  }, [scopedTabs, location.pathname])

  const openTab = useCallback(
    (
      path: string | undefined,
      title: string,
      icon?: React.ElementType | string,
      options?: { skipNavigate?: boolean }
    ): boolean => {
      if (!path) return false

      const normalizedPath = normalizeTabPath(path)
      const targetScope = getTabScope(normalizedPath)
      const currentTabs = tabsRef.current
      const existingTab = currentTabs.find((tab) => tab.path === normalizedPath && tab.scope === targetScope)

      if (existingTab) {
        if (existingTab.title !== title || existingTab.icon !== icon) {
          setTabs((prev) =>
            dedupeTabs(
              prev.map((tab) =>
                tab.path === normalizedPath && tab.scope === targetScope ? { ...tab, title, icon } : tab
              )
            )
          )
        }
        if (!options?.skipNavigate && normalizeTabPath(pathnameRef.current) !== normalizedPath) {
          void navigate({ to: normalizedPath as NavigateTo })
        }
        return true
      }

      const targetScopedTabs = currentTabs.filter((tab) => tab.scope === targetScope)
      let evictedTab: Tab | undefined
      if (targetScopedTabs.length >= MAX_TABS) {
        const currentNormalized = normalizeTabPath(pathnameRef.current)
        evictedTab = targetScopedTabs.find((tab) => tab.closable !== false && tab.path !== currentNormalized)
        if (!evictedTab) {
          toast.warning(`已达到最大标签页数量限制 (${MAX_TABS})`)
          return false
        }
      }

      const newTab: Tab = {
        id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
        title,
        path: normalizedPath,
        icon,
        order: currentTabs.length,
        closable: true,
        sortable: true,
        scope: targetScope,
      }

      setTabs((prev) => {
        const filtered = evictedTab ? prev.filter((tab) => tab.id !== evictedTab.id) : prev
        if (filtered.some((tab) => tab.path === normalizedPath && tab.scope === targetScope)) {
          return dedupeTabs(filtered)
        }
        return dedupeTabs([...filtered, newTab])
      })

      if (evictedTab) {
        toast.info(`标签页已达上限，已自动关闭「${evictedTab.title}」`)
      }

      if (!options?.skipNavigate && normalizeTabPath(pathnameRef.current) !== normalizedPath) {
        void navigate({ to: normalizedPath as NavigateTo })
      }
      return true
    },
    [navigate]
  )

  // 自动同步当前路由对应的标签页
  useEffect(() => {
    const path = normalizeTabPath(location.pathname)
    const targetScope = getTabScope(path)
    if (targetScope !== currentScope) return

    const title = getTitleForPath(path)
    const existingTab = tabs.find((tab) => tab.path === path && tab.scope === targetScope)
    if (existingTab) {
      if (existingTab.title === title) return

      const frame = requestAnimationFrame(() => {
        setTabs((prev) =>
          dedupeTabs(prev.map((tab) => (tab.path === path && tab.scope === targetScope ? { ...tab, title } : tab)))
        )
      })
      return () => cancelAnimationFrame(frame)
    }

    const frame = requestAnimationFrame(() => {
      openTab(path, title, undefined, { skipNavigate: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.pathname, tabs, openTab, currentScope])

  // 客户端从 localStorage 恢复 tabs（避免 SSR hydration mismatch）
  useEffect(() => {
    let frame: number | null = null

    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (!stored) {
        isHydratedRef.current = true
        return
      }

      const parsed = JSON.parse(stored) as Tab[]
      const restored: Tab[] = parsed.map((tab) => ({ ...tab, icon: undefined }))
      const merged: Tab[] = [...restored]

      if (!merged.find((t) => t.path === '/dashboard' && t.scope === 'APP')) {
        merged.push(getDefaultTabs()[0]!)
      }
      if (!merged.find((t) => t.path === '/admin/dashboard' && t.scope === 'ADMIN')) {
        merged.push(getDefaultTabs()[1]!)
      }

      frame = requestAnimationFrame(() => {
        setTabs(dedupeTabs(merged))
        isHydratedRef.current = true
      })
    } catch {
      frame = requestAnimationFrame(() => {
        setTabs(getDefaultTabs())
        isHydratedRef.current = true
      })
    }

    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [])

  // 持久化 tabs 到 localStorage（仅在客户端恢复完成后写入）
  useEffect(() => {
    if (!isHydratedRef.current) return
    try {
      const tabsToSave = tabs.map(({ icon: _icon, ...rest }) => rest)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tabsToSave))
    } catch (error) {
      console.error('Failed to save tabs to localStorage:', error)
    }
  }, [tabs])

  const closeTab = useCallback(
    (tabId: string) => {
      const currentTabs = tabsRef.current
      const tabIndex = currentTabs.findIndex((tab) => tab.id === tabId)
      if (tabIndex === -1) return

      const closedTab = currentTabs[tabIndex]!
      if (closedTab.closable === false) return

      const newTabs = currentTabs.filter((tab) => tab.id !== tabId)
      setTabs(newTabs)

      if (normalizeTabPath(pathnameRef.current) === closedTab.path) {
        const scope = closedTab.scope
        const prevScopedTabs = currentTabs.filter((t) => t.scope === scope)
        const nextScopedTabs = newTabs.filter((t) => t.scope === scope)
        if (nextScopedTabs.length > 0) {
          const scopedTabIndex = prevScopedTabs.findIndex((t) => t.id === tabId)
          const nextTab = nextScopedTabs[scopedTabIndex] || nextScopedTabs[scopedTabIndex - 1] || nextScopedTabs[0]
          if (nextTab) {
            void navigate({ to: nextTab.path as NavigateTo })
          }
        }
      }
    },
    [navigate]
  )

  const activateTab = useCallback(
    (tabId: string) => {
      const tab = tabsRef.current.find((t) => t.id === tabId)
      if (tab && normalizeTabPath(pathnameRef.current) !== tab.path) {
        void navigate({ to: tab.path as NavigateTo })
      }
    },
    [navigate]
  )

  const closeOtherTabs = useCallback(
    (tabId: string) => {
      const currentTabs = tabsRef.current
      const targetTab = currentTabs.find((t) => t.id === tabId)
      if (!targetTab) return
      const targetScope = targetTab.scope

      const nextTabs = currentTabs.filter(
        (t) => t.scope !== targetScope || t.closable === false || t.id === tabId
      )
      setTabs(
        nextTabs.map((t, index) => (t.closable === false ? { ...t, order: -1 } : { ...t, order: index }))
      )

      const currentNormalized = normalizeTabPath(pathnameRef.current)
      if (!nextTabs.some((t) => t.scope === targetScope && t.path === currentNormalized)) {
        void navigate({ to: targetTab.path as NavigateTo })
      }
    },
    [navigate]
  )

  const closeTabsToRight = useCallback(
    (tabId: string) => {
      const currentTabs = tabsRef.current
      const targetTab = currentTabs.find((t) => t.id === tabId)
      if (!targetTab) return
      const targetScope = targetTab.scope
      const currentScoped = currentTabs.filter((t) => t.scope === targetScope)
      const scopedIndex = currentScoped.findIndex((t) => t.id === tabId)
      if (scopedIndex === -1) return

      const idsToClose = new Set(
        currentScoped.slice(scopedIndex + 1).filter((t) => t.closable !== false).map((t) => t.id)
      )
      if (idsToClose.size === 0) return

      const nextTabs = currentTabs.filter((t) => !idsToClose.has(t.id))
      setTabs(nextTabs)

      const currentNormalized = normalizeTabPath(pathnameRef.current)
      if (!nextTabs.some((t) => t.scope === targetScope && t.path === currentNormalized)) {
        void navigate({ to: targetTab.path as NavigateTo })
      }
    },
    [navigate]
  )

  const closeAllTabs = useCallback(() => {
    const scope = scopeRef.current
    const currentTabs = tabsRef.current
    const nextTabs = currentTabs.filter((t) => t.scope !== scope || t.closable === false)
    setTabs(nextTabs)
    const currentScopedDashboard = nextTabs.find((t) => t.scope === scope && t.closable === false)
    if (currentScopedDashboard && normalizeTabPath(pathnameRef.current) !== currentScopedDashboard.path) {
      void navigate({ to: currentScopedDashboard.path as NavigateTo })
    }
  }, [navigate])

  const reorderTabs = useCallback((startIndex: number, endIndex: number) => {
    if (startIndex === endIndex) return
    setTabs((prev) => {
      const scope = scopeRef.current
      const currentScoped = prev.filter((t) => t.scope === scope)
      const sourceTab = currentScoped[startIndex]
      const targetTab = currentScoped[endIndex]
      if (!sourceTab || !targetTab) return prev
      if (sourceTab.sortable === false || targetTab.sortable === false) {
        return prev
      }

      const reorderedScoped = Array.from(currentScoped)
      const [removed] = reorderedScoped.splice(startIndex, 1)
      if (!removed) return prev
      reorderedScoped.splice(endIndex, 0, removed)

      const updatedScoped = reorderedScoped.map((tab, index) =>
        tab.closable === false ? { ...tab, order: -1 } : { ...tab, order: index }
      )
      const otherScopeTabs = prev.filter((t) => t.scope !== scope)
      return dedupeTabs([...otherScopeTabs, ...updatedScoped])
    })
  }, [])

  const stateValue: TabStateContextValue = useMemo(
    () => ({
      tabs: scopedTabs,
      activeTabId,
      maxTabs: MAX_TABS,
    }),
    [scopedTabs, activeTabId]
  )

  const actionValue: TabActionContextValue = useMemo(
    () => ({
      openTab,
      closeTab,
      activateTab,
      closeOtherTabs,
      closeTabsToRight,
      closeAllTabs,
      reorderTabs,
    }),
    [openTab, closeTab, activateTab, closeOtherTabs, closeTabsToRight, closeAllTabs, reorderTabs]
  )

  return (
    <TabStateContext.Provider value={stateValue}>
      <TabActionContext.Provider value={actionValue}>{children}</TabActionContext.Provider>
    </TabStateContext.Provider>
  )
}

export function useTabState(): TabStateContextValue {
  const context = useContext(TabStateContext)
  if (context === undefined) {
    throw new Error('useTabState must be used within a TabProvider.')
  }
  return context
}

export function useTabActions(): TabActionContextValue {
  const context = useContext(TabActionContext)
  if (context === undefined) {
    throw new Error('useTabActions must be used within a TabProvider.')
  }
  return context
}

export function useTabs(): TabStateContextValue & TabActionContextValue {
  const state = useTabState()
  const actions = useTabActions()
  return { ...state, ...actions }
}

export function useTabsRequired(): TabStateContextValue & TabActionContextValue {
  return useTabs()
}
