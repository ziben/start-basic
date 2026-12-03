import type { ReactElement } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { HealthVitalTypeValue } from '../../shared/services/health-care.service'
import { computeNormalWeightBand } from '../../shared/vitals/vital-analytics'

export interface VitalLogChartPoint {
  readonly id: string
  readonly type: string
  readonly measuredAt: Date | string
  readonly context: string | null
  readonly valuePrimary: number
  readonly valueSecondary: number | null
  readonly heartRate: number | null
  readonly unit: string
}

export default function HealthVitalTrendChart({
  logs,
  vitalType,
  heightCm,
}: {
  logs: readonly VitalLogChartPoint[]
  vitalType: HealthVitalTypeValue
  heightCm?: number | null
}): ReactElement {
  const filtered = logs
    .filter((item) => item.type === vitalType)
    .map((item) => ({
      ...item,
      dateLabel: new Date(item.measuredAt).toLocaleDateString('zh-CN'),
    }))

  if (filtered.length === 0) {
    return (
      <div className='flex h-[240px] items-center justify-center text-sm text-muted-foreground'>
        暂无该类型的日常体征记录
      </div>
    )
  }

  const isBp = vitalType === 'BLOOD_PRESSURE'
  const weightBand = vitalType === 'WEIGHT' ? computeNormalWeightBand(heightCm) : null

  return (
    <div className='h-[260px] w-full'>
      <ResponsiveContainer width='100%' height='100%'>
        <LineChart data={filtered} margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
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
          {isBp && (
            <>
              <ReferenceLine y={140} stroke='var(--destructive)' strokeDasharray='4 4' />
              <ReferenceLine y={90} stroke='rgb(245 158 11)' strokeDasharray='4 4' />
            </>
          )}
          {vitalType === 'BLOOD_GLUCOSE' && (
            <>
              <ReferenceLine y={3.9} stroke='rgb(59 130 246)' strokeDasharray='4 4' />
              <ReferenceLine y={6.1} stroke='rgb(16 185 129)' strokeDasharray='4 4' />
              <ReferenceLine y={7.8} stroke='rgb(245 158 11)' strokeDasharray='4 4' />
            </>
          )}
          {vitalType === 'SPO2' && <ReferenceLine y={95} stroke='var(--destructive)' strokeDasharray='4 4' />}
          {vitalType === 'HEART_RATE' && (
            <ReferenceArea y1={60} y2={100} fill='rgb(16 185 129)' fillOpacity={0.08} />
          )}
          {weightBand && (
            <ReferenceArea y1={weightBand.minKg} y2={weightBand.maxKg} fill='rgb(16 185 129)' fillOpacity={0.08} />
          )}
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const item = payload[0]?.payload as (VitalLogChartPoint & { dateLabel: string }) | undefined
              if (!item) return null
              return (
                <div className='rounded-lg border bg-background/95 p-2.5 text-xs shadow-md'>
                  <div className='font-medium'>{item.dateLabel}</div>
                  {item.context && <div className='text-muted-foreground'>{item.context}</div>}
                  <div className='mt-1 font-semibold'>
                    {isBp && item.valueSecondary !== null
                      ? `${item.valuePrimary}/${item.valueSecondary} ${item.unit}`
                      : `${item.valuePrimary} ${item.unit}`}
                  </div>
                  {item.heartRate !== null && <div className='text-muted-foreground'>心率：{item.heartRate} 次/分</div>}
                </div>
              )
            }}
          />
          {isBp && <Legend />}
          <Line
            type='monotone'
            name={isBp ? '收缩压 (高压)' : '测量值'}
            dataKey='valuePrimary'
            stroke='var(--primary)'
            strokeWidth={2}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
          />
          {isBp && (
            <Line
              type='monotone'
              name='舒张压 (低压)'
              dataKey='valueSecondary'
              stroke='rgb(16 185 129)'
              strokeWidth={2}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
