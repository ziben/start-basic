import { ChartPie } from 'lucide-react'

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className='flex flex-col items-center rounded-2xl border border-dashed border-[var(--fn-border)] px-6 py-16 text-center'>
      <span className='mb-4 flex size-12 items-center justify-center rounded-full bg-[var(--fn-chip)] text-[var(--fn-accent)]'>
        <ChartPie className='size-6' />
      </span>
      <h3 className='m-0 text-[17px] font-extrabold'>{title}</h3>
      <p className='mt-1.5 mb-0 max-w-[360px] text-[14.5px] text-[var(--fn-muted)]'>{body}</p>
    </div>
  )
}
