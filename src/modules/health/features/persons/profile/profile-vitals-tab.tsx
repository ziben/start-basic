import { Suspense, lazy, useState, type FormEvent, type ReactElement } from 'react'
import { Download, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Skeleton } from '~/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { buildVitalsCsv, sanitizeFileName, triggerTextDownload } from '../../../shared/export/health-export'
import { useCreateHealthVital, useDeleteHealthVital } from '../../../shared/hooks/use-health-care'
import type { HealthVitalTypeValue } from '../../../shared/services/health-care.service'
import {
  VITAL_TIME_WINDOWS,
  computeVitalPeriodStats,
  filterVitalsByWindow,
  type VitalTimeWindow,
} from '../../../shared/vitals/vital-analytics'
import { VITAL_OPTIONS, type HealthPersonProfileData } from './profile-types'

const HealthVitalTrendChart = lazy(() => import('../health-vital-trend-chart'))

interface ProfileVitalsTabProps {
  readonly personId: string
  readonly personName: string
  readonly heightCm: number | null
  readonly vitalLogs: HealthPersonProfileData['vitalLogs']
}

export function ProfileVitalsTab({
  personId,
  personName,
  heightCm,
  vitalLogs,
}: ProfileVitalsTabProps): ReactElement {
  const createVital = useCreateHealthVital()
  const deleteVital = useDeleteHealthVital()
  const [nowMs] = useState(() => Date.now())

  const [vitalType, setVitalType] = useState<HealthVitalTypeValue>('BLOOD_PRESSURE')
  const [windowDays, setWindowDays] = useState<VitalTimeWindow>(180)
  const [vitalContext, setVitalContext] = useState('晨起')
  const [valuePrimary, setValuePrimary] = useState('')
  const [valueSecondary, setValueSecondary] = useState('')
  const [heartRate, setHeartRate] = useState('')
  const [vitalNote, setVitalNote] = useState('')

  const selectedOption = VITAL_OPTIONS.find((o) => o.value === vitalType)
  const filteredWindowLogs = filterVitalsByWindow(vitalLogs, vitalType, windowDays, nowMs)
  const periodStats = computeVitalPeriodStats(filteredWindowLogs, vitalType, heightCm)
  const isBp = vitalType === 'BLOOD_PRESSURE'

  async function handleAddVital(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const primary = Number(valuePrimary)
    const secondary = valueSecondary.trim() ? Number(valueSecondary) : undefined
    const hr = heartRate.trim() ? Number(heartRate) : undefined
    try {
      await createVital.mutateAsync({
        personId,
        type: vitalType,
        context: vitalContext || undefined,
        valuePrimary: primary,
        valueSecondary: secondary,
        heartRate: hr,
        note: vitalNote || undefined,
      })
      setValuePrimary('')
      setValueSecondary('')
      setHeartRate('')
      setVitalNote('')
      toast.success('体征记录已保存')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存体征记录失败')
    }
  }

  return (
    <div className='space-y-4'>
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>快速记录日常体征</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddVital} className='grid gap-4 sm:grid-cols-3 lg:grid-cols-6'>
            <div className='space-y-2'>
              <Label htmlFor='vitalType'>体征类型</Label>
              <Select
                value={vitalType}
                onValueChange={(value) => {
                  const next = value as HealthVitalTypeValue
                  setVitalType(next)
                  setVitalContext(next === 'BLOOD_GLUCOSE' ? '空腹' : '晨起')
                }}
              >
                <SelectTrigger id='vitalType' className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position='popper'>
                  {VITAL_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label} ({opt.unit})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-2'>
              <Label htmlFor='vitalPrimary'>{isBp ? '收缩压 (高压)' : '测量数值'}</Label>
              <Input
                id='vitalPrimary'
                type='number'
                step='0.1'
                value={valuePrimary}
                onChange={(event) => setValuePrimary(event.target.value)}
                placeholder={isBp ? '120' : '5.6'}
                required
              />
            </div>
            {isBp && (
              <div className='space-y-2'>
                <Label htmlFor='vitalSecondary'>舒张压 (低压)</Label>
                <Input
                  id='vitalSecondary'
                  type='number'
                  step='0.1'
                  value={valueSecondary}
                  onChange={(event) => setValueSecondary(event.target.value)}
                  placeholder='80'
                  required
                />
              </div>
            )}
            <div className='space-y-2'>
              <Label htmlFor='vitalContext'>测量场景</Label>
              <Select value={vitalContext} onValueChange={setVitalContext}>
                <SelectTrigger id='vitalContext' className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position='popper'>
                  <SelectItem value='晨起'>晨起</SelectItem>
                  <SelectItem value='空腹'>空腹</SelectItem>
                  <SelectItem value='餐后2小时'>餐后2小时</SelectItem>
                  <SelectItem value='睡前'>睡前</SelectItem>
                  <SelectItem value='静息'>静息</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {isBp && (
              <div className='space-y-2'>
                <Label htmlFor='vitalHeartRate'>脉搏 (可选)</Label>
                <Input
                  id='vitalHeartRate'
                  type='number'
                  value={heartRate}
                  onChange={(event) => setHeartRate(event.target.value)}
                  placeholder='72'
                />
              </div>
            )}
            <div className='space-y-2'>
              <Label htmlFor='vitalNote'>备注</Label>
              <Input
                id='vitalNote'
                value={vitalNote}
                onChange={(event) => setVitalNote(event.target.value)}
                placeholder='服药前/运动后'
              />
            </div>
            <div className='flex items-end'>
              <Button type='submit' className='w-full' disabled={createVital.isPending || !valuePrimary}>
                {createVital.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                保存记录
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className='flex flex-wrap items-center justify-between gap-3 sm:flex-row'>
          <CardTitle className='text-base'>
            {selectedOption?.label}波动趋势（近 {windowDays} 天）
          </CardTitle>
          <div className='flex flex-wrap items-center gap-2'>
            <div className='flex items-center gap-1' role='group' aria-label='时间范围切换'>
              {VITAL_TIME_WINDOWS.map((days) => (
                <Button
                  key={days}
                  type='button'
                  size='sm'
                  variant={windowDays === days ? 'default' : 'outline'}
                  aria-pressed={windowDays === days}
                  onClick={() => setWindowDays(days)}
                >
                  {days}天
                </Button>
              ))}
            </div>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={vitalLogs.length === 0}
              onClick={() =>
                triggerTextDownload(
                  buildVitalsCsv(vitalLogs),
                  `${sanitizeFileName(personName, 'member')}-vitals.csv`,
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download className='mr-1.5 h-4 w-4' />
              导出体征 CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='grid gap-3 sm:grid-cols-3'>
            <div className='rounded-md border p-3'>
              <div className='text-xs text-muted-foreground'>近 {windowDays} 天样本</div>
              <div className='mt-1 text-lg font-semibold'>{periodStats.count} 次</div>
            </div>
            <div className='rounded-md border p-3'>
              <div className='text-xs text-muted-foreground'>区间均值</div>
              <div className='mt-1 text-lg font-semibold'>
                {periodStats.avgPrimary === null
                  ? '-'
                  : isBp && periodStats.avgSecondary !== null
                    ? `${periodStats.avgPrimary}/${periodStats.avgSecondary} ${selectedOption?.unit ?? ''}`
                    : `${periodStats.avgPrimary} ${selectedOption?.unit ?? ''}`}
              </div>
              {periodStats.minPrimary !== null && periodStats.maxPrimary !== null && (
                <div className='text-xs text-muted-foreground'>
                  波动范围 {periodStats.minPrimary} – {periodStats.maxPrimary}
                </div>
              )}
            </div>
            <div className='rounded-md border p-3'>
              <div className='text-xs text-muted-foreground'>达标率</div>
              <div className='mt-1 text-lg font-semibold'>
                {periodStats.complianceRate !== null ? `${periodStats.complianceRate}%` : '-'}
              </div>
              <div className='text-xs text-muted-foreground'>
                {periodStats.evaluableCount > 0
                  ? `${periodStats.inTargetCount}/${periodStats.evaluableCount} 次达标`
                  : periodStats.weightTargetBand
                    ? `目标 ${periodStats.weightTargetBand.minKg}-${periodStats.weightTargetBand.maxKg} kg`
                    : '暂无可评估达标阈值'}
              </div>
            </div>
          </div>

          <Suspense fallback={<Skeleton className='h-[260px] w-full rounded-lg' />}>
            <HealthVitalTrendChart logs={filteredWindowLogs} vitalType={vitalType} heightCm={heightCm} />
          </Suspense>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>时间</TableHead>
                <TableHead>类型</TableHead>
                <TableHead>场景</TableHead>
                <TableHead>数值</TableHead>
                <TableHead>备注</TableHead>
                <TableHead className='text-right'>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...vitalLogs]
                .reverse()
                .slice(0, 20)
                .map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{new Date(v.measuredAt).toLocaleString('zh-CN')}</TableCell>
                    <TableCell>{VITAL_OPTIONS.find((o) => o.value === v.type)?.label ?? v.type}</TableCell>
                    <TableCell>{v.context ?? '-'}</TableCell>
                    <TableCell className='font-medium'>
                      {v.type === 'BLOOD_PRESSURE' && v.valueSecondary !== null
                        ? `${v.valuePrimary}/${v.valueSecondary}`
                        : v.valuePrimary}{' '}
                      {v.unit}
                    </TableCell>
                    <TableCell className='text-muted-foreground'>{v.note ?? '-'}</TableCell>
                    <TableCell className='text-right'>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        className='text-destructive hover:text-destructive'
                        onClick={() => void deleteVital.mutateAsync({ vitalId: v.id })}
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              {vitalLogs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className='h-20 text-center text-muted-foreground'>
                    暂无日常体征记录
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
