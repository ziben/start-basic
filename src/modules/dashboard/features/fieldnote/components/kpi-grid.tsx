import { ArrowUp } from 'lucide-react'
import { cn } from '~/shared/lib/utils'
import type { KpiItem } from '../data'

export function KpiGrid({ items }: { items: KpiItem[] }) {
  return (
    <div className='mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3'>
      {items.map((item) => (
        <div key={item.label} className='rounded-[10px] border border-[var(--fn-border)] bg-white px-5 pt-[18px] pb-5'>
          <div className='mb-2.5 text-xs font-bold tracking-[.06em] text-[var(--fn-faint)] uppercase'>{item.label}</div>
          <div className='text-[32px] leading-none font-extrabold tracking-[-0.01em]'>{item.value}</div>
          <div
            className={cn(
              'mt-2.5 inline-flex items-center gap-[5px] text-[13px] font-semibold',
              item.trend === 'up' ? 'text-[var(--fn-success)]' : 'text-[var(--fn-muted)]'
            )}
          >
            {item.trend === 'up' && <ArrowUp className='size-3' strokeWidth={2.5} />}
            {item.detail}
          </div>
        </div>
      ))}
    </div>
  )
}
