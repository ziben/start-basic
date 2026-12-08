import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthlyActivityPoint } from '~/shared/services/dashboard.service'

export function AnalyticsChart({ data }: { data: readonly MonthlyActivityPoint[] }) {
  return (
    <ResponsiveContainer width='100%' height={300}>
      <AreaChart data={[...data]}>
        <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' opacity={0.5} />
        <XAxis dataKey='label' stroke='var(--muted-foreground)' fontSize={12} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} stroke='var(--muted-foreground)' fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const point = payload[0]?.payload as MonthlyActivityPoint | undefined
            if (!point) return null
            return (
              <div className='rounded-lg border bg-background/95 p-2.5 text-xs shadow-md'>
                <div className='font-medium'>{point.monthKey}</div>
                <div className='mt-1 text-muted-foreground'>体检报告：{point.healthReports}</div>
                <div className='text-muted-foreground'>题库与组卷：{point.questionActivity}</div>
              </div>
            )
          }}
        />
        <Area
          type='monotone'
          dataKey='healthReports'
          stroke='currentColor'
          className='text-primary'
          fill='currentColor'
          fillOpacity={0.15}
        />
        <Area
          type='monotone'
          dataKey='questionActivity'
          stroke='currentColor'
          className='text-muted-foreground'
          fill='currentColor'
          fillOpacity={0.1}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
