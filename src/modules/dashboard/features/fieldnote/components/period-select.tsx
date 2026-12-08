import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '~/shared/lib/utils'
import { periods, type PeriodId } from '../data'
import { easeTransition, focusRing } from '../tokens'

interface PeriodSelectProps {
  value: PeriodId
  onChange: (period: PeriodId) => void
}

export function PeriodSelect({ value, onChange }: PeriodSelectProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const current = periods.find((period) => period.id === value)

  useEffect(() => {
    if (!open) return
    const handlePointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className='relative'>
      <button
        type='button'
        aria-haspopup='listbox'
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center gap-2.5 rounded-md border border-[var(--fn-border)] bg-white px-3.5 py-[9px] text-sm font-semibold whitespace-nowrap hover:bg-[var(--fn-sidebar)]',
          easeTransition,
          focusRing
        )}
      >
        {current?.label}
        <ChevronDown
          className={cn('size-3 text-[var(--fn-faint)] transition-transform duration-200', open && 'rotate-180')}
          strokeWidth={2.5}
        />
      </button>
      {open && (
        <ul
          role='listbox'
          aria-label='Date range'
          className='absolute right-0 z-10 mt-1.5 min-w-full rounded-[10px] border border-[var(--fn-border)] bg-white p-1 shadow-[0_12px_24px_-12px_rgba(0,0,0,.18)]'
        >
          {periods.map((period) => {
            const selected = period.id === value
            return (
              <li key={period.id} role='option' aria-selected={selected}>
                <button
                  type='button'
                  onClick={() => {
                    onChange(period.id)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-4 rounded-md px-2.5 py-2 text-left text-sm whitespace-nowrap hover:bg-black/5',
                    selected ? 'font-bold' : 'font-medium text-[var(--fn-muted)]',
                    easeTransition,
                    focusRing
                  )}
                >
                  {period.label}
                  {selected && <Check className='size-3.5 text-[var(--fn-accent)]' />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
