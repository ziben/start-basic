import { createContext, useCallback, useContext, useEffect, useState, useMemo, lazy, Suspense } from 'react'

const CommandMenu = lazy(() => import('@/components/command-menu').then((m) => ({ default: m.CommandMenu })))

type SearchContextType = {
  open: boolean
  setOpen: React.Dispatch<React.SetStateAction<boolean>>
}

const SearchContext = createContext<SearchContextType | null>(null)

type SearchProviderProps = Readonly<{
  children: React.ReactNode
}>

export function SearchProvider({ children }: SearchProviderProps) {
  const [open, setOpenState] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)

  const setOpen: React.Dispatch<React.SetStateAction<boolean>> = useCallback((value) => {
    setOpenState((prev) => {
      const next = typeof value === 'function' ? value(prev) : value
      if (next) setHasOpened(true)
      return next
    })
  }, [])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [setOpen])

  const contextValue = useMemo(() => ({ open, setOpen }), [open, setOpen])

  return (
    <SearchContext.Provider value={contextValue}>
      {children}
      {hasOpened && (
        <Suspense fallback={null}>
          <CommandMenu />
        </Suspense>
      )}
    </SearchContext.Provider>
  )
}

export const useSearch = () => {
  const searchContext = useContext(SearchContext)

  if (!searchContext) {
    throw new Error('useSearch has to be used within SearchProvider')
  }

  return searchContext
}
