import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  useUpdateUserPreference,
  useUserPreferenceQuery,
  type SidebarPreferenceItem,
} from '~/modules/identity/preferences/hooks/use-user-preference'

const DISPLAY_ITEMS: ReadonlyArray<{ id: SidebarPreferenceItem; label: string }> = [
  { id: 'recents', label: '最近访问' },
  { id: 'home', label: '首页' },
  { id: 'applications', label: '应用' },
  { id: 'desktop', label: '桌面' },
  { id: 'downloads', label: '下载' },
  { id: 'documents', label: '文档' },
]

export function DisplayForm(): React.ReactElement {
  const { data: preference, isLoading, error } = useUserPreferenceQuery()
  const updatePreference = useUpdateUserPreference()
  const [selectedDraft, setSelectedDraft] = useState<SidebarPreferenceItem[] | null>(null)

  const selectedItems = selectedDraft ?? preference?.sidebarItems ?? ['recents', 'home']

  function toggleItem(itemId: SidebarPreferenceItem, checked: boolean): void {
    const next = checked
      ? selectedItems.includes(itemId)
        ? selectedItems
        : [...selectedItems, itemId]
      : selectedItems.filter((item) => item !== itemId)
    setSelectedDraft(next)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      await updatePreference.mutateAsync({ sidebarItems: selectedItems })
      setSelectedDraft(null)
      toast.success('显示偏好已保存')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存显示偏好失败')
    }
  }

  return (
    <form onSubmit={handleSubmit} className='space-y-6'>
      <div className='space-y-3'>
        <Label className='text-base'>侧边栏显示项</Label>
        <div className='space-y-2.5'>
          {DISPLAY_ITEMS.map((item) => (
            <div key={item.id} className='flex flex-row items-center space-x-2'>
              <Checkbox
                id={`display-${item.id}`}
                checked={selectedItems.includes(item.id)}
                disabled={isLoading || updatePreference.isPending}
                onCheckedChange={(checked) => toggleItem(item.id, checked === true)}
              />
              <Label htmlFor={`display-${item.id}`} className='font-normal'>
                {item.label}
              </Label>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error instanceof Error ? error.message : '加载显示偏好失败'}
        </p>
      )}

      <Button type='submit' disabled={isLoading || updatePreference.isPending}>
        {updatePreference.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
        保存显示设置
      </Button>
    </form>
  )
}
