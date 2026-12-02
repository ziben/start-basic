import type { ReactElement } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { HealthMetricTrendPoint } from '../../shared/services/health-report.service'

export default function HealthMetricTrendChart({
  points,
}: {
  points: readonly HealthMetricTrendPoint[]
}): ReactElement {
  const numericPoints = points.filter((point) => point.numericValue !== null)

  if (numericPoints.length === 0) {
    return (
      <div className='flex h-[260px] items-center justify-center text-sm text-muted-foreground'>
        该指标暂无可绘制折线图的历史数值
      </div>
    )
  }

  return (
    <div className='h-[280px] w-full'>
      <ResponsiveContainer width='100%' height='100%'>
        <LineChart data={[...numericPoints]} margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' opacity={0.6} />
          <XAxis
            dataKey='dateLabel'
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            domain={['auto', 'auto']}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const item = payload[0]?.payload as HealthMetricTrendPoint | undefined
              if (!item) return null
              return (
                <div className='rounded-lg border bg-background/95 p-2.5 text-xs shadow-md'>
                  <div className='font-medium'>{item.reportTitle}</div>
                  <div className='text-muted-foreground'>{item.dateLabel}</div>
                  <div className='mt-1 font-semibold'>
                    {item.valueText} {item.unit ?? ''}
                  </div>
                  {item.referenceRange && (
                    <div className='text-muted-foreground'>参考范围：{item.referenceRange}</div>
                  )}
                </div>
              )
            }}
          />
          <Line
            type='monotone'
            dataKey='numericValue'
            stroke='var(--primary)'
            strokeWidth={2}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
