import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthlyActivityPoint } from '~/shared/services/dashboard.service'

export function Overview({ data }: { data: readonly MonthlyActivityPoint[] }) {
  if (data.length === 0) {
    return (
      <div className='flex h-[320px] items-center justify-center text-sm text-muted-foreground'>
        暂无近 6 个月活动数据
      </div>
    )
  }

  return (
    <ResponsiveContainer width='100%' height={320}>
      <BarChart data={[...data]}>
        <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' opacity={0.5} />
        <XAxis dataKey='label' stroke='var(--muted-foreground)' fontSize={12} tickLine={false} axisLine={false} />
        <YAxis
          allowDecimals={false}
          stroke='var(--muted-foreground)'
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0]?.payload as MonthlyActivityPoint | undefined
            if (!point) return null
            return (
              <div className='rounded-lg border bg-background/95 p-2.5 text-xs shadow-md'>
                <div className='font-medium'>{point.monthKey}</div>
                <div className='mt-1 text-muted-foreground'>体检报告：{point.healthReports}</div>
                <div className='text-muted-foreground'>题库/组卷：{point.questionActivity}</div>
              </div>
            )
          }}
        />
        <Bar dataKey='healthReports' name='体检报告' fill='currentColor' radius={[4, 4, 0, 0]} className='fill-primary' />
        <Bar
          dataKey='questionActivity'
          name='题库/组卷'
          fill='currentColor'
          radius={[4, 4, 0, 0]}
          className='fill-muted-foreground/50'
        />
      </BarChart>
    </ResponsiveContainer>
  )
}
