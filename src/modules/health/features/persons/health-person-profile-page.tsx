import { Suspense, lazy, useState, type FormEvent, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileText,
  Loader2,
  Pill,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Skeleton } from '~/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import {
  useCreateHealthFollowUp,
  useCreateHealthMedication,
  useCreateHealthVital,
  useDeleteHealthFollowUp,
  useDeleteHealthMedication,
  useDeleteHealthVital,
  useHealthPersonProfileQuery,
  useUpdateHealthFollowUpStatus,
  useUpdateHealthMedication,
} from '../../shared/hooks/use-health-care'
import type { HealthVitalTypeValue } from '../../shared/services/health-care.service'
import { HealthVisitSummaryDialog } from './health-visit-summary-dialog'

const HealthVitalTrendChart = lazy(() => import('./health-vital-trend-chart'))

const VITAL_OPTIONS: Array<{ value: HealthVitalTypeValue; label: string; unit: string }> = [
  { value: 'BLOOD_PRESSURE', label: '血压', unit: 'mmHg' },
  { value: 'BLOOD_GLUCOSE', label: '血糖', unit: 'mmol/L' },
  { value: 'WEIGHT', label: '体重', unit: 'kg' },
  { value: 'HEART_RATE', label: '心率', unit: '次/分' },
  { value: 'SPO2', label: '血氧', unit: '%' },
]

export function HealthPersonProfilePage({ personId }: { readonly personId: string }): ReactElement {
  const { data: profile, error, isLoading } = useHealthPersonProfileQuery(personId)
  const createVital = useCreateHealthVital()
  const deleteVital = useDeleteHealthVital()
  const createMedication = useCreateHealthMedication()
  const updateMedication = useUpdateHealthMedication()
  const deleteMedication = useDeleteHealthMedication()
  const createFollowUp = useCreateHealthFollowUp()
  const updateFollowUpStatus = useUpdateHealthFollowUpStatus()
  const deleteFollowUp = useDeleteHealthFollowUp()

  const [visitSummaryOpen, setVisitSummaryOpen] = useState(false)
  const [nowMs] = useState(() => Date.now())

  // 日常体征表单状态
  const [vitalType, setVitalType] = useState<HealthVitalTypeValue>('BLOOD_PRESSURE')
  const [vitalContext, setVitalContext] = useState('晨起')
  const [valuePrimary, setValuePrimary] = useState('')
  const [valueSecondary, setValueSecondary] = useState('')
  const [heartRate, setHeartRate] = useState('')
  const [vitalNote, setVitalNote] = useState('')

  // 用药表单状态
  const [medName, setMedName] = useState('')
  const [medDosage, setMedDosage] = useState('')
  const [medFrequency, setMedFrequency] = useState('')
  const [medPurpose, setMedPurpose] = useState('')
  const [medStartDate, setMedStartDate] = useState(() => new Date().toISOString().slice(0, 10))

  // 复查计划表单状态
  const [followTitle, setFollowTitle] = useState('')
  const [followDueDate, setFollowDueDate] = useState('')
  const [followNote, setFollowNote] = useState('')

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

  async function handleAddMedication(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      await createMedication.mutateAsync({
        personId,
        name: medName,
        dosage: medDosage || undefined,
        frequency: medFrequency || undefined,
        purpose: medPurpose || undefined,
        startDate: medStartDate,
      })
      setMedName('')
      setMedDosage('')
      setMedFrequency('')
      setMedPurpose('')
      toast.success('用药记录已添加')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '添加用药失败')
    }
  }

  async function handleAddFollowUp(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      await createFollowUp.mutateAsync({
        personId,
        title: followTitle,
        dueDate: followDueDate,
        note: followNote || undefined,
      })
      setFollowTitle('')
      setFollowDueDate('')
      setFollowNote('')
      toast.success('复查计划已创建')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '创建复查计划失败')
    }
  }

  const person = profile?.person
  const pendingFollowUps = (profile?.followUps ?? []).filter((f) => f.status === 'PENDING')
  const activeMedCount = (profile?.medications ?? []).filter((m) => m.status === 'ACTIVE').length

  return (
    <AppHeaderMain fixed>
      <div className='mb-4 flex flex-wrap items-start justify-between gap-3'>
        <div>
          <Button asChild variant='ghost' size='sm' className='mb-2 -ml-2'>
            <Link to='/health/persons'>
              <ArrowLeft className='mr-2 h-4 w-4' />
              返回人员档案
            </Link>
          </Button>
          <h2 className='text-2xl font-bold tracking-tight'>
            {person ? `${person.name}的健康主页` : '成员健康主页'}
          </h2>
          {person && (
            <p className='text-muted-foreground'>
              {[
                person.relationLabel,
                person.gender,
                person.ageYears !== null ? `${person.ageYears} 岁` : null,
                person.heightCm ? `身高 ${person.heightCm} cm` : null,
                person.latestWeightKg ? `体重 ${person.latestWeightKg} kg` : null,
                person.bmi !== null ? `BMI ${person.bmi}` : null,
                person.bloodType ? `血型 ${person.bloodType}` : null,
              ]
                .filter(Boolean)
                .join(' · ') || '家庭成员长期健康追踪'}
            </p>
          )}
        </div>

        {profile && (
          <div className='flex flex-wrap gap-2'>
            <Button type='button' variant='outline' onClick={() => setVisitSummaryOpen(true)}>
              <Stethoscope className='mr-2 h-4 w-4' />
              就诊一页纸
            </Button>
            <Button asChild>
              <Link to='/health/reports/new'>
                <Plus className='mr-2 h-4 w-4' />
                新建体检识别
              </Link>
            </Button>
          </div>
        )}
      </div>

      {error && (
        <Alert variant='destructive' className='mb-4'>
          <AlertCircle />
          <AlertTitle>成员健康主页加载失败</AlertTitle>
          <AlertDescription>{error instanceof Error ? error.message : '请稍后重试'}</AlertDescription>
        </Alert>
      )}

      {isLoading && <Skeleton className='h-48 w-full rounded-xl' />}

      {profile && person && (
        <>
          <Card className='mb-4'>
            <CardContent className='flex flex-wrap items-center justify-between gap-4 pt-4'>
              <div className='space-y-2'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='text-xs font-medium text-muted-foreground'>过敏史：</span>
                  {person.allergies.length > 0 ? (
                    person.allergies.map((tag) => (
                      <Badge key={tag} variant='destructive'>
                        {tag}
                      </Badge>
                    ))
                  ) : (
                    <span className='text-xs text-muted-foreground'>无已知过敏</span>
                  )}
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='text-xs font-medium text-muted-foreground'>慢病标签：</span>
                  {person.chronicConditions.length > 0 ? (
                    person.chronicConditions.map((tag) => (
                      <Badge key={tag} variant='secondary'>
                        {tag}
                      </Badge>
                    ))
                  ) : (
                    <span className='text-xs text-muted-foreground'>未设置慢病标签</span>
                  )}
                </div>
              </div>
              <div className='flex gap-4 text-sm'>
                <div>
                  <div className='text-xs text-muted-foreground'>归档报告</div>
                  <div className='text-lg font-bold'>{profile.reports.length} 份</div>
                </div>
                <div>
                  <div className='text-xs text-muted-foreground'>在服药物</div>
                  <div className='text-lg font-bold'>{activeMedCount} 种</div>
                </div>
                <div>
                  <div className='text-xs text-muted-foreground'>待复查项</div>
                  <div className='text-lg font-bold text-amber-600 dark:text-amber-400'>
                    {pendingFollowUps.length} 项
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Tabs defaultValue='overview' className='space-y-4'>
            <TabsList>
              <TabsTrigger value='overview'>健康概览</TabsTrigger>
              <TabsTrigger value='reports'>历次报告</TabsTrigger>
              <TabsTrigger value='vitals'>日常体征</TabsTrigger>
              <TabsTrigger value='care'>用药与复查</TabsTrigger>
            </TabsList>

            <TabsContent value='overview' className='space-y-4'>
              <div className='grid gap-4 lg:grid-cols-2'>
                <Card>
                  <CardHeader>
                    <CardTitle className='flex items-center text-base'>
                      <CalendarClock className='mr-2 h-4 w-4' />
                      待复查与随访提醒
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {pendingFollowUps.length === 0 ? (
                      <div className='py-6 text-center text-sm text-muted-foreground'>暂无待办复查计划</div>
                    ) : (
                      <div className='space-y-2'>
                        {pendingFollowUps.map((item) => {
                          const isOverdue = new Date(item.dueDate).getTime() < nowMs
                          return (
                            <div
                              key={item.id}
                              className='flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm'
                            >
                              <div>
                                <div className='font-medium'>{item.title}</div>
                                <div className='text-xs text-muted-foreground'>
                                  计划日期：{new Date(item.dueDate).toLocaleDateString('zh-CN')}
                                  {isOverdue && (
                                    <Badge variant='destructive' className='ml-2 text-xs'>
                                      已逾期
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              <Button
                                type='button'
                                variant='outline'
                                size='sm'
                                onClick={() =>
                                  void updateFollowUpStatus.mutateAsync({
                                    followUpId: item.id,
                                    status: 'COMPLETED',
                                  })
                                }
                              >
                                <CheckCircle2 className='mr-1 h-3.5 w-3.5' />
                                标记完成
                              </Button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className='flex items-center text-base'>
                      <Activity className='mr-2 h-4 w-4' />
                      最近一次异常指标
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {profile.latestAbnormalMetrics.length === 0 ? (
                      <div className='py-6 text-center text-sm text-muted-foreground'>最新报告暂无异常指标</div>
                    ) : (
                      <div className='space-y-2'>
                        {profile.latestAbnormalMetrics.map((m) => (
                          <div
                            key={m.id}
                            className='flex items-center justify-between rounded-md border px-3 py-2 text-sm'
                          >
                            <div>
                              <span className='font-medium'>{m.rawName}</span>
                              {m.category && (
                                <Badge variant='secondary' className='ml-2 text-xs font-normal'>
                                  {m.category}
                                </Badge>
                              )}
                            </div>
                            <div className='flex items-center gap-2'>
                              <span className='font-semibold'>
                                {m.valueText} {m.unit ?? ''}
                              </span>
                              <Badge variant='destructive'>{formatFlag(m.flag)}</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center text-base'>
                    <ClipboardList className='mr-2 h-4 w-4' />
                    影像与非数值发现汇总
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {profile.findings.length === 0 ? (
                    <div className='py-6 text-center text-sm text-muted-foreground'>
                      暂无记录的影像或超声发现，可在体检报告详情页补充结节/脂肪肝等非数值结论
                    </div>
                  ) : (
                    <div className='space-y-2'>
                      {profile.findings.map((finding) => (
                        <div key={finding.id} className='rounded-md border p-3 text-sm'>
                          <div className='flex flex-wrap items-center justify-between gap-2'>
                            <div className='font-medium'>
                              [{finding.bodyPart}] {finding.title}
                            </div>
                            <div className='flex items-center gap-2'>
                              <Badge variant={finding.severity === 'NORMAL' ? 'outline' : 'destructive'}>
                                {formatSeverity(finding.severity)}
                              </Badge>
                              <Link
                                to='/health/reports/$reportId'
                                params={{ reportId: finding.reportId }}
                                className='text-xs text-primary hover:underline'
                              >
                                {finding.reportTitle}
                              </Link>
                            </div>
                          </div>
                          <p className='mt-1 text-xs text-muted-foreground'>{finding.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value='reports'>
              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center text-base'>
                    <FileText className='mr-2 h-4 w-4' />
                    历次体检与就诊报告（{profile.reports.length} 份）
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {profile.reports.length === 0 ? (
                    <div className='py-8 text-center text-sm text-muted-foreground'>暂无归档报告</div>
                  ) : (
                    <div className='divide-y'>
                      {profile.reports.map((rep) => (
                        <div key={rep.id} className='flex flex-wrap items-center justify-between gap-3 py-3'>
                          <div>
                            <Link
                              to='/health/reports/$reportId'
                              params={{ reportId: rep.id }}
                              className='font-medium hover:underline'
                            >
                              {rep.title}
                            </Link>
                            <div className='text-xs text-muted-foreground'>
                              {rep.examDate ? new Date(rep.examDate).toLocaleDateString('zh-CN') : '未填日期'}
                              {rep.institution ? ` · ${rep.institution}` : ''}
                              {` · ${formatReportType(rep.reportType)} · ${rep.metricCount} 项指标`}
                            </div>
                            {rep.summaryText && (
                              <p className='mt-1 text-xs text-muted-foreground'>结论：{rep.summaryText}</p>
                            )}
                          </div>
                          <div className='flex items-center gap-2'>
                            <Badge variant={rep.abnormalCount > 0 ? 'destructive' : 'outline'}>
                              {rep.abnormalCount > 0 ? `${rep.abnormalCount} 项异常` : '正常'}
                            </Badge>
                            <Button asChild variant='ghost' size='sm'>
                              <Link to='/health/reports/$reportId' params={{ reportId: rep.id }}>
                                查看
                              </Link>
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value='vitals' className='space-y-4'>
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
                      <Label htmlFor='vitalPrimary'>
                        {vitalType === 'BLOOD_PRESSURE' ? '收缩压 (高压)' : '测量数值'}
                      </Label>
                      <Input
                        id='vitalPrimary'
                        type='number'
                        step='0.1'
                        value={valuePrimary}
                        onChange={(event) => setValuePrimary(event.target.value)}
                        placeholder={vitalType === 'BLOOD_PRESSURE' ? '120' : '5.6'}
                        required
                      />
                    </div>
                    {vitalType === 'BLOOD_PRESSURE' && (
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
                    {vitalType === 'BLOOD_PRESSURE' && (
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
                <CardHeader>
                  <CardTitle className='text-base'>
                    {VITAL_OPTIONS.find((o) => o.value === vitalType)?.label}波动趋势（近 180 天）
                  </CardTitle>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <Suspense fallback={<Skeleton className='h-[260px] w-full rounded-lg' />}>
                    <HealthVitalTrendChart logs={profile.vitalLogs} vitalType={vitalType} />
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
                      {[...profile.vitalLogs]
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
                      {profile.vitalLogs.length === 0 && (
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
            </TabsContent>

            <TabsContent value='care' className='space-y-4'>
              <div className='grid gap-4 lg:grid-cols-2'>
                <Card>
                  <CardHeader>
                    <CardTitle className='flex items-center text-base'>
                      <Pill className='mr-2 h-4 w-4' />
                      用药清单
                    </CardTitle>
                  </CardHeader>
                  <CardContent className='space-y-4'>
                    <form onSubmit={handleAddMedication} className='grid gap-3 sm:grid-cols-2'>
                      <div className='space-y-1.5'>
                        <Label htmlFor='medName'>药品名称</Label>
                        <Input
                          id='medName'
                          value={medName}
                          onChange={(e) => setMedName(e.target.value)}
                          placeholder='例如：阿托伐他汀'
                          required
                        />
                      </div>
                      <div className='space-y-1.5'>
                        <Label htmlFor='medDosage'>剂量</Label>
                        <Input
                          id='medDosage'
                          value={medDosage}
                          onChange={(e) => setMedDosage(e.target.value)}
                          placeholder='例如：20mg'
                        />
                      </div>
                      <div className='space-y-1.5'>
                        <Label htmlFor='medFrequency'>频次</Label>
                        <Input
                          id='medFrequency'
                          value={medFrequency}
                          onChange={(e) => setMedFrequency(e.target.value)}
                          placeholder='例如：每日一次'
                        />
                      </div>
                      <div className='space-y-1.5'>
                        <Label htmlFor='medPurpose'>用途</Label>
                        <Input
                          id='medPurpose'
                          value={medPurpose}
                          onChange={(e) => setMedPurpose(e.target.value)}
                          placeholder='例如：降血脂'
                        />
                      </div>
                      <div className='space-y-1.5'>
                        <Label htmlFor='medStartDate'>开始日期</Label>
                        <Input
                          id='medStartDate'
                          type='date'
                          value={medStartDate}
                          onChange={(e) => setMedStartDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className='flex items-end'>
                        <Button type='submit' className='w-full' disabled={createMedication.isPending || !medName.trim()}>
                          新增用药
                        </Button>
                      </div>
                    </form>

                    <div className='space-y-2 border-t pt-3'>
                      {profile.medications.length === 0 ? (
                        <div className='py-4 text-center text-sm text-muted-foreground'>暂无用药记录</div>
                      ) : (
                        profile.medications.map((med) => (
                          <div
                            key={med.id}
                            className='flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm'
                          >
                            <div>
                              <div className='font-medium'>
                                {med.name}
                                {med.dosage ? ` · ${med.dosage}` : ''}
                                {med.frequency ? ` · ${med.frequency}` : ''}
                              </div>
                              <div className='text-xs text-muted-foreground'>
                                {med.purpose ? `${med.purpose} · ` : ''}
                                {new Date(med.startDate).toLocaleDateString('zh-CN')} 起
                              </div>
                            </div>
                            <div className='flex items-center gap-1'>
                              <Badge variant={med.status === 'ACTIVE' ? 'default' : 'secondary'}>
                                {med.status === 'ACTIVE' ? '在服' : med.status === 'PAUSED' ? '暂停' : '已停用'}
                              </Badge>
                              {med.status === 'ACTIVE' ? (
                                <Button
                                  type='button'
                                  variant='ghost'
                                  size='sm'
                                  onClick={() =>
                                    void updateMedication.mutateAsync({
                                      medicationId: med.id,
                                      status: 'STOPPED',
                                      endDate: new Date().toISOString().slice(0, 10),
                                    })
                                  }
                                >
                                  停药
                                </Button>
                              ) : (
                                <Button
                                  type='button'
                                  variant='ghost'
                                  size='sm'
                                  onClick={() =>
                                    void updateMedication.mutateAsync({
                                      medicationId: med.id,
                                      status: 'ACTIVE',
                                      endDate: null,
                                    })
                                  }
                                >
                                  恢复服用
                                </Button>
                              )}
                              <Button
                                type='button'
                                variant='ghost'
                                size='sm'
                                className='text-destructive hover:text-destructive'
                                onClick={() => void deleteMedication.mutateAsync({ medicationId: med.id })}
                              >
                                <Trash2 className='h-4 w-4' />
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className='flex items-center text-base'>
                      <CalendarClock className='mr-2 h-4 w-4' />
                      复查与随访计划
                    </CardTitle>
                  </CardHeader>
                  <CardContent className='space-y-4'>
                    <form onSubmit={handleAddFollowUp} className='grid gap-3 sm:grid-cols-2'>
                      <div className='space-y-1.5 sm:col-span-2'>
                        <Label htmlFor='followTitle'>复查事项</Label>
                        <Input
                          id='followTitle'
                          value={followTitle}
                          onChange={(e) => setFollowTitle(e.target.value)}
                          placeholder='例如：6个月后复查甲状腺超声'
                          required
                        />
                      </div>
                      <div className='space-y-1.5'>
                        <Label htmlFor='followDueDate'>计划复查日期</Label>
                        <Input
                          id='followDueDate'
                          type='date'
                          value={followDueDate}
                          onChange={(e) => setFollowDueDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className='space-y-1.5'>
                        <Label htmlFor='followNote'>备注</Label>
                        <Input
                          id='followNote'
                          value={followNote}
                          onChange={(e) => setFollowNote(e.target.value)}
                          placeholder='预约科室或注意事项'
                        />
                      </div>
                      <div className='sm:col-span-2'>
                        <Button
                          type='submit'
                          className='w-full'
                          disabled={createFollowUp.isPending || !followTitle.trim() || !followDueDate}
                        >
                          新增复查计划
                        </Button>
                      </div>
                    </form>

                    <div className='space-y-2 border-t pt-3'>
                      {profile.followUps.length === 0 ? (
                        <div className='py-4 text-center text-sm text-muted-foreground'>暂无复查计划</div>
                      ) : (
                        profile.followUps.map((f) => (
                          <div
                            key={f.id}
                            className='flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm'
                          >
                            <div>
                              <div className='font-medium'>{f.title}</div>
                              <div className='text-xs text-muted-foreground'>
                                {new Date(f.dueDate).toLocaleDateString('zh-CN')}
                                {f.note ? ` · ${f.note}` : ''}
                              </div>
                            </div>
                            <div className='flex items-center gap-1'>
                              <Badge
                                variant={
                                  f.status === 'PENDING'
                                    ? 'outline'
                                    : f.status === 'COMPLETED'
                                      ? 'secondary'
                                      : 'destructive'
                                }
                              >
                                {f.status === 'PENDING' ? '待复查' : f.status === 'COMPLETED' ? '已完成' : '已忽略'}
                              </Badge>
                              {f.status === 'PENDING' && (
                                <Button
                                  type='button'
                                  variant='ghost'
                                  size='sm'
                                  onClick={() =>
                                    void updateFollowUpStatus.mutateAsync({
                                      followUpId: f.id,
                                      status: 'COMPLETED',
                                    })
                                  }
                                >
                                  完成
                                </Button>
                              )}
                              <Button
                                type='button'
                                variant='ghost'
                                size='sm'
                                className='text-destructive hover:text-destructive'
                                onClick={() => void deleteFollowUp.mutateAsync({ followUpId: f.id })}
                              >
                                <Trash2 className='h-4 w-4' />
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          {visitSummaryOpen && (
            <HealthVisitSummaryDialog
              open={visitSummaryOpen}
              onOpenChange={setVisitSummaryOpen}
              profile={profile}
            />
          )}
        </>
      )}
    </AppHeaderMain>
  )
}

function formatFlag(flag: string): string {
  const labels: Record<string, string> = {
    LOW: '偏低',
    NORMAL: '正常',
    HIGH: '偏高',
    ABNORMAL: '异常',
    UNKNOWN: '未识别',
  }
  return labels[flag] ?? flag
}

function formatSeverity(severity: string): string {
  const labels: Record<string, string> = {
    NORMAL: '未见异常',
    WATCH: '观察',
    FOLLOW_UP: '建议复查',
    URGENT: '优先就诊',
  }
  return labels[severity] ?? severity
}

function formatReportType(type: string): string {
  const labels: Record<string, string> = {
    ANNUAL_EXAM: '年度体检',
    OUTPATIENT_LAB: '门诊化验',
    IMAGING: '影像超声',
  }
  return labels[type] ?? type
}
