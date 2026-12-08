import React, { useRef, useCallback, useEffect, useMemo, memo } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useTabActions, useTabState } from '@/shared/context/tab-context'
import { cn } from '@/shared/lib/utils'
import type { Tab } from '@/shared/types/tab-types'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  horizontalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { X, RefreshCcw, ArrowRightToLine, MinusCircle } from 'lucide-react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface SortableTabProps {
  tab: Tab
  isActive: boolean
  onActivate: (id: string) => void
  onClose: (id: string) => void
  onCloseOthers: (id: string) => void
  onCloseToRight: (id: string) => void
}

const SortableTab = memo(function SortableTab({
  tab,
  isActive,
  onActivate,
  onClose,
  onCloseOthers,
  onCloseToRight,
}: SortableTabProps) {
  const router = useRouter()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tab.id,
    disabled: tab.sortable === false,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const Icon = typeof tab.icon === 'string' ? null : tab.icon

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          className={cn('relative flex-shrink-0 outline-none select-none', isDragging && 'z-50')}
          {...(tab.sortable !== false ? attributes : {})}
          {...(tab.sortable !== false ? listeners : {})}
        >
          <TabsTrigger value={tab.id} asChild>
            <div
              data-state={isActive ? 'active' : 'inactive'}
              onClick={() => onActivate(tab.id)}
              onAuxClick={(e) => {
                if (e.button === 1 && tab.closable !== false) {
                  e.preventDefault()
                  onClose(tab.id)
                }
              }}
              className={cn(
                'group relative inline-flex h-7 max-w-[200px] min-w-[104px] items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ease-out',
                isActive
                  ? 'border border-border/70 bg-background text-foreground shadow-2xs dark:border-border/80 dark:bg-card'
                  : 'border border-transparent bg-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {Icon && (
                <Icon
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 transition-colors',
                    isActive ? 'text-foreground' : 'text-muted-foreground/70 group-hover:text-foreground'
                  )}
                />
              )}
              <span className='truncate'>{tab.title}</span>
              {tab.closable !== false && (
                <button
                  type='button'
                  aria-label={`关闭 ${tab.title}`}
                  className={cn(
                    'ml-auto shrink-0 rounded p-0.5 text-muted-foreground/60 transition-all duration-150 hover:bg-muted hover:text-foreground',
                    isActive ? 'opacity-80' : 'opacity-0 group-hover:opacity-100'
                  )}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    onClose(tab.id)
                  }}
                >
                  <X className='h-3 w-3' />
                </button>
              )}
            </div>
          </TabsTrigger>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className='w-48'>
        <ContextMenuItem
          onClick={() => {
            if (!isActive) onActivate(tab.id)
            void router.invalidate()
          }}
        >
          <RefreshCcw className='mr-2 h-4 w-4' />
          <span>刷新当前</span>
        </ContextMenuItem>
        <ContextMenuSeparator />
        {tab.closable !== false && (
          <ContextMenuItem onClick={() => onClose(tab.id)}>
            <X className='mr-2 h-4 w-4' />
            <span>关闭当前</span>
          </ContextMenuItem>
        )}
        <ContextMenuItem onClick={() => onCloseOthers(tab.id)}>
          <MinusCircle className='mr-2 h-4 w-4' />
          <span>关闭其他</span>
        </ContextMenuItem>
        <ContextMenuItem onClick={() => onCloseToRight(tab.id)}>
          <ArrowRightToLine className='mr-2 h-4 w-4' />
          <span>关闭右侧</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
})

export function TabBar(): React.ReactElement | null {
  const { tabs, activeTabId } = useTabState()
  const { activateTab, closeTab, closeOtherTabs, closeTabsToRight, reorderTabs } = useTabActions()
  const scrollRef = useRef<HTMLDivElement>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const tabIds = useMemo(() => tabs.map((tab) => tab.id), [tabs])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (over && active.id !== over.id) {
        const oldIndex = tabIds.indexOf(String(active.id))
        const newIndex = tabIds.indexOf(String(over.id))
        if (oldIndex !== -1 && newIndex !== -1) {
          reorderTabs(oldIndex, newIndex)
        }
      }
    },
    [tabIds, reorderTabs]
  )

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY !== 0) {
        e.preventDefault()
        el.scrollLeft += e.deltaY
      }
    }
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [tabs.length])

  if (tabs.length === 0) {
    return null
  }

  return (
    <div className='hidden border-b border-border/60 bg-background md:block'>
      <div className='flex h-11 items-center px-5 sm:px-7 lg:px-9'>
        <Tabs value={activeTabId || ''} className='w-full overflow-hidden'>
          <TabsList
            ref={scrollRef}
            className='no-scrollbar h-9 w-fit max-w-full justify-start gap-0.5 self-start overflow-x-auto rounded-lg border-0 bg-secondary/80 p-1'
          >
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={tabIds} strategy={horizontalListSortingStrategy}>
                {tabs.map((tab) => (
                  <SortableTab
                    key={tab.id}
                    tab={tab}
                    isActive={tab.id === activeTabId}
                    onActivate={activateTab}
                    onClose={closeTab}
                    onCloseOthers={closeOtherTabs}
                    onCloseToRight={closeTabsToRight}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </TabsList>
        </Tabs>
      </div>
    </div>
  )
}
