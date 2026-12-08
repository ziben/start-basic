import { Bookmark } from 'lucide-react'

type ShellBrandProps = {
  name: string
  plan: string
}

export function ShellBrand({ name, plan }: ShellBrandProps) {
  return (
    <div className='-mx-5 -mb-3 flex items-center justify-between bg-[#1c1c1e] px-5 py-3.5 text-sm font-bold text-white group-data-[collapsible=icon]:hidden'>
      <span className='flex min-w-0 items-center gap-2'>
        <span className='flex size-6 shrink-0 items-center justify-center rounded-md bg-primary'>
          <Bookmark className='size-3.5' fill='currentColor' aria-hidden='true' />
        </span>
        <span className='truncate'>{name}</span>
      </span>
      <span className='shrink-0 text-xs font-semibold text-[#c9c9cf]'>{plan}</span>
    </div>
  )
}
