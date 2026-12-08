import { useState } from 'react'
import { Bookmark, ChevronDown, Menu, X } from 'lucide-react'
import { cn } from '~/shared/lib/utils'
import { analyticsTabs, footerNav, navSections, primaryNav, workspace, type TabId } from '../data'
import { ArrowUpRight, navIcons } from '../icons'
import { easeTransition, focusRing } from '../tokens'
import { Avatar } from './avatar'

const navItemClass = cn(
  'flex w-full items-center gap-2.5 rounded-md px-2.5 py-[9px] text-left text-[14.5px] font-semibold text-[var(--fn-text)] hover:bg-black/5',
  easeTransition,
  focusRing
)

function NavItem({ icon, label, external }: { icon: string; label: string; external?: boolean }) {
  const Icon = navIcons[icon]
  return (
    <a href='#' onClick={(event) => event.preventDefault()} className={navItemClass}>
      <Icon className='size-[18px] shrink-0' strokeWidth={2} />
      <span className='flex-1'>{label}</span>
      {external && <ArrowUpRight className='size-3.5 text-[var(--fn-faint)]' strokeWidth={2.2} />}
    </a>
  )
}

interface SidebarProps {
  activeTab: TabId
  onTabChange: (tab: TabId) => void
}

export function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  const [open, setOpen] = useState(false)

  return (
    <aside className='flex shrink-0 flex-col border-b border-[var(--fn-border)] bg-[var(--fn-sidebar)] px-4 pt-4 min-[901px]:sticky min-[901px]:top-0 min-[901px]:h-screen min-[901px]:w-[280px] min-[901px]:overflow-y-auto min-[901px]:border-r min-[901px]:border-b-0 min-[901px]:px-5 min-[901px]:pt-5'>
      <div className='mb-4 flex items-center gap-3 min-[901px]:mb-5'>
        <div className='flex flex-1 items-center gap-2.5 rounded-full border border-[var(--fn-border)] bg-[var(--fn-bg)] px-3 py-2'>
          <Avatar name={workspace.owner} size={28} />
          <span className='text-[14.5px] font-semibold'>{workspace.owner}</span>
        </div>
        <button
          type='button'
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls='fn-sidebar-nav'
          onClick={() => setOpen((value) => !value)}
          className={cn('rounded-md p-2 hover:bg-black/5 min-[901px]:hidden', easeTransition, focusRing)}
        >
          {open ? <X className='size-5' /> : <Menu className='size-5' />}
        </button>
      </div>

      <div
        id='fn-sidebar-nav'
        className={cn('flex-1 flex-col pb-4 min-[901px]:flex min-[901px]:pb-0', open ? 'flex' : 'hidden')}
      >
        <nav aria-label='Primary' className='mb-4 flex flex-col gap-0.5'>
          {primaryNav.map((item) => (
            <NavItem key={item.id} icon={item.icon} label={item.label} external={'external' in item} />
          ))}
        </nav>

        <button
          type='button'
          className={cn(
            'mb-[22px] flex items-center justify-center gap-2 rounded-md bg-[var(--fn-accent)] px-3.5 py-[11px] text-[14.5px] font-bold text-white shadow-[0_8px_16px_-10px_rgba(199,78,20,0.6)] hover:bg-[var(--fn-accent-hover)] active:translate-y-px',
            easeTransition,
            focusRing
          )}
        >
          Create
          <ChevronDown className='size-3.5' strokeWidth={2.5} />
        </button>

        {navSections.map((section) => (
          <div key={section.label} className='mb-1'>
            <div className='mt-1.5 px-2.5 py-1.5 text-[11px] font-bold tracking-[.06em] text-[var(--fn-faint)] uppercase'>
              {section.label}
            </div>
            <div className='flex flex-col gap-px'>
              {section.items.map((item) => (
                <NavItem key={item.id} icon={item.icon} label={item.label} />
              ))}
            </div>
            {section.label === 'Audience' && (
              <div role='tablist' aria-label='Analytics views' className='mt-0.5 mb-2.5 flex flex-col gap-px'>
                {analyticsTabs.map((tab) => {
                  const active = tab.id === activeTab
                  return (
                    <button
                      key={tab.id}
                      type='button'
                      role='tab'
                      aria-selected={active}
                      onClick={() => onTabChange(tab.id)}
                      className={cn(
                        'rounded-md py-2 pr-2.5 pl-[38px] text-left text-sm',
                        easeTransition,
                        focusRing,
                        active
                          ? 'bg-[var(--fn-chip-active)] font-bold text-[var(--fn-text)]'
                          : 'font-medium text-[var(--fn-muted)] hover:bg-black/5 hover:text-[var(--fn-text)]'
                      )}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        ))}

        <div className='mt-auto flex flex-col gap-0.5 border-t border-[var(--fn-border)] pt-3 pb-[18px] max-[900px]:hidden'>
          {footerNav.map((item) => (
            <NavItem key={item.id} icon={item.icon} label={item.label} />
          ))}
        </div>
      </div>

      <div className='-mx-5 hidden items-center justify-between bg-[var(--fn-text)] px-5 py-3.5 text-sm font-bold text-white min-[901px]:flex'>
        <span className='flex items-center gap-2'>
          <span className='flex size-6 items-center justify-center rounded-md bg-[var(--fn-accent)]'>
            <Bookmark className='size-3.5' fill='currentColor' />
          </span>
          {workspace.brand}
        </span>
        <span className='text-xs font-semibold text-[#c9c9cf]'>{workspace.plan}</span>
      </div>
    </aside>
  )
}
