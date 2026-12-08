import { useState } from 'react'
import { Bell, ChevronDown, MessageSquare, Moon, Search, Sun } from 'lucide-react'
import { cn } from '~/shared/lib/utils'
import { workspace } from '../data'
import { easeTransition, focusRing } from '../tokens'
import { Avatar } from './avatar'

const iconButton = cn(
  'relative flex items-center justify-center rounded-md p-1 text-[var(--fn-text)] hover:bg-black/5 active:translate-y-px',
  easeTransition,
  focusRing
)

export function Topbar({ title }: { title: string }) {
  const [light, setLight] = useState(true)
  const [unread, setUnread] = useState(1)

  return (
    <header className='flex items-center justify-between gap-4 px-5 py-5 min-[901px]:px-10 min-[901px]:pt-[26px] min-[901px]:pb-5'>
      <h1 className='m-0 text-[30px] font-extrabold tracking-[-0.01em]'>{title}</h1>
      <div className='flex items-center gap-3 sm:gap-[18px]'>
        <button
          type='button'
          aria-label='Toggle theme'
          aria-pressed={!light}
          onClick={() => setLight((v) => !v)}
          className={iconButton}
        >
          {light ? <Sun className='size-[19px]' /> : <Moon className='size-[19px]' />}
        </button>
        <button type='button' aria-label='Search' className={iconButton}>
          <Search className='size-[19px]' />
        </button>
        <button type='button' aria-label='Messages' className={cn(iconButton, 'max-sm:hidden')}>
          <MessageSquare className='size-[19px]' />
        </button>
        <button
          type='button'
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          onClick={() => setUnread(0)}
          className={iconButton}
        >
          <Bell className='size-[19px]' />
          {unread > 0 && (
            <span className='absolute -top-1 -right-1.5 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[var(--fn-danger)] px-[3px] text-[10px] font-bold text-white'>
              {unread}
            </span>
          )}
        </button>
        <button type='button' aria-label='Account menu' className={cn(iconButton, 'gap-1')}>
          <Avatar name={workspace.owner} size={32} />
          <ChevronDown className='size-3 text-[var(--fn-faint)]' strokeWidth={2.5} />
        </button>
      </div>
    </header>
  )
}
