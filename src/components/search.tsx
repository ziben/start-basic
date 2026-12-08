import { useSyncExternalStore } from 'react'
import { SearchIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { useSearch } from '@/shared/context/search-provider'
import { Button } from './ui/button'

type SearchProps = {
  className?: string
  type?: React.HTMLInputTypeAttribute
  placeholder?: string
}

const emptySubscribe = () => () => {}

function getIsMacClient(): boolean {
  if (typeof navigator === 'undefined') return true
  return /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)
}

export function Search({ className = '', placeholder = '搜索' }: SearchProps) {
  const { setOpen } = useSearch()
  const isMac = useSyncExternalStore(emptySubscribe, getIsMacClient, () => true)

  return (
    <Button
      variant='outline'
      className={cn(
        'group relative h-9 w-full flex-1 justify-start rounded-md border border-border bg-background text-sm font-medium text-muted-foreground shadow-none hover:bg-accent/50 hover:text-foreground sm:w-48 sm:pe-14 md:flex-none lg:w-64 xl:w-72',
        className
      )}
      onClick={() => setOpen(true)}
    >
      <SearchIcon
        aria-hidden='true'
        className='absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground group-hover:text-foreground'
      />
      <span className='ms-6 truncate'>{placeholder}</span>
      <kbd className='pointer-events-none absolute end-2 top-1/2 hidden h-5 -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-secondary px-1.5 font-mono text-[10px] font-medium text-muted-foreground select-none sm:flex'>
        {isMac ? (
          <>
            <span className='text-[10px]'>⌘</span>K
          </>
        ) : (
          'Ctrl+K'
        )}
      </kbd>
    </Button>
  )
}
