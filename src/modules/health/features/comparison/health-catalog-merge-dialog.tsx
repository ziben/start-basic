import { useState, type FormEvent, type ReactElement } from 'react'
import { GitMerge, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { useHealthCatalogQuery, useMergeHealthCatalog } from '../../shared/hooks/use-health-reports'

interface HealthCatalogMergeDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

export function HealthCatalogMergeDialog({ open, onOpenChange }: HealthCatalogMergeDialogProps): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-2xl'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <GitMerge className='h-4 w-4' />
            指标归并管理
          </DialogTitle>
          <DialogDescription>
            将未自动归类的异名指标合并到标准体检指标，合并后历史数据与后续新导入报告将自动对齐
          </DialogDescription>
        </DialogHeader>
        {open && <HealthCatalogMergeContent onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function HealthCatalogMergeContent({ onClose }: { onClose: () => void }): ReactElement {
  const { data, isLoading, error } = useHealthCatalogQuery(true)
  const mergeMutation = useMergeHealthCatalog()
  const [sourceCatalogId, setSourceCatalogId] = useState('')
  const [targetCode, setTargetCode] = useState('')

  const items = data?.items ?? []
  const standardOptions = data?.standardOptions ?? []
  const customItems = items.filter((item) => !item.isStandard)
  const candidateSources = customItems.length > 0 ? customItems : items

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!sourceCatalogId || !targetCode) return
    try {
      const result = await mergeMutation.mutateAsync({ sourceCatalogId, targetCode })
      toast.success(`已归并 ${result.mergedCount} 条历史记录至「${result.targetCatalog.name}」`)
      setSourceCatalogId('')
      setTargetCode('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '指标归并失败')
    }
  }

  return (
    <div className='space-y-4'>
      {isLoading && <div className='py-6 text-center text-sm text-muted-foreground'>正在加载指标目录...</div>}
      {error && <div className='text-sm text-destructive'>{error.message}</div>}

      {!isLoading && !error && (
        <>
          <form onSubmit={handleSubmit} className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='mergeSourceCatalog'>待归并指标</Label>
                <Select value={sourceCatalogId || undefined} onValueChange={setSourceCatalogId}>
                  <SelectTrigger id='mergeSourceCatalog' className='w-full'>
                    <SelectValue placeholder='选择待归并指标' />
                  </SelectTrigger>
                  <SelectContent position='popper'>
                    {candidateSources.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} ({item.usageCount} 条{item.isStandard ? ' · 标准项' : ' · 未归类'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='mergeTargetCode'>归并至标准指标</Label>
                <Select value={targetCode || undefined} onValueChange={setTargetCode}>
                  <SelectTrigger id='mergeTargetCode' className='w-full'>
                    <SelectValue placeholder='选择目标标准指标' />
                  </SelectTrigger>
                  <SelectContent position='popper'>
                    {standardOptions.map((opt) => (
                      <SelectItem key={opt.code} value={opt.code}>
                        [{opt.category}] {opt.name}
                        {opt.defaultUnit ? ` (${opt.defaultUnit})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type='button' variant='outline' onClick={onClose}>
                关闭
              </Button>
              <Button type='submit' disabled={mergeMutation.isPending || !sourceCatalogId || !targetCode}>
                {mergeMutation.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                执行归并
              </Button>
            </DialogFooter>
          </form>

          <div className='max-h-56 space-y-2 overflow-y-auto border-t pt-3'>
            <div className='text-xs font-medium text-muted-foreground'>
              当前档案已使用指标（共 {items.length} 项，未归类 {customItems.length} 项）
            </div>
            {items.length === 0 ? (
              <div className='text-sm text-muted-foreground'>暂无已入库指标</div>
            ) : (
              <div className='space-y-1.5'>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className='flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs'
                  >
                    <div className='flex items-center gap-2'>
                      <span className='font-medium'>{item.name}</span>
                      <Badge variant={item.isStandard ? 'outline' : 'secondary'}>
                        {item.category ?? '未分类'}
                      </Badge>
                      {item.defaultUnit && <span className='text-muted-foreground'>{item.defaultUnit}</span>}
                    </div>
                    <span className='text-muted-foreground'>{item.usageCount} 条记录</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
