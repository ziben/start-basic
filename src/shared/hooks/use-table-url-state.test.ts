import { renderHook, act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTableUrlState, type NavigateFn } from './use-table-url-state'

afterEach(() => {
  vi.useRealTimers()
})

describe('useTableUrlState', () => {
  it('derives initial pagination/globalFilter/columnFilters from search', () => {
    const navigate: NavigateFn = vi.fn()
    const { result } = renderHook(() =>
      useTableUrlState({
        search: { page: 3, pageSize: 20, filter: 'abc', title: 'hello' },
        navigate,
        pagination: { defaultPage: 1, defaultPageSize: 10 },
        globalFilter: { enabled: true, key: 'filter' },
        columnFilters: [{ columnId: 'title', searchKey: 'title', type: 'string' }],
      })
    )

    expect(result.current.pagination).toEqual({ pageIndex: 2, pageSize: 20 })
    expect(result.current.globalFilter).toBe('abc')
    expect(result.current.columnFilters).toEqual([{ id: 'title', value: 'hello' }])
  })

  it('onPaginationChange updates search via navigate', () => {
    const navigate: NavigateFn = vi.fn()
    const { result } = renderHook(() =>
      useTableUrlState({
        search: { page: 2, pageSize: 20 },
        navigate,
        pagination: { defaultPage: 1, defaultPageSize: 10 },
      })
    )

    act(() => {
      result.current.onPaginationChange({ pageIndex: 0, pageSize: 20 })
    })

    expect(navigate).toHaveBeenCalledTimes(1)
    const call = (navigate as unknown as { mock: { calls: Array<Array<{ search: (p: Record<string, unknown>) => Record<string, unknown> }>> } }).mock.calls[0]![0]!
    expect(typeof call.search).toBe('function')
    const patched = call.search({ page: 2, pageSize: 20 })
    expect(patched.page).toBeUndefined()
    expect(patched.pageSize).toBe(20)
  })

  it('preserves spaces in controlled input while debouncing trimmed URL sync with replace:true', () => {
    vi.useFakeTimers()
    const navigate: NavigateFn = vi.fn()
    const { result } = renderHook(() =>
      useTableUrlState({
        search: { page: 2, pageSize: 10, filter: '' },
        navigate,
        pagination: { defaultPage: 1, defaultPageSize: 10 },
        globalFilter: { enabled: true, key: 'filter', trim: true },
      })
    )

    act(() => {
      result.current.onGlobalFilterChange?.('John ')
    })

    // 受控输入保留末尾空格，允许输入多词查询
    expect(result.current.globalFilter).toBe('John ')
    expect(navigate).not.toHaveBeenCalled()

    act(() => {
      result.current.onGlobalFilterChange?.('John Doe  ')
    })

    act(() => {
      vi.advanceTimersByTime(300)
    })

    expect(navigate).toHaveBeenCalledTimes(1)
    const call = (navigate as unknown as { mock: { calls: Array<Array<{ replace?: boolean; search: (p: Record<string, unknown>) => Record<string, unknown> }>> } }).mock.calls[0]![0]!
    expect(call.replace).toBe(true)
    const patched = call.search({ page: 2, pageSize: 10, filter: '' })
    expect(patched.page).toBeUndefined()
    expect(patched.filter).toBe('John Doe')
  })

  it('syncs external search changes back to globalFilter', () => {
    const navigate: NavigateFn = vi.fn()
    const { result, rerender } = renderHook(
      ({ search }: { search: Record<string, unknown> }) =>
        useTableUrlState({
          search,
          navigate,
          globalFilter: { enabled: true, key: 'filter' },
        }),
      { initialProps: { search: { filter: 'first' } } }
    )

    expect(result.current.globalFilter).toBe('first')
    rerender({ search: { filter: 'second' } })
    expect(result.current.globalFilter).toBe('second')
  })

  it('ensurePageInRange resets to first page by default', () => {
    const navigate: NavigateFn = vi.fn()
    const { result } = renderHook(() =>
      useTableUrlState({
        search: { page: 10 },
        navigate,
        pagination: { defaultPage: 1, defaultPageSize: 10 },
      })
    )

    act(() => {
      result.current.ensurePageInRange(3)
    })

    const call = (navigate as unknown as { mock: { calls: Array<Array<{ replace?: boolean; search: (p: Record<string, unknown>) => Record<string, unknown> }>> } }).mock.calls[0]![0]!
    expect(call.replace).toBe(true)
    const patched = call.search({ page: 10 })
    expect(patched.page).toBeUndefined()
  })
})
