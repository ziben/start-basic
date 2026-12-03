import { useState, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, ArrowLeft, Plus, Stethoscope } from 'lucide-react'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { Skeleton } from '~/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useHealthPersonProfileQuery } from '../../shared/hooks/use-health-care'
import { HealthVisitSummaryDialog } from './health-visit-summary-dialog'
import { ProfileCareTab } from './profile/profile-care-tab'
import { ProfileOverviewTab } from './profile/profile-overview-tab'
import { ProfileReportsTab } from './profile/profile-reports-tab'
import { ProfileVitalsTab } from './profile/profile-vitals-tab'

export function HealthPersonProfilePage({ personId }: { readonly personId: string }): ReactElement {
  const { data: profile, error, isLoading } = useHealthPersonProfileQuery(personId)
  const [visitSummaryOpen, setVisitSummaryOpen] = useState(false)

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

            <TabsContent value='overview'>
              <ProfileOverviewTab profile={profile} />
            </TabsContent>

            <TabsContent value='reports'>
              <ProfileReportsTab reports={profile.reports} />
            </TabsContent>

            <TabsContent value='vitals'>
              <ProfileVitalsTab
                personId={personId}
                personName={person.name}
                heightCm={person.heightCm}
                vitalLogs={profile.vitalLogs}
              />
            </TabsContent>

            <TabsContent value='care'>
              <ProfileCareTab
                personId={personId}
                personName={person.name}
                medications={profile.medications}
                followUps={profile.followUps}
              />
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
