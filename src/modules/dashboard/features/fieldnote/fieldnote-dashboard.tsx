import { useState } from 'react'
import { EmptyState } from './components/empty-state'
import { KpiGrid } from './components/kpi-grid'
import { PeriodSelect } from './components/period-select'
import { SegmentedTabs } from './components/segmented-tabs'
import { Sidebar } from './components/sidebar'
import { SourceBreakdown } from './components/source-breakdown'
import { Topbar } from './components/topbar'
import { analyticsTabs, referralData, type PeriodId, type TabId } from './data'
import { fieldnoteTokens } from './tokens'

export function FieldnoteDashboard() {
  const [tab, setTab] = useState<TabId>('referrals')
  const [period, setPeriod] = useState<PeriodId>('90d')
  const data = referralData[period]
  const tabLabel = analyticsTabs.find((item) => item.id === tab)?.label ?? ''

  return (
    <div
      style={fieldnoteTokens}
      className='flex min-h-screen w-full flex-col bg-[var(--fn-bg)] text-[var(--fn-text)] antialiased min-[901px]:flex-row'
    >
      <Sidebar activeTab={tab} onTabChange={setTab} />
      <main className='flex min-w-0 flex-1 flex-col'>
        <Topbar title='Analytics' />
        <hr className='mx-5 border-0 border-t border-[var(--fn-border)] min-[901px]:mx-10' />
        <div className='p-5 min-[901px]:px-10 min-[901px]:pt-7 min-[901px]:pb-[60px]'>
          <SegmentedTabs value={tab} onChange={setTab} />
          {tab === 'referrals' ? (
            <>
              <div className='mb-[18px] flex flex-wrap items-start justify-between gap-5'>
                <div>
                  <h2 className='m-0 mb-1 text-[21px] font-extrabold'>Referral sources</h2>
                  <p className='m-0 max-w-[520px] text-[14.5px] text-[var(--fn-muted)]'>
                    How many of your people found you through the partner network?
                  </p>
                </div>
                <PeriodSelect value={period} onChange={setPeriod} />
              </div>
              <KpiGrid items={data.kpis} />
              {data.sources.length ? (
                <SourceBreakdown data={data} />
              ) : (
                <EmptyState
                  title='No referrals in this range'
                  body='Pick a shorter range, or check back after new people join.'
                />
              )}
            </>
          ) : (
            <EmptyState
              title={`${tabLabel} is empty`}
              body='Placeholder view. Data for this section will appear here once it is connected.'
            />
          )}
        </div>
      </main>
    </div>
  )
}
