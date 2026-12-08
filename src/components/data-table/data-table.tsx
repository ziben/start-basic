import React, { useMemo } from 'react'
import { cn } from '@/shared/lib/utils'
import { type Virtualizer } from '@tanstack/react-virtual'
import type { RowData } from '~/shared/lib/tanstack-table'
import { flexRender, type Table as TanstackTable, type Row as TanstackRow } from '~/shared/lib/tanstack-table'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export interface DataTableProps<TData extends RowData> {
  table: TanstackTable<TData>
  columnsLength: number
  isLoading?: boolean
  skeletonCount?: number
  emptyState?: React.ReactNode
  errorState?: React.ReactNode
  rowVirtualizer?: Virtualizer<HTMLDivElement, Element>
  containerRef?: React.RefObject<HTMLDivElement | null>
  containerClassName?: string
  tableClassName?: string
}

function DataTableRow<TData extends RowData>({ row }: { row: TanstackRow<TData> }) {
  return (
    <TableRow data-state={row.getIsSelected() && 'selected'} className='group/row'>
      {row.getVisibleCells().map((cell) => {
        const isAutoWidth = cell.column.id === 'actions'
        return (
          <TableCell
            key={cell.id}
            className={cn(
              'transition-colors group-hover/row:bg-muted/50 group-data-[state=selected]/row:bg-accent/50',
              cell.column.columnDef.meta?.className,
              cell.column.columnDef.meta?.tdClassName
            )}
            style={
              isAutoWidth
                ? { width: 'auto' }
                : cell.column.columnDef.enableResizing
                  ? { width: `var(--col-${cell.column.id}-size)` }
                  : undefined
            }
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>
        )
      })}
    </TableRow>
  )
}

export function DataTable<TData extends RowData>({
  table,
  columnsLength,
  isLoading,
  skeletonCount,
  emptyState,
  errorState,
  rowVirtualizer,
  containerRef,
  containerClassName,
  tableClassName,
}: DataTableProps<TData>) {
  const rows = table.getRowModel().rows
  const rawPageSize = skeletonCount ?? table.state.pagination.pageSize
  const skeletonRows = Math.min(Math.max(1, rawPageSize), 10)
  const visibleColumnCount = Math.max(1, table.getVisibleLeafColumns().length || columnsLength)

  const virtualRows = rowVirtualizer?.getVirtualItems()
  const paddingTop = virtualRows && virtualRows.length > 0 ? virtualRows[0]!.start : 0
  const paddingBottom =
    virtualRows && virtualRows.length > 0 && rowVirtualizer
      ? rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1]!.end
      : 0

  const flatHeaders = table.getFlatHeaders()
  const columnSizeSignature = flatHeaders.map((h) => `${h.column.id}:${h.getSize()}`).join('|')
  const columnCssVars = useMemo(
    () =>
      Object.fromEntries(
        flatHeaders.map((header) => [`--col-${header.column.id}-size`, `${header.column.getSize()}px`])
      ) as React.CSSProperties,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columnSizeSignature]
  )

  return (
    <div className={cn('relative flex min-h-0 flex-col rounded-[10px] border', containerClassName)}>
      <div ref={containerRef} className={cn('min-h-0 flex-1 overflow-auto', rowVirtualizer ? 'w-full' : '')}>
        <Table containerClassName='overflow-visible rounded-none border-0' className={tableClassName} style={columnCssVars}>
          <TableHeader className='sticky top-0 z-10 bg-muted/90 backdrop-blur-xs'>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className='hover:bg-transparent'>
                {headerGroup.headers.map((header) => {
                  const isAutoWidth = header.column.id === 'actions'
                  return (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      className={cn(
                        'relative select-none',
                        header.column.columnDef.meta?.className,
                        header.column.columnDef.meta?.thClassName
                      )}
                      style={
                        isAutoWidth
                          ? { width: 'auto' }
                          : header.column.getCanResize()
                            ? { width: `var(--col-${header.column.id}-size)` }
                            : undefined
                      }
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getCanResize() ? (
                        <button
                          type='button'
                          aria-label='调整列宽'
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={header.getResizeHandler()}
                          className={cn(
                            'absolute top-0 right-0 h-full w-1 cursor-col-resize touch-none border-0 bg-border p-0 opacity-0 transition-opacity select-none hover:opacity-100 focus-visible:opacity-100',
                            header.column.getIsResizing() && 'bg-primary opacity-100'
                          )}
                        />
                      ) : null}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {errorState ? (
              <TableRow>
                <TableCell colSpan={visibleColumnCount} className='h-24 text-center text-destructive'>
                  {errorState}
                </TableCell>
              </TableRow>
            ) : isLoading ? (
              Array.from({ length: skeletonRows }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  {Array.from({ length: visibleColumnCount }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className='h-4 w-full' />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows.length > 0 ? (
              <>
                {paddingTop > 0 ? (
                  <TableRow aria-hidden='true' className='border-0 hover:bg-transparent'>
                    <TableCell colSpan={visibleColumnCount} className='p-0' style={{ height: `${paddingTop}px` }} />
                  </TableRow>
                ) : null}

                {(virtualRows ? virtualRows.map((v) => rows[v.index]!) : rows).map((row) => (
                  <DataTableRow<TData> key={row.id} row={row} />
                ))}

                {paddingBottom > 0 ? (
                  <TableRow aria-hidden='true' className='border-0 hover:bg-transparent'>
                    <TableCell colSpan={visibleColumnCount} className='p-0' style={{ height: `${paddingBottom}px` }} />
                  </TableRow>
                ) : null}
              </>
            ) : (
              <TableRow>
                <TableCell colSpan={visibleColumnCount} className='h-24 text-center text-muted-foreground'>
                  {emptyState ?? '暂无数据'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
