import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type ConfirmDeleteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: React.ReactNode
  description?: React.ReactNode
  confirmText?: string
  cancelText?: string
  onConfirm: () => void
  isLoading?: boolean
  className?: string
  confirmWord?: string
  itemCount?: number
  itemName?: string
  showWarningAlert?: boolean
  warningTitle?: string
  warningDescription?: string
}

export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = '删除',
  cancelText = '取消',
  onConfirm,
  isLoading = false,
  className,
  confirmWord,
  itemCount = 1,
  itemName = '项目',
  showWarningAlert = true,
  warningTitle = '警告',
  warningDescription = '请谨慎操作，删除后数据将无法恢复。',
}: ConfirmDeleteDialogProps) {
  const [inputValue, setInputValue] = useState('')
  const [prevOpen, setPrevOpen] = useState(open)

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (!open) {
      setInputValue('')
    }
  }

  const handleConfirm = () => {
    if (confirmWord && inputValue.trim() !== confirmWord) {
      toast.error(`请输入 "${confirmWord}" 以确认删除`)
      return
    }
    onConfirm()
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setInputValue('')
    }
    onOpenChange(newOpen)
  }

  const isDisabled = isLoading || (confirmWord ? inputValue.trim() !== confirmWord : false)

  const defaultTitle = (
    <span className='text-destructive'>
      <AlertTriangle className='me-1 inline-block stroke-destructive' size={18} /> 删除 {itemCount} 个{itemName}
    </span>
  )

  const defaultDescription = (
    <>
      确定要删除选中的 {itemCount} 个{itemName}吗？<br />
      此操作无法撤销。
    </>
  )

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className={cn(className)}>
        <AlertDialogHeader className='text-start'>
          <AlertDialogTitle>{title ?? defaultTitle}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className='space-y-4'>
              <p className='mb-2'>{description ?? defaultDescription}</p>

              {confirmWord && (
                <Label className='my-4 flex flex-col items-start gap-1.5'>
                  <span>请输入 &ldquo;{confirmWord}&rdquo; 确认：</span>
                  <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={`输入 "${confirmWord}" 确认操作`}
                    disabled={isLoading}
                  />
                </Label>
              )}

              {showWarningAlert && (
                <Alert variant='destructive'>
                  <AlertTitle>{warningTitle}</AlertTitle>
                  <AlertDescription>{warningDescription}</AlertDescription>
                </Alert>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>{cancelText}</AlertDialogCancel>
          <Button variant='destructive' onClick={handleConfirm} disabled={isDisabled}>
            {confirmText}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
