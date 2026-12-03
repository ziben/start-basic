import { useState, type FormEvent, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { CalendarClock, CheckCircle2, HeartPulse, History, Loader2, Stethoscope } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useAuth } from '~/shared/context/auth-context'
import {
  useCreateHealthVital,
  useHealthPersonProfileQuery,
  useUpdateHealthFollowUpStatus,
} from '../../shared/hooks/use-health-care'
import { useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import type { HealthVitalTypeValue } from '../../shared/services/health-care.service'

const MOBILE_VITAL_CONTEXTS = ['晨起', '空腹', '餐后2小时', '睡前', '静息'] as const

export function MobileHealthPage(): ReactElement {
  const { user } = useAuth()
  const { data: persons = [] } = useHealthPersonsQuery()
  const [selectedPersonId, setSelectedPersonId] = useState('')
  const personId = selectedPersonId || persons[0]?.id || ''
  const { data: profile, isLoading } = useHealthPersonProfileQuery(user ? personId : '')
  const createVital = useCreateHealthVital()
  const updateFollowUpStatus = useUpdateHealthFollowUpStatus()

  const [vitalType, setVitalType] = useState<HealthVitalTypeValue>('BLOOD_PRESSURE')
  const [context, setContext] = useState('晨起')
  const [valuePrimary, setValuePrimary] = useState('')
  const [valueSecondary, setValueSecondary] = useState('')

  if (!user) {
    return (
      <div className='flex flex-col items-center gap-4 p-6 pt-12 text-center'>
        <HeartPulse className='h-10 w-10 text-primary' />
        <h1 className='text-xl font-bold'>家庭健康随手记</h1>
        <p className='text-sm text-muted-foreground'>登录后即可快速记录血压血糖、查看复查提醒与就诊摘要</p>
        <Button asChild className='rounded-full px-8'>
          <Link to='/m/login'>前往登录</Link>
        </Button>
      </div>
    )
  }

  async function handleAddVital(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!personId) return
    try {
      await createVital.mutateAsync({
        personId,
        type: vitalType,
        context: context || undefined,
        valuePrimary: Number(valuePrimary),
        valueSecondary: valueSecondary.trim() ? Number(valueSecondary) : undefined,
      })
      setValuePrimary('')
      setValueSecondary('')
      toast.success('体征记录已保存')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败')
    }
  }

  const pendingFollowUps = (profile?.followUps ?? []).filter((f) => f.status === 'PENDING')
  const recentVitals = [...(profile?.vitalLogs ?? [])].reverse().slice(0, 5)
  const latestSameTypeVital = [...(profile?.vitalLogs ?? [])].reverse().find((v) => v.type === vitalType) ?? null
  const activeMeds = (profile?.medications ?? []).filter((m) => m.status === 'ACTIVE')

  function handleFillLastVital(): void {
    if (!latestSameTypeVital) return
    setValuePrimary(String(latestSameTypeVital.valuePrimary))
    setValueSecondary(
      latestSameTypeVital.type === 'BLOOD_PRESSURE' && latestSameTypeVital.valueSecondary !== null
        ? String(latestSameTypeVital.valueSecondary)
        : ''
    )
    if (latestSameTypeVital.context) {
      setContext(latestSameTypeVital.context)
    }
    toast.info('已回填上次同类型数值')
  }

  return (
    <div className='flex flex-col gap-4 p-4 pb-20'>
      <div className='flex items-center justify-between gap-2'>
        <h1 className='text-lg font-bold'>家庭健康助手</h1>
        <Select
          value={personId || undefined}
          onValueChange={setSelectedPersonId}
          disabled={persons.length === 0}
        >
          <SelectTrigger aria-label='切换成员' className='w-36'>
            <SelectValue placeholder='暂无成员' />
          </SelectTrigger>
          <SelectContent position='popper'>
            {persons.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {persons.length === 0 ? (
        <Card>
          <CardContent className='space-y-3 pt-6 text-center text-sm text-muted-foreground'>
            <p>尚未创建家庭成员档案</p>
            <Button asChild size='sm'>
              <Link to='/health/persons'>前往建档</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue='vitals' className='space-y-3'>
          <TabsList className='grid w-full grid-cols-3'>
            <TabsTrigger value='vitals'>随手记</TabsTrigger>
            <TabsTrigger value='followups'>复查提醒</TabsTrigger>
            <TabsTrigger value='summary'>就诊摘要</TabsTrigger>
          </TabsList>

          <TabsContent value='vitals' className='space-y-3'>
            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm'>快捷录入</CardTitle>
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  className='h-7 px-2 text-xs'
                  disabled={!latestSameTypeVital}
                  onClick={handleFillLastVital}
                >
                  <History className='mr-1 h-3.5 w-3.5' />
                  回填上次
                </Button>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddVital} className='space-y-3'>
                  <div className='space-y-1'>
                    <Label htmlFor='mobileVitalType' className='text-xs'>
                      类型
                    </Label>
                    <Select
                      value={vitalType}
                      onValueChange={(value) => {
                        const next = value as HealthVitalTypeValue
                        setVitalType(next)
                        setContext(next === 'BLOOD_GLUCOSE' ? '空腹' : '晨起')
                      }}
                    >
                      <SelectTrigger id='mobileVitalType' className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position='popper'>
                        <SelectItem value='BLOOD_PRESSURE'>血压 (mmHg)</SelectItem>
                        <SelectItem value='BLOOD_GLUCOSE'>血糖 (mmol/L)</SelectItem>
                        <SelectItem value='WEIGHT'>体重 (kg)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className='space-y-1.5'>
                    <span className='text-xs font-medium'>测量场景</span>
                    <div className='flex flex-wrap gap-1.5' role='group' aria-label='测量场景快捷选择'>
                      {MOBILE_VITAL_CONTEXTS.map((item) => (
                        <Button
                          key={item}
                          type='button'
                          size='sm'
                          variant={context === item ? 'default' : 'outline'}
                          className='h-7 rounded-full px-2.5 text-xs'
                          aria-pressed={context === item}
                          onClick={() => setContext(item)}
                        >
                          {item}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className='grid grid-cols-2 gap-2'>
                    <div className='space-y-1'>
                      <Label htmlFor='mobileVitalPrimary' className='text-xs'>
                        {vitalType === 'BLOOD_PRESSURE' ? '收缩压' : '数值'}
                      </Label>
                      <Input
                        id='mobileVitalPrimary'
                        type='number'
                        step='0.1'
                        value={valuePrimary}
                        onChange={(e) => setValuePrimary(e.target.value)}
                        placeholder={vitalType === 'BLOOD_PRESSURE' ? '120' : '5.6'}
                        required
                      />
                    </div>
                    {vitalType === 'BLOOD_PRESSURE' && (
                      <div className='space-y-1'>
                        <Label htmlFor='mobileVitalSecondary' className='text-xs'>
                          舒张压
                        </Label>
                        <Input
                          id='mobileVitalSecondary'
                          type='number'
                          step='0.1'
                          value={valueSecondary}
                          onChange={(e) => setValueSecondary(e.target.value)}
                          placeholder='80'
                          required
                        />
                      </div>
                    )}
                  </div>
                  <Button type='submit' className='w-full' disabled={createVital.isPending || !valuePrimary}>
                    {createVital.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                    保存体征
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='pb-2'>
                <CardTitle className='text-sm'>最近 5 条记录</CardTitle>
              </CardHeader>
              <CardContent className='space-y-2'>
                {isLoading && <div className='text-xs text-muted-foreground'>正在加载...</div>}
                {!isLoading && recentVitals.length === 0 && (
                  <div className='text-xs text-muted-foreground'>暂无自测记录</div>
                )}
                {recentVitals.map((v) => (
                  <div key={v.id} className='flex items-center justify-between border-b pb-1.5 text-xs last:border-b-0'>
                    <span>
                      {v.type === 'BLOOD_PRESSURE' ? '血压' : v.type === 'BLOOD_GLUCOSE' ? '血糖' : '体重'}
                      {v.context ? ` · ${v.context}` : ''}
                    </span>
                    <span className='font-semibold'>
                      {v.type === 'BLOOD_PRESSURE' && v.valueSecondary !== null
                        ? `${v.valuePrimary}/${v.valueSecondary}`
                        : v.valuePrimary}{' '}
                      {v.unit}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value='followups' className='space-y-2'>
            <Card>
              <CardHeader className='pb-2'>
                <CardTitle className='flex items-center text-sm'>
                  <CalendarClock className='mr-2 h-4 w-4' />
                  待办复查提醒 ({pendingFollowUps.length})
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-2'>
                {pendingFollowUps.length === 0 ? (
                  <div className='py-4 text-center text-xs text-muted-foreground'>暂无待复查计划</div>
                ) : (
                  pendingFollowUps.map((f) => (
                    <div key={f.id} className='flex items-center justify-between gap-2 rounded-md border p-2.5 text-xs'>
                      <div>
                        <div className='font-medium'>{f.title}</div>
                        <div className='text-muted-foreground'>
                          计划日期：{new Date(f.dueDate).toLocaleDateString('zh-CN')}
                        </div>
                      </div>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        onClick={() =>
                          void updateFollowUpStatus.mutateAsync({
                            followUpId: f.id,
                            status: 'COMPLETED',
                          })
                        }
                      >
                        <CheckCircle2 className='mr-1 h-3.5 w-3.5' />
                        完成
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value='summary' className='space-y-3'>
            <Card>
              <CardHeader className='pb-2'>
                <CardTitle className='flex items-center text-sm'>
                  <Stethoscope className='mr-2 h-4 w-4' />
                  门诊就诊摘要
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-3 text-xs'>
                {profile && (
                  <>
                    <div>
                      <span className='font-medium'>基础信息：</span>
                      {profile.person.name}
                      {profile.person.ageYears !== null ? ` · ${profile.person.ageYears}岁` : ''}
                      {profile.person.bloodType ? ` · ${profile.person.bloodType}型` : ''}
                      {profile.person.bmi !== null ? ` · BMI ${profile.person.bmi}` : ''}
                    </div>
                    <div className='flex flex-wrap items-center gap-1'>
                      <span className='font-medium'>过敏史：</span>
                      {profile.person.allergies.length > 0 ? (
                        profile.person.allergies.map((a) => (
                          <Badge key={a} variant='destructive'>
                            {a}
                          </Badge>
                        ))
                      ) : (
                        <span className='text-muted-foreground'>无已知过敏</span>
                      )}
                    </div>
                    <div>
                      <div className='mb-1 font-medium'>当前在服药物：</div>
                      {activeMeds.length === 0 ? (
                        <span className='text-muted-foreground'>无</span>
                      ) : (
                        activeMeds.map((m) => (
                          <div key={m.id}>
                            {m.name} {m.dosage ?? ''} {m.frequency ?? ''}
                          </div>
                        ))
                      )}
                    </div>
                    <div>
                      <div className='mb-1 font-medium'>最新异常指标：</div>
                      {profile.latestAbnormalMetrics.length === 0 ? (
                        <span className='text-muted-foreground'>无异常指标</span>
                      ) : (
                        profile.latestAbnormalMetrics.map((m) => (
                          <div key={m.id}>
                            {m.rawName}：{m.valueText} {m.unit ?? ''}
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
