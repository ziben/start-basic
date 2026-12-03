import { FormEvent, useRef, useState, type ChangeEvent, type ReactElement } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ClipboardList, Loader2, ShieldAlert, ShieldCheck, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Checkbox } from '~/components/ui/checkbox'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Textarea } from '~/components/ui/textarea'
import { useCreateHealthPerson, useHealthPersonsQuery } from '../../shared/hooks/use-health-persons'
import {
  useCreateHealthReport,
  useExtractHealthFileText,
  usePreviewHealthReport,
  type HealthReportTypeOption,
} from '../../shared/hooks/use-health-reports'
import { detectHealthPii, maskHealthPiiText } from '../../shared/ocr/mask-health-pii'
import type { HealthReportPreview } from '../../shared/services/health-report.service'

const sampleText = `白细胞 6.21 10^9/L 3.5-9.5 正常
谷丙转氨酶 58 U/L 0-40 偏高
血红蛋白 118 g/L 130-175 偏低`

const MAX_BINARY_FILE_BYTES = 5 * 1024 * 1024
const TEXT_FILE_EXTS = new Set(['txt', 'csv', 'tsv', 'md'])

function fileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.')
  return parts.length > 1 ? (parts[parts.length - 1] ?? '') : ''
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').trim()
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

export function NewHealthReportPage(): ReactElement {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const createReport = useCreateHealthReport()
  const createPerson = useCreateHealthPerson()
  const previewReport = usePreviewHealthReport()
  const extractFileText = useExtractHealthFileText()
  const { data: persons = [] } = useHealthPersonsQuery()
  const [title, setTitle] = useState('年度体检报告')
  const [personId, setPersonId] = useState('')
  const [newPersonName, setNewPersonName] = useState('')
  const [examDate, setExamDate] = useState('')
  const [institution, setInstitution] = useState('')
  const [reportType, setReportType] = useState<HealthReportTypeOption>('ANNUAL_EXAM')
  const [summaryText, setSummaryText] = useState('')
  const [sourceFileName, setSourceFileName] = useState('')
  const [ocrText, setOcrText] = useState('')
  const [preview, setPreview] = useState<HealthReportPreview | null>(null)
  const [previewedText, setPreviewedText] = useState('')
  const [acknowledgedSkipped, setAcknowledgedSkipped] = useState(false)

  const piiDetection = detectHealthPii(ocrText)
  const previewStale = preview !== null && previewedText !== ocrText
  const confirmDisabled =
    !preview ||
    previewStale ||
    (preview.skippedLines.length > 0 && !acknowledgedSkipped) ||
    createReport.isPending ||
    createPerson.isPending

  function handleMaskPii(): void {
    const result = maskHealthPiiText(ocrText)
    if (result.maskedCount === 0) {
      toast.info('未检测到需要脱敏的身份证号、手机号或住址信息')
      return
    }
    setOcrText(result.maskedText)
    toast.success(`已脱敏 ${result.maskedCount} 处敏感信息（${result.categories.join('、')}）`)
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const ext = fileExtension(file.name)
    const isTextFile = TEXT_FILE_EXTS.has(ext) || file.type.startsWith('text/')

    setSourceFileName(file.name)
    if (title === '年度体检报告') {
      const candidate = stripExtension(file.name)
      if (candidate) setTitle(candidate)
    }

    try {
      if (isTextFile) {
        const text = await file.text()
        if (!text.trim()) {
          toast.error('上传的文本文件为空')
          return
        }
        setOcrText(text.slice(0, 20_000))
        toast.success(`已读取 ${file.name}，请点击「解析预览」校验指标`)
        return
      }

      if (file.size > MAX_BINARY_FILE_BYTES) {
        toast.error('图片或 PDF 文件不能超过 5 MB')
        return
      }

      const fileBase64 = arrayBufferToBase64(await file.arrayBuffer())
      const extracted = await extractFileText.mutateAsync({
        fileName: file.name,
        mimeType: file.type || undefined,
        fileBase64,
      })
      setOcrText(extracted.text.slice(0, 20_000))
      toast.success(`已完成 ${file.name} 文本提取，请点击「解析预览」校验指标`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '读取或识别文件失败')
    }
  }

  async function handlePreview(): Promise<void> {
    if (!ocrText.trim()) {
      toast.error('请先粘贴 OCR 文本')
      return
    }
    try {
      const result = await previewReport.mutateAsync({ ocrText, sourceFileName: sourceFileName || undefined })
      setPreview(result)
      setPreviewedText(ocrText)
      setAcknowledgedSkipped(false)
      if (result.metricCount === 0) {
        toast.error('未能从 OCR 文本中解析出体检指标，请检查文本格式')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '解析预览失败')
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (confirmDisabled) return

    try {
      let selectedPersonId = personId
      if (!selectedPersonId && newPersonName.trim()) {
        const person = await createPerson.mutateAsync({ name: newPersonName })
        selectedPersonId = person.id
        setPersonId(person.id)
        setNewPersonName('')
      }
      if (!selectedPersonId) {
        toast.error('请先选择或新建健康档案人员')
        return
      }

      const report = await createReport.mutateAsync({
        title,
        personId: selectedPersonId,
        examDate: examDate || undefined,
        ...(institution.trim() ? { institution: institution.trim() } : {}),
        ...(reportType !== 'ANNUAL_EXAM' ? { reportType } : {}),
        ...(summaryText.trim() ? { summaryText: summaryText.trim() } : {}),
        sourceFileName: sourceFileName || undefined,
        ocrText,
      })
      toast.success('体检报告已入库')
      await navigate({ to: '/health/reports/$reportId', params: { reportId: report.id } })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建体检报告失败')
    }
  }

  return (
    <AppHeaderMain fixed>
      <div className='mb-4'>
        <h2 className='text-2xl font-bold tracking-tight'>新建体检识别</h2>
        <p className='text-muted-foreground'>支持手动粘贴、TXT/CSV/TSV 报告导入或接入外部 OCR 识别</p>
      </div>

      <Card className='max-w-4xl'>
        <CardHeader>
          <CardTitle className='flex items-center text-base'>
            <ClipboardList className='mr-2 h-4 w-4' />
            报告信息
          </CardTitle>
          <CardDescription>导入文件或粘贴体检文本后，先解析预览并确认指标再入库</CardDescription>
        </CardHeader>
        <CardContent>
          <form className='space-y-4' onSubmit={handleSubmit}>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='personId'>健康档案人员</Label>
                <Select
                  value={personId || '__NONE__'}
                  onValueChange={(value) => setPersonId(value === '__NONE__' ? '' : value)}
                >
                  <SelectTrigger id='personId' className='w-full'>
                    <SelectValue placeholder='选择人员' />
                  </SelectTrigger>
                  <SelectContent position='popper'>
                    <SelectItem value='__NONE__'>选择人员</SelectItem>
                    {persons.map((person) => (
                      <SelectItem key={person.id} value={person.id}>
                        {person.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='newPersonName'>新建人员</Label>
                <Input
                  id='newPersonName'
                  value={newPersonName}
                  onChange={(event) => setNewPersonName(event.target.value)}
                  placeholder='没有人员时填写姓名'
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='title'>报告标题</Label>
                <Input id='title' value={title} onChange={(event) => setTitle(event.target.value)} required />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='examDate'>体检日期</Label>
                <Input
                  id='examDate'
                  type='date'
                  value={examDate}
                  onChange={(event) => setExamDate(event.target.value)}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='institution'>体检/就诊机构</Label>
                <Input
                  id='institution'
                  value={institution}
                  onChange={(event) => setInstitution(event.target.value)}
                  placeholder='例如：协和医院体检中心'
                  maxLength={120}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='reportType'>报告类型</Label>
                <Select value={reportType} onValueChange={(value) => setReportType(value as HealthReportTypeOption)}>
                  <SelectTrigger id='reportType' className='w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position='popper'>
                    <SelectItem value='ANNUAL_EXAM'>年度体检</SelectItem>
                    <SelectItem value='OUTPATIENT_LAB'>门诊化验</SelectItem>
                    <SelectItem value='IMAGING'>影像超声</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-2'>
                <Label htmlFor='sourceFileName'>来源文件名</Label>
                <Input
                  id='sourceFileName'
                  value={sourceFileName}
                  onChange={(event) => setSourceFileName(event.target.value)}
                  placeholder='例如 2026体检报告.csv'
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='healthReportFile'>上传报告文件</Label>
                <div className='flex items-center gap-2'>
                  <input
                    ref={fileInputRef}
                    id='healthReportFile'
                    type='file'
                    accept='.txt,.csv,.tsv,.md,.png,.jpg,.jpeg,.webp,.pdf'
                    onChange={(event) => void handleFileSelect(event)}
                    className='sr-only'
                  />
                  <Button
                    type='button'
                    variant='outline'
                    disabled={extractFileText.isPending}
                    onClick={() => fileInputRef.current?.click()}
                    className='w-full justify-start'
                  >
                    {extractFileText.isPending ? (
                      <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                    ) : (
                      <Upload className='mr-2 h-4 w-4' />
                    )}
                    {extractFileText.isPending ? '正在识别文件...' : '选择 TXT / CSV / 图片 / PDF'}
                  </Button>
                </div>
              </div>
            </div>

            <div className='space-y-2'>
              <Label htmlFor='summaryText'>总检结论 / 医嘱摘要（可选）</Label>
              <Textarea
                id='summaryText'
                value={summaryText}
                onChange={(event) => setSummaryText(event.target.value)}
                placeholder='可记录医生总检结论或复查建议'
                rows={2}
                maxLength={4000}
              />
            </div>

            {piiDetection.hasPii && (
              <Alert>
                <ShieldAlert className='h-4 w-4' />
                <AlertTitle>检测到隐私敏感信息</AlertTitle>
                <AlertDescription className='flex flex-wrap items-center justify-between gap-2'>
                  <span>
                    文本中包含 {piiDetection.count} 处敏感字段（{piiDetection.categories.join('、')}），建议入库前脱敏。
                  </span>
                  <Button type='button' variant='outline' size='sm' onClick={handleMaskPii}>
                    <ShieldCheck className='mr-1.5 h-3.5 w-3.5' />
                    立即脱敏
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            <div className='space-y-2'>
              <div className='flex items-center justify-between'>
                <Label htmlFor='ocrText'>OCR 文本</Label>
                <div className='flex items-center gap-1'>
                  <Button type='button' variant='ghost' size='sm' onClick={handleMaskPii} disabled={!ocrText.trim()}>
                    <ShieldCheck className='mr-1 h-3.5 w-3.5' />
                    敏感信息脱敏
                  </Button>
                  <Button type='button' variant='ghost' size='sm' onClick={() => setOcrText(sampleText)}>
                    填入示例
                  </Button>
                </div>
              </div>
              <Textarea
                id='ocrText'
                value={ocrText}
                onChange={(event) => setOcrText(event.target.value)}
                placeholder='每行一个指标，支持空格或逗号分隔，例如：白细胞,6.21,10^9/L,3.5-9.5,正常'
                className='min-h-60 font-mono text-sm'
                required
              />
            </div>
            <div className='flex justify-end gap-2'>
              <Button type='button' variant='outline' onClick={() => void navigate({ to: '/health/reports' })}>
                返回
              </Button>
              <Button
                type='button'
                variant='outline'
                disabled={previewReport.isPending || extractFileText.isPending}
                onClick={() => void handlePreview()}
              >
                {previewReport.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                解析预览
              </Button>
              <Button type='submit' disabled={confirmDisabled}>
                {(createReport.isPending || createPerson.isPending) && (
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                )}
                确认入库
              </Button>
            </div>
          </form>

          {preview && (
            <div className='mt-6 space-y-4 border-t pt-4' data-testid='parse-preview'>
              <div className='flex items-center justify-between'>
                <h3 className='text-sm font-semibold'>解析预览</h3>
                <span className='text-sm text-muted-foreground'>共识别 {preview.metricCount} 项指标</span>
              </div>
              {previewStale && (
                <p className='text-sm text-amber-600 dark:text-amber-400'>
                  OCR 文本已修改，预览结果失效，请重新解析后再确认入库。
                </p>
              )}
              {preview.metrics.length > 0 && (
                <div className='overflow-x-auto'>
                  <table className='w-full text-sm'>
                    <thead>
                      <tr className='border-b text-left text-muted-foreground'>
                        <th className='py-1.5 pr-2 font-medium'>指标</th>
                        <th className='py-1.5 pr-2 font-medium'>原文</th>
                        <th className='py-1.5 pr-2 font-medium'>结果</th>
                        <th className='py-1.5 pr-2 font-medium'>单位</th>
                        <th className='py-1.5 pr-2 font-medium'>参考范围</th>
                        <th className='py-1.5 font-medium'>标记</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.metrics.map((metric) => (
                        <tr key={metric.rawLine} className='border-b last:border-b-0'>
                          <td className='py-1.5 pr-2'>{metric.rawName}</td>
                          <td className='py-1.5 pr-2 font-mono text-xs text-muted-foreground'>{metric.rawLine}</td>
                          <td className='py-1.5 pr-2'>{metric.valueText}</td>
                          <td className='py-1.5 pr-2'>{metric.unit ?? '-'}</td>
                          <td className='py-1.5 pr-2'>{metric.referenceRange ?? '-'}</td>
                          <td className='py-1.5'>{metric.flag}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {preview.skippedLines.length > 0 && (
                <div className='space-y-2'>
                  <p className='text-sm text-amber-600 dark:text-amber-400'>
                    以下 {preview.skippedLines.length} 行未能解析，入库后将不包含这些内容：
                  </p>
                  <ul className='space-y-1'>
                    {preview.skippedLines.map((line) => (
                      <li key={line.rawLine} className='text-xs text-muted-foreground'>
                        <span className='mr-2'>{line.reason}</span>
                        <span className='font-mono'>{line.rawLine}</span>
                      </li>
                    ))}
                  </ul>
                  <div className='flex items-center gap-2'>
                    <Checkbox
                      id='acknowledgeSkipped'
                      checked={acknowledgedSkipped}
                      onCheckedChange={(checked) => setAcknowledgedSkipped(checked === true)}
                    />
                    <Label htmlFor='acknowledgeSkipped' className='cursor-pointer font-normal'>
                      我已确认上述无法解析的行可以遗漏
                    </Label>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </AppHeaderMain>
  )
}
