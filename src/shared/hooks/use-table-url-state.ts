import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ColumnFiltersState, OnChangeFn, PaginationState } from '~/shared/lib/tanstack-table'

export type SearchRecord = Record<string, unknown>

export type NavigateOptions = {
  search?: SearchRecord | ((prev: SearchRecord) => SearchRecord)
  replace?: boolean
}

export type NavigateFn = (opts: NavigateOptions) => void

export function toTableNavigate<TSearch extends SearchRecord>(
  navigate: (opts: { search?: TSearch | ((prev: TSearch) => TSearch); replace?: boolean }) => unknown
): NavigateFn {
  return ({ search, replace }) => {
    void navigate({
      replace,
      search:
        typeof search === 'function' ? (prev: TSearch) => search(prev) as TSearch : (search as TSearch | undefined),
    })
  }
}

export type UseTableUrlStateParams = {
  search: SearchRecord
  navigate: NavigateFn
  pagination?: {
    pageKey?: string
    pageSizeKey?: string
    defaultPage?: number
    defaultPageSize?: number
  }
  globalFilter?: {
    enabled?: boolean
    key?: string
    trim?: boolean
    debounceMs?: number
  }
  columnFilters?: Array<
    | {
        columnId: string
        searchKey: string
        type?: 'string'
        serialize?: (value: unknown) => unknown
        deserialize?: (value: unknown) => unknown
      }
    | {
        columnId: string
        searchKey: string
        type: 'array'
        serialize?: (value: unknown) => unknown
        deserialize?: (value: unknown) => unknown
      }
  >
}

type UseTableUrlStateReturn = {
  globalFilter?: string
  onGlobalFilterChange?: OnChangeFn<string>
  columnFilters: ColumnFiltersState
  onColumnFiltersChange: OnChangeFn<ColumnFiltersState>
  pagination: PaginationState
  onPaginationChange: OnChangeFn<PaginationState>
  ensurePageInRange: (pageCount: number, opts?: { resetTo?: 'first' | 'last' }) => void
}

function buildColumnFiltersFromSearch(
  search: SearchRecord,
  columnFiltersCfg: NonNullable<UseTableUrlStateParams['columnFilters']>
): ColumnFiltersState {
  const collected: ColumnFiltersState = []
  for (const cfg of columnFiltersCfg) {
    const raw = search[cfg.searchKey]
    const deserialize = cfg.deserialize ?? ((v: unknown) => v)
    if (cfg.type === 'string') {
      const value = (deserialize(raw) as string) ?? ''
      if (typeof value === 'string' && value.trim() !== '') {
        collected.push({ id: cfg.columnId, value })
      }
    } else {
      const value = (deserialize(raw) as unknown[]) ?? []
      if (Array.isArray(value) && value.length > 0) {
        collected.push({ id: cfg.columnId, value })
      }
    }
  }
  return collected
}

export function useTableUrlState(params: UseTableUrlStateParams): UseTableUrlStateReturn {
  const {
    search,
    navigate,
    pagination: paginationCfg,
    globalFilter: globalFilterCfg,
    columnFilters: columnFiltersCfg = [],
  } = params

  const pageKey = paginationCfg?.pageKey ?? 'page'
  const pageSizeKey = paginationCfg?.pageSizeKey ?? 'pageSize'
  const defaultPage = paginationCfg?.defaultPage ?? 1
  const defaultPageSize = paginationCfg?.defaultPageSize ?? 10

  const globalFilterKey = globalFilterCfg?.key ?? 'filter'
  const globalFilterEnabled = globalFilterCfg?.enabled ?? true
  const trimGlobal = globalFilterCfg?.trim ?? true
  const debounceMs = globalFilterCfg?.debounceMs ?? 250

  const initialColumnFilters = useMemo(
    () => buildColumnFiltersFromSearch(search, columnFiltersCfg),
    [columnFiltersCfg, search]
  )

  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(initialColumnFilters)
  const searchColumnFilterSignature = JSON.stringify(initialColumnFilters)
  const [prevColumnFilterSignature, setPrevColumnFilterSignature] = useState(searchColumnFilterSignature)
  if (prevColumnFilterSignature !== searchColumnFilterSignature) {
    setPrevColumnFilterSignature(searchColumnFilterSignature)
    setColumnFilters(initialColumnFilters)
  }

  const pagination: PaginationState = useMemo(() => {
    const rawPage = search[pageKey]
    const rawPageSize = search[pageSizeKey]
    const pageNum = typeof rawPage === 'number' ? rawPage : defaultPage
    const pageSizeNum = typeof rawPageSize === 'number' ? rawPageSize : defaultPageSize
    return { pageIndex: Math.max(0, pageNum - 1), pageSize: pageSizeNum }
  }, [search, pageKey, pageSizeKey, defaultPage, defaultPageSize])

  const onPaginationChange: OnChangeFn<PaginationState> = useCallback(
    (updater) => {
      const next = typeof updater === 'function' ? updater(pagination) : updater
      const nextPage = next.pageIndex + 1
      const nextPageSize = next.pageSize
      navigate({
        search: (prev: SearchRecord) => ({
          ...prev,
          [pageKey]: nextPage <= defaultPage ? undefined : nextPage,
          [pageSizeKey]: nextPageSize === defaultPageSize ? undefined : nextPageSize,
        }),
      })
    },
    [pagination, navigate, pageKey, pageSizeKey, defaultPage, defaultPageSize]
  )

  const searchGlobalValue = useMemo(() => {
    if (!globalFilterEnabled) return undefined
    const raw = search[globalFilterKey]
    return typeof raw === 'string' ? raw : ''
  }, [globalFilterEnabled, search, globalFilterKey])

  const [globalFilter, setGlobalFilter] = useState<string | undefined>(searchGlobalValue)
  const [prevSearchGlobalValue, setPrevSearchGlobalValue] = useState<string | undefined>(searchGlobalValue)
  const [pendingUrlSync, setPendingUrlSync] = useState<string | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  if (prevSearchGlobalValue !== searchGlobalValue) {
    setPrevSearchGlobalValue(searchGlobalValue)
    if (pendingUrlSync !== null && searchGlobalValue === pendingUrlSync) {
      setPendingUrlSync(null)
    } else {
      setPendingUrlSync(null)
      if (globalFilterEnabled) {
        setGlobalFilter(searchGlobalValue)
      }
    }
  }

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  const onGlobalFilterChange: OnChangeFn<string> | undefined = globalFilterEnabled
    ? (updater) => {
        const next = typeof updater === 'function' ? updater(globalFilter ?? '') : updater
        setGlobalFilter(next)

        const normalizedForUrl = trimGlobal ? next.trim() : next
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current)
        }

        const commitUrl = () => {
          setPendingUrlSync(normalizedForUrl)
          navigate({
            replace: true,
            search: (prev: SearchRecord) => ({
              ...prev,
              [pageKey]: undefined,
              [globalFilterKey]: normalizedForUrl ? normalizedForUrl : undefined,
            }),
          })
        }

        if (debounceMs <= 0 || next === '') {
          commitUrl()
        } else {
          debounceTimerRef.current = setTimeout(commitUrl, debounceMs)
        }
      }
    : undefined

  const onColumnFiltersChange: OnChangeFn<ColumnFiltersState> = (updater) => {
    const next = typeof updater === 'function' ? updater(columnFilters) : updater
    setColumnFilters(next)

    const patch: Record<string, unknown> = {}

    for (const cfg of columnFiltersCfg) {
      const found = next.find((f) => f.id === cfg.columnId)
      const serialize = cfg.serialize ?? ((v: unknown) => v)
      if (cfg.type === 'string') {
        const value = typeof found?.value === 'string' ? (found.value as string) : ''
        patch[cfg.searchKey] = value.trim() !== '' ? serialize(value) : undefined
      } else {
        const value = Array.isArray(found?.value) ? (found.value as unknown[]) : []
        patch[cfg.searchKey] = value.length > 0 ? serialize(value) : undefined
      }
    }

    navigate({
      replace: true,
      search: (prev: SearchRecord) => ({
        ...prev,
        [pageKey]: undefined,
        ...patch,
      }),
    })
  }

  const ensurePageInRange = (pageCount: number, opts: { resetTo?: 'first' | 'last' } = { resetTo: 'first' }) => {
    const currentPage = search[pageKey]
    const pageNum = typeof currentPage === 'number' ? currentPage : defaultPage
    if (pageCount > 0 && pageNum > pageCount) {
      navigate({
        replace: true,
        search: (prev: SearchRecord) => ({
          ...prev,
          [pageKey]: opts.resetTo === 'last' ? pageCount : undefined,
        }),
      })
    }
  }

  return {
    globalFilter: globalFilterEnabled ? (globalFilter ?? '') : undefined,
    onGlobalFilterChange,
    columnFilters,
    onColumnFiltersChange,
    pagination,
    onPaginationChange,
    ensurePageInRange,
  }
}
