import type { ReactElement } from 'react'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'

interface ReportRawOcrDialogProps {
  readonly open: boolean
  readonly sourceFileName?: string | null
  readonly ocrText?: string | null
  readonly onOpenChange: (open: boolean) => void
}

export function ReportRawOcrDialog({
  open,
  sourceFileName,
  ocrText,
  onOpenChange,
}: ReportRawOcrDialogProps): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-2xl'>
        <DialogHeader>
          <DialogTitle>原始 OCR 文本</DialogTitle>
          <DialogDescription>
            {sourceFileName ? `来源文件：${sourceFileName}` : '手动录入或识别提取的原始文本'}
          </DialogDescription>
        </DialogHeader>
        <pre className='max-h-[60vh] overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap'>
          {ocrText || '无原始文本'}
        </pre>
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
