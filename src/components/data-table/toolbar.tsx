import React from 'react'
import { RefreshCw, X } from 'lucide-react'
import type { RowData } from '~/shared/lib/tanstack-table'
import { type Table } from '~/shared/lib/tanstack-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableFacetedFilter } from './faceted-filter'
import { DataTableViewOptions } from './view-options'

type DataTableToolbarProps<TData extends RowData> = {
  table: Table<TData>
  searchPlaceholder?: string
  searchKey?: string
  onReload?: () => void
  isReloading?: boolean
  showViewOptions?: boolean
  filters?: {
    columnId: string
    title: string
    options: {
      label: string
      value: string
      icon?: React.ComponentType<{ className?: string }>
    }[]
  }[]
  columnVisibility?: Record<string, boolean>
  onColumnVisibilityChange?: (visibility: Record<string, boolean>) => void
}

export function DataTableToolbar<TData extends RowData>({
  table,
  searchPlaceholder = '搜索...',
  searchKey,
  onReload,
  isReloading = false,
  showViewOptions = true,
  filters = [],
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.state.columnFilters.length > 0 || table.state.globalFilter

  return (
    <div className='flex flex-wrap items-center justify-between gap-2.5'>
      <div className='flex min-w-0 flex-1 flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:space-x-2'>
        {searchKey ? (
          <Input
            placeholder={searchPlaceholder}
            value={(table.getColumn(searchKey)?.getFilterValue() as string) ?? ''}
            onChange={(event) => table.getColumn(searchKey)?.setFilterValue(event.target.value)}
            className='h-8 w-full sm:w-[180px] lg:w-[250px]'
          />
        ) : (
          <Input
            placeholder={searchPlaceholder}
            value={table.state.globalFilter ?? ''}
            onChange={(event) => table.setGlobalFilter(event.target.value)}
            className='h-8 w-full sm:w-[180px] lg:w-[250px]'
          />
        )}
        <div className='flex flex-wrap gap-2'>
          {filters.map((filter) => {
            const column = table.getColumn(filter.columnId)
            if (!column) return null
            return (
              <DataTableFacetedFilter
                key={filter.columnId}
                column={column}
                title={filter.title}
                options={filter.options}
              />
            )
          })}
        </div>
        {isFiltered && (
          <Button
            variant='ghost'
            size='sm'
            onClick={() => {
              table.resetColumnFilters()
              table.setGlobalFilter('')
            }}
            className='h-8 px-2 lg:px-3'
          >
            重置
            <X className='ms-1.5 h-3.5 w-3.5' />
          </Button>
        )}
      </div>
      <div className='flex shrink-0 items-center gap-2 self-end sm:self-auto'>
        {onReload ? (
          <Button
            variant='outline'
            size='icon-sm'
            onClick={onReload}
            disabled={isReloading}
            aria-label='刷新'
            title='刷新'
          >
            <RefreshCw className={isReloading ? 'animate-spin' : undefined} />
          </Button>
        ) : null}
        {showViewOptions ? <DataTableViewOptions table={table} /> : null}
      </div>
    </div>
  )
}
