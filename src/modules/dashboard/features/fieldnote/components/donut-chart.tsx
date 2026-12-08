import { sourceColors, type SourceRow } from '../data'

const CIRCUMFERENCE = 2 * Math.PI * 15.5
const GAP = 1

export function DonutChart({ sources, total }: { sources: SourceRow[]; total: number }) {
  const segments = sources.reduce<Array<{ key: SourceRow['key']; dash: number; offset: number }>>((items, source) => {
    const previous = items.at(-1)
    const offset = previous ? previous.offset + previous.dash + GAP : 0
    const length = (source.members / total) * CIRCUMFERENCE
    return [...items, { key: source.key, dash: Math.max(length - GAP, 0), offset }]
  }, [])

  return (
    <div className='relative size-[240px] shrink-0 min-[901px]:size-[260px]'>
      <svg viewBox='0 0 36 36' className='size-full -rotate-90' aria-hidden='true'>
        <circle cx='18' cy='18' r='15.5' fill='none' stroke='var(--fn-track)' strokeWidth='5' />
        {segments.map((segment) => (
          <circle
            key={segment.key}
            cx='18'
            cy='18'
            r='15.5'
            fill='none'
            stroke={sourceColors[segment.key]}
            strokeWidth='5'
            strokeLinecap='round'
            strokeDasharray={`${segment.dash} ${CIRCUMFERENCE - segment.dash}`}
            strokeDashoffset={-segment.offset}
            className='transition-[stroke-dasharray,stroke-dashoffset] duration-500 ease-[var(--fn-ease)]'
          />
        ))}
      </svg>
      <div className='absolute inset-0 flex flex-col items-center justify-center'>
        <div className='text-[40px] leading-none font-extrabold'>{total}</div>
        <div className='mt-1.5 text-[15px] text-[var(--fn-muted)]'>People</div>
      </div>
    </div>
  )
}
