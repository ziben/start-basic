import type { ReactElement } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export interface TrafficPoint {
  time: string
  requests: number
  latency: number
}

export default function AdminTrafficChart({ data }: { data: readonly TrafficPoint[] }): ReactElement {
  return (
    <div className='h-[260px] w-full'>
      <ResponsiveContainer width='100%' height='100%'>
        <AreaChart data={[...data]} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id='trafficGradient' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='5%' stopColor='var(--foreground)' stopOpacity={0.25} />
              <stop offset='95%' stopColor='var(--foreground)' stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray='3 3' vertical={false} stroke='var(--border)' opacity={0.6} />
          <XAxis
            dataKey='time'
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const item = payload[0].payload as TrafficPoint
              return (
                <div className='rounded-lg border border-border/80 bg-background/95 p-2.5 text-xs shadow-lg backdrop-blur-md dark:border-white/10 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]'>
                  <div className='font-medium text-foreground'>{item.time}</div>
                  <div className='mt-1 flex items-center gap-3 text-muted-foreground'>
                    <span>请求数:</span>
                    <span className='font-mono font-semibold text-foreground'>{item.requests} req/s</span>
                  </div>
                  <div className='flex items-center gap-3 text-muted-foreground'>
                    <span>延迟:</span>
                    <span className='font-mono font-semibold text-foreground'>{item.latency} ms</span>
                  </div>
                </div>
              )
            }}
          />
          <Area
            type='monotone'
            dataKey='requests'
            stroke='var(--foreground)'
            strokeWidth={1.5}
            fill='url(#trafficGradient)'
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
