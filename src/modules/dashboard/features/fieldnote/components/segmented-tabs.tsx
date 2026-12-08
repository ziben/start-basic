import { cn } from '~/shared/lib/utils'
import { analyticsTabs, type TabId } from '../data'
import { easeTransition, focusRing } from '../tokens'

interface SegmentedTabsProps {
  value: TabId
  onChange: (tab: TabId) => void
}

export function SegmentedTabs({ value, onChange }: SegmentedTabsProps) {
  return (
    <div className='-mx-5 mb-[26px] overflow-x-auto px-5 min-[901px]:mx-0 min-[901px]:px-0'>
      <div
        role='tablist'
        aria-label='Analytics sections'
        className='inline-flex gap-0.5 rounded-[10px] border border-[var(--fn-border)] bg-[var(--fn-subtle)] p-1'
      >
        {analyticsTabs.map((tab) => {
          const active = tab.id === value
          return (
            <button
              key={tab.id}
              type='button'
              role='tab'
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                'rounded-[7px] px-4 py-2 text-[14.5px] font-semibold whitespace-nowrap',
                easeTransition,
                focusRing,
                active
                  ? 'bg-white text-[var(--fn-text)] shadow-[0_1px_2px_rgba(0,0,0,.06)]'
                  : 'text-[var(--fn-muted)] hover:text-[var(--fn-text)]'
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
