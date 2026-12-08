import { sourceColors, type PeriodData } from '../data'
import { DonutChart } from './donut-chart'

function percent(value: number, total: number) {
  return `${((value / total) * 100).toFixed(1)}%`
}

function Swatch({ color }: { color: string }) {
  return <span className='size-[9px] shrink-0 rounded-[2px]' style={{ background: color }} />
}

export function SourceBreakdown({ data }: { data: PeriodData }) {
  const total = data.sources.reduce((sum, source) => sum + source.members, 0)

  return (
    <div>
      <div className='grid grid-cols-1 justify-items-center gap-6 rounded-t-2xl border border-b-0 border-[var(--fn-border)] p-6 min-[901px]:grid-cols-[auto_1fr] min-[901px]:items-center min-[901px]:justify-items-stretch min-[901px]:gap-[clamp(24px,4vw,72px)] min-[901px]:px-10 min-[901px]:py-9'>
        <DonutChart sources={data.sources} total={total} />
        <div className='flex w-full min-w-0 flex-col'>
          {data.sources.map((source) => (
            <div
              key={source.key}
              className='flex items-center gap-3 border-[var(--fn-border)] px-0.5 py-3.5 [&+&]:border-t'
            >
              <Swatch color={sourceColors[source.key]} />
              <span className='min-w-0 flex-1 text-[14.5px] font-semibold'>{source.name}</span>
              <span className='text-[14.5px] font-bold'>{source.members}</span>
              <span className='min-w-[52px] rounded-full bg-[var(--fn-subtle)] px-[9px] py-[3px] text-center text-[12.5px] font-bold text-[var(--fn-muted)]'>
                {percent(source.members, total)}
              </span>
            </div>
          ))}
          {data.note && (
            <p className='mt-[18px] mb-0 rounded-md bg-[var(--fn-chip)] px-3.5 py-3 text-[13.5px] leading-[1.45] text-[var(--fn-muted)]'>
              <strong className='text-[var(--fn-text)]'>{data.note.title}</strong> {data.note.body}
            </p>
          )}
        </div>
      </div>

      <div className='overflow-x-auto rounded-b-2xl border border-t-0 border-[var(--fn-border)]'>
        <table className='w-full border-collapse'>
          <thead>
            <tr className='bg-[var(--fn-thead)]'>
              {['Source', 'People', 'Share'].map((heading, index) => (
                <th
                  key={heading}
                  scope='col'
                  className={`border-t border-[var(--fn-border)] p-3 text-[13px] font-bold text-[var(--fn-muted)] min-[901px]:px-5 min-[901px]:py-3.5 ${index ? 'text-right' : 'text-left'}`}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.sources.map((source) => (
              <tr
                key={source.key}
                className='text-[14.5px] transition-colors duration-200 ease-[var(--fn-ease)] hover:bg-[var(--fn-sidebar)]'
              >
                <td className='border-t border-[var(--fn-border)] p-3 min-[901px]:px-5 min-[901px]:py-4'>
                  <div className='flex items-center gap-2.5'>
                    <Swatch color={sourceColors[source.key]} />
                    {source.name}
                  </div>
                </td>
                <td className='border-t border-[var(--fn-border)] p-3 text-right min-[901px]:px-5 min-[901px]:py-4'>
                  {source.members}
                </td>
                <td className='border-t border-[var(--fn-border)] p-3 text-right font-bold min-[901px]:px-5 min-[901px]:py-4'>
                  {percent(source.members, total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
