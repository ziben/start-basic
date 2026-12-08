import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BookOpen, HeartPulse } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import {
  healthMemberPreviews,
  questionPreviewSets,
  type HealthMemberId,
  type PreviewSceneId,
  type PreviewTone,
  type QuestionFilterId,
} from './homepage-data'

function getToneClass(tone: PreviewTone): string {
  switch (tone) {
    case 'attention':
      return 'bg-accent text-primary dark:bg-accent/80 dark:text-primary'
    case 'steady':
      return 'bg-chart-4/12 text-chart-4'
    case 'neutral':
      return 'bg-secondary text-muted-foreground'
  }
}

export function WorkspacePreview() {
  const [scene, setScene] = useState<PreviewSceneId>('health')
  const [memberId, setMemberId] = useState<HealthMemberId>('self')
  const [questionFilter, setQuestionFilter] = useState<QuestionFilterId>('all')

  const activeMember = healthMemberPreviews.find((item) => item.id === memberId) ?? healthMemberPreviews[0]
  const activeQuestionSet = questionPreviewSets.find((item) => item.id === questionFilter) ?? questionPreviewSets[0]

  const currentSummary = scene === 'health' ? activeMember.summary : activeQuestionSet.summary
  const currentEntries = scene === 'health' ? activeMember.entries : activeQuestionSet.entries

  return (
    <section
      aria-label='业务场景工作台预览'
      className='overflow-hidden rounded-2xl border border-border bg-card shadow-xs'
    >
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-border bg-sidebar px-4 py-3 sm:px-5'>
        <div
          role='tablist'
          aria-label='业务场景预览'
          className='inline-flex items-center rounded-lg border border-border bg-background p-0.5'
        >
          <button
            type='button'
            role='tab'
            id='preview-tab-health'
            aria-selected={scene === 'health'}
            aria-controls='preview-panel'
            onClick={() => setScene('health')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              scene === 'health'
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <HeartPulse className='size-3.5 text-primary' aria-hidden='true' />
            家庭健康
          </button>
          <button
            type='button'
            role='tab'
            id='preview-tab-question-bank'
            aria-selected={scene === 'question-bank'}
            aria-controls='preview-panel'
            onClick={() => setScene('question-bank')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              scene === 'question-bank'
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <BookOpen className='size-3.5 text-primary' aria-hidden='true' />
            题库组卷
          </button>
        </div>

        <span className='rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground'>
          示例预览
        </span>
      </div>

      <div
        id='preview-panel'
        role='tabpanel'
        aria-labelledby={scene === 'health' ? 'preview-tab-health' : 'preview-tab-question-bank'}
        className='p-4 sm:p-5'
      >
        <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
          {scene === 'health' ? (
            <div className='flex items-center gap-1.5' role='group' aria-label='切换示例家庭成员'>
              {healthMemberPreviews.map((member) => {
                const selected = member.id === activeMember.id
                return (
                  <button
                    key={member.id}
                    type='button'
                    onClick={() => setMemberId(member.id)}
                    aria-pressed={selected}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      selected
                        ? 'bg-secondary text-foreground ring-1 ring-border'
                        : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                    )}
                  >
                    {member.name}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className='flex items-center gap-1.5' role='group' aria-label='切换题库预览视图'>
              {questionPreviewSets.map((item) => {
                const selected = item.id === activeQuestionSet.id
                return (
                  <button
                    key={item.id}
                    type='button'
                    onClick={() => setQuestionFilter(item.id)}
                    aria-pressed={selected}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      selected
                        ? 'bg-secondary text-foreground ring-1 ring-border'
                        : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                    )}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          )}

          <span className='text-xs text-muted-foreground tabular-nums'>{currentSummary}</span>
        </div>

        <ul className='divide-y divide-border rounded-xl border border-border bg-background'>
          {currentEntries.map((entry) => (
            <li key={entry.id} className='flex items-start justify-between gap-3 px-4 py-3.5'>
              <div className='min-w-0 space-y-1'>
                <div className='flex items-center gap-2'>
                  <span className='text-[11px] font-medium text-muted-foreground'>{entry.category}</span>
                  <span className='text-border' aria-hidden='true'>
                    /
                  </span>
                  <span className='truncate text-sm font-semibold text-foreground'>{entry.title}</span>
                </div>
                <p className='text-xs text-muted-foreground tabular-nums'>{entry.detail}</p>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums',
                  getToneClass(entry.tone)
                )}
              >
                {entry.status}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className='flex items-center justify-between gap-3 border-t border-border bg-sidebar px-4 py-3 sm:px-5'>
        <span className='text-xs text-muted-foreground'>
          {scene === 'health' ? '支持 PC 归档分析与移动端随手记录' : '支持批量导入校对、组卷与纸质打印'}
        </span>
        {scene === 'health' ? (
          <Link
            to='/health/reports'
            className='inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
          >
            进入健康档案
            <ArrowRight className='size-3.5' aria-hidden='true' />
          </Link>
        ) : (
          <Link
            to='/question-bank'
            className='inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
          >
            进入题库工作台
            <ArrowRight className='size-3.5' aria-hidden='true' />
          </Link>
        )}
      </div>
    </section>
  )
}
