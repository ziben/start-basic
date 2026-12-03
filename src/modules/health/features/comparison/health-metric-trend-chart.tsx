import type { ReactElement } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '~/components/ui/badge'
import type {
  HealthMetricTrendPoint,
  HealthMetricTrendReferenceBand,
  HealthTrendMedicationEvent,
} from '../../shared/services/health-report.service'

const ABNORMAL_SET = new Set(['HIGH', 'LOW', 'ABNORMAL'])

interface ChartTrendPoint extends HealthMetricTrendPoint {
  readonly plotValue: number
}

export default function HealthMetricTrendChart({
  points,
  referenceBand,
  targetUnit,
  medicationEvents = [],
}: {
  points: readonly HealthMetricTrendPoint[]
  referenceBand?: HealthMetricTrendReferenceBand
  targetUnit?: string | null
  medicationEvents?: readonly HealthTrendMedicationEvent[]
}): ReactElement {
  const numericPoints: ChartTrendPoint[] = points.flatMap((point) => {
    const plotValue = point.normalizedValue ?? point.numericValue
    if (plotValue === null || !Number.isFinite(plotValue)) return []
    return [{ ...point, plotValue }]
  })

  if (numericPoints.length === 0) {
    return (
      <div className='flex h-[260px] items-center justify-center text-sm text-muted-foreground'>
        该指标暂无可绘制折线图的历史数值
      </div>
    )
  }

  const bandMin = referenceBand?.min ?? null
  const bandMax = referenceBand?.max ?? null
  const hasFullBand = bandMin !== null && bandMax !== null && bandMin <= bandMax
  const dateLabels = new Set(numericPoints.map((p) => p.dateLabel))
  const matchedMedEvents = medicationEvents.filter((m) => dateLabels.has(m.dateLabel))

  return (
    <div className='space-y-2'>
      {(bandMin !== null || bandMax !== null || medicationEvents.length > 0) && (
        <div className='flex flex-wrap items-center gap-4 text-xs text-muted-foreground'>
          {(bandMin !== null || bandMax !== null) && (
            <span className='inline-flex items-center gap-1.5'>
              <span className='inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500/20 ring-1 ring-emerald-500/40' />
              参考区间：
              {hasFullBand
                ? `${bandMin} - ${bandMax}`
                : bandMax !== null
                  ? `≤ ${bandMax}`
                  : `≥ ${bandMin}`}
              {targetUnit ? ` ${targetUnit}` : ''}
            </span>
          )}
          <span className='inline-flex items-center gap-1.5'>
            <span className='inline-block h-2 w-2 rounded-full bg-destructive' />
            异常数据点
          </span>
          {medicationEvents.map((med) => (
            <Badge key={med.id} variant='outline' className='text-xs font-normal'>
              用药：{med.name} ({med.dateLabel} 起)
            </Badge>
          ))}
        </div>
      )}
      <div className='h-[280px] w-full'>
        <ResponsiveContainer width='100%' height='100%'>
          <LineChart data={numericPoints} margin={{ top: 12, right: 20, left: 0, bottom: 8 }}>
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
            {hasFullBand && (
              <ReferenceArea
                y1={bandMin}
                y2={bandMax}
                fill='rgb(16 185 129)'
                fillOpacity={0.12}
                ifOverflow='extendDomain'
              />
            )}
            {!hasFullBand && bandMax !== null && (
              <ReferenceLine y={bandMax} stroke='rgb(16 185 129)' strokeDasharray='4 4' ifOverflow='extendDomain' />
            )}
            {!hasFullBand && bandMin !== null && (
              <ReferenceLine y={bandMin} stroke='rgb(16 185 129)' strokeDasharray='4 4' ifOverflow='extendDomain' />
            )}
            {matchedMedEvents.map((med) => (
              <ReferenceLine
                key={`med-line-${med.id}`}
                x={med.dateLabel}
                stroke='rgb(245 158 11)'
                strokeDasharray='3 3'
                label={{ value: med.name, position: 'insideTopRight', fontSize: 11, fill: 'rgb(217 119 6)' }}
              />
            ))}
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const item = payload[0]?.payload as ChartTrendPoint | undefined
                if (!item) return null
                return (
                  <div className='rounded-lg border bg-background/95 p-2.5 text-xs shadow-md'>
                    <div className='font-medium'>{item.reportTitle}</div>
                    <div className='text-muted-foreground'>{item.dateLabel}</div>
                    <div className='mt-1 font-semibold'>
                      {item.valueText} {item.unit ?? ''}
                    </div>
                    {item.unitConverted && targetUnit && (
                      <div className='text-muted-foreground'>
                        折合 {item.plotValue} {targetUnit}
                      </div>
                    )}
                    {item.referenceRange && (
                      <div className='text-muted-foreground'>参考范围：{item.referenceRange}</div>
                    )}
                  </div>
                )
              }}
            />
            <Line
              type='monotone'
              dataKey='plotValue'
              stroke='var(--primary)'
              strokeWidth={2}
              dot={(props: { cx?: number; cy?: number; payload?: ChartTrendPoint; index?: number }) => {
                if (typeof props.cx !== 'number' || typeof props.cy !== 'number') {
                  return <g key={`dot-empty-${props.index ?? 0}`} />
                }
                const isAbnormal = props.payload ? ABNORMAL_SET.has(props.payload.flag) : false
                return (
                  <circle
                    key={`dot-${props.payload?.reportId ?? props.index ?? 0}`}
                    cx={props.cx}
                    cy={props.cy}
                    r={isAbnormal ? 5 : 4}
                    fill={isAbnormal ? 'var(--destructive)' : 'var(--primary)'}
                    stroke='var(--background)'
                    strokeWidth={1.5}
                  />
                )
              }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
