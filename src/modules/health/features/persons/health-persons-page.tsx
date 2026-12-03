import { useState, type FormEvent, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, HeartPulse, Loader2, Pencil, Plus, RotateCcw, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '~/components/confirm-dialog'
import { AppHeaderMain } from '~/components/layout/app-header-main'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { Textarea } from '~/components/ui/textarea'
import {
  useCreateHealthPerson,
  useDeleteHealthPerson,
  useDeletedHealthPersonsQuery,
  useHealthPersonsQuery,
  useRestoreHealthPerson,
  useUpdateHealthPerson,
} from '../../shared/hooks/use-health-persons'

interface PersonEditDraft {
  readonly id: string
  readonly name: string
  readonly gender: string
  readonly birthDate: string
  readonly relationLabel: string
  readonly heightCm: string
  readonly bloodType: string
  readonly allergiesText: string
  readonly chronicText: string
  readonly note: string
}

function parseCommaTags(raw: string): string[] {
  return raw
    .split(/[,，、]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function HealthPersonsPage(): ReactElement {
  const { data: persons = [], error, isLoading } = useHealthPersonsQuery()
  const createPerson = useCreateHealthPerson()
  const updatePerson = useUpdateHealthPerson()
  const deletePerson = useDeleteHealthPerson()

  const [name, setName] = useState('')
  const [gender, setGender] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [relationLabel, setRelationLabel] = useState('')
  const [heightCm, setHeightCm] = useState('')
  const [bloodType, setBloodType] = useState('')
  const [allergiesText, setAllergiesText] = useState('')
  const [chronicText, setChronicText] = useState('')
  const [note, setNote] = useState('')

  const [editing, setEditing] = useState<PersonEditDraft | null>(null)
  const [deletingPerson, setDeletingPerson] = useState<{ id: string; name: string } | null>(null)
  const [trashOpen, setTrashOpen] = useState(false)

  async function handleCreate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      const parsedHeight = heightCm.trim() ? Number(heightCm) : undefined
      const allergies = parseCommaTags(allergiesText)
      const chronicConditions = parseCommaTags(chronicText)

      await createPerson.mutateAsync({
        name,
        gender: gender || undefined,
        birthDate: birthDate || undefined,
        relationLabel: relationLabel || undefined,
        heightCm: parsedHeight && Number.isFinite(parsedHeight) ? parsedHeight : undefined,
        bloodType: bloodType || undefined,
        allergies: allergies.length > 0 ? allergies : undefined,
        chronicConditions: chronicConditions.length > 0 ? chronicConditions : undefined,
        note: note || undefined,
      })
      setName('')
      setGender('')
      setBirthDate('')
      setRelationLabel('')
      setHeightCm('')
      setBloodType('')
      setAllergiesText('')
      setChronicText('')
      setNote('')
      toast.success('人员档案已创建')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '创建人员档案失败')
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!editing) return
    try {
      const parsedHeight = editing.heightCm.trim() ? Number(editing.heightCm) : null
      await updatePerson.mutateAsync({
        personId: editing.id,
        name: editing.name,
        gender: editing.gender || null,
        birthDate: editing.birthDate || null,
        relationLabel: editing.relationLabel || null,
        heightCm: parsedHeight !== null && Number.isFinite(parsedHeight) ? parsedHeight : null,
        bloodType: editing.bloodType || null,
        allergies: parseCommaTags(editing.allergiesText),
        chronicConditions: parseCommaTags(editing.chronicText),
        note: editing.note || null,
      })
      setEditing(null)
      toast.success('人员档案已更新')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '更新人员档案失败')
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deletingPerson) return
    try {
      await deletePerson.mutateAsync(deletingPerson.id)
      setDeletingPerson(null)
      toast.success('人员档案已移入回收站')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除人员档案失败')
    }
  }

  return (
    <AppHeaderMain fixed>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>人员档案</h2>
          <p className='text-muted-foreground'>维护本人及家庭成员的健康档案与慢病基础信息</p>
        </div>
        <div className='flex gap-2'>
          <Button type='button' variant='outline' onClick={() => setTrashOpen(true)}>
            <Trash2 className='mr-2 h-4 w-4' />
            回收站
          </Button>
          <Button asChild variant='outline'>
            <Link to='/health/reports'>体检报告</Link>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant='destructive' className='mb-4'>
          <AlertCircle />
          <AlertTitle>人员档案加载失败</AlertTitle>
          <AlertDescription>{error instanceof Error ? error.message : '请稍后重试'}</AlertDescription>
        </Alert>
      )}

      <Card className='mb-4'>
        <CardHeader>
          <CardTitle className='text-base'>新增人员</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              <div className='space-y-2'>
                <Label htmlFor='personName'>姓名</Label>
                <Input
                  id='personName'
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder='请输入姓名'
                  maxLength={50}
                  required
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='personGender'>性别</Label>
                <Select
                  value={gender || '__EMPTY__'}
                  onValueChange={(value) => setGender(value === '__EMPTY__' ? '' : value)}
                >
                  <SelectTrigger id='personGender' className='w-full'>
                    <SelectValue placeholder='未填写' />
                  </SelectTrigger>
                  <SelectContent position='popper'>
                    <SelectItem value='__EMPTY__'>未填写</SelectItem>
                    <SelectItem value='女'>女</SelectItem>
                    <SelectItem value='男'>男</SelectItem>
                    <SelectItem value='其他'>其他</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='personBirthDate'>出生日期</Label>
                <Input
                  id='personBirthDate'
                  type='date'
                  value={birthDate}
                  onChange={(event) => setBirthDate(event.target.value)}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='personRelation'>关系</Label>
                <Input
                  id='personRelation'
                  value={relationLabel}
                  onChange={(event) => setRelationLabel(event.target.value)}
                  placeholder='例如：本人、父亲'
                  maxLength={30}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='personHeight'>身高 (cm)</Label>
                <Input
                  id='personHeight'
                  type='number'
                  step='0.1'
                  min='30'
                  max='260'
                  value={heightCm}
                  onChange={(event) => setHeightCm(event.target.value)}
                  placeholder='例如：170'
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='personBloodType'>血型</Label>
                <Select
                  value={bloodType || '__EMPTY__'}
                  onValueChange={(value) => setBloodType(value === '__EMPTY__' ? '' : value)}
                >
                  <SelectTrigger id='personBloodType' className='w-full'>
                    <SelectValue placeholder='未填写' />
                  </SelectTrigger>
                  <SelectContent position='popper'>
                    <SelectItem value='__EMPTY__'>未填写</SelectItem>
                    <SelectItem value='A'>A 型</SelectItem>
                    <SelectItem value='B'>B 型</SelectItem>
                    <SelectItem value='AB'>AB 型</SelectItem>
                    <SelectItem value='O'>O 型</SelectItem>
                    <SelectItem value='其他'>其他</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='personAllergies'>过敏史</Label>
                <Input
                  id='personAllergies'
                  value={allergiesText}
                  onChange={(event) => setAllergiesText(event.target.value)}
                  placeholder='逗号分隔，如：青霉素，海鲜'
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='personChronic'>慢病标签</Label>
                <Input
                  id='personChronic'
                  value={chronicText}
                  onChange={(event) => setChronicText(event.target.value)}
                  placeholder='逗号分隔，如：高血压，甲状腺结节'
                />
              </div>
            </div>
            <div className='space-y-2'>
              <Label htmlFor='personNote'>备注</Label>
              <Textarea
                id='personNote'
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder='可记录手术史、家族史等档案备注'
                maxLength={500}
                rows={2}
              />
            </div>
            <div className='flex justify-end'>
              <Button type='submit' disabled={createPerson.isPending || !name.trim()}>
                {createPerson.isPending ? (
                  <Loader2 className='mr-2 h-4 w-4 animate-spin' />
                ) : (
                  <Plus className='mr-2 h-4 w-4' />
                )}
                新增人员
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className='flex items-center text-base'>
            <Users className='mr-2 h-4 w-4' />
            人员列表
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>姓名</TableHead>
                <TableHead>关系 / 基本信息</TableHead>
                <TableHead>过敏与慢病</TableHead>
                <TableHead>报告数</TableHead>
                <TableHead>备注</TableHead>
                <TableHead className='text-right'>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {persons.map((person) => (
                <TableRow key={person.id}>
                  <TableCell className='font-medium'>
                    <Link
                      to='/health/persons/$personId'
                      params={{ personId: person.id }}
                      className='text-primary hover:underline'
                    >
                      {person.name}
                    </Link>
                  </TableCell>
                  <TableCell className='text-sm text-muted-foreground'>
                    {[
                      person.relationLabel,
                      person.gender,
                      person.birthDate ? new Date(person.birthDate).toLocaleDateString('zh-CN') : null,
                      person.heightCm ? `${person.heightCm}cm` : null,
                      person.bloodType ? `${person.bloodType}型` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || '-'}
                  </TableCell>
                  <TableCell>
                    <div className='flex flex-wrap gap-1'>
                      {person.allergies.map((tag) => (
                        <Badge key={`a-${tag}`} variant='destructive' className='text-xs'>
                          过敏:{tag}
                        </Badge>
                      ))}
                      {person.chronicConditions.map((tag) => (
                        <Badge key={`c-${tag}`} variant='secondary' className='text-xs'>
                          {tag}
                        </Badge>
                      ))}
                      {person.allergies.length === 0 && person.chronicConditions.length === 0 && (
                        <span className='text-xs text-muted-foreground'>-</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant='secondary'>{person.reportCount} 份</Badge>
                  </TableCell>
                  <TableCell className='max-w-xs truncate text-muted-foreground'>{person.note ?? '-'}</TableCell>
                  <TableCell className='text-right'>
                    <div className='inline-flex items-center gap-1'>
                      <Button asChild variant='ghost' size='sm'>
                        <Link to='/health/persons/$personId' params={{ personId: person.id }}>
                          <HeartPulse className='mr-1 h-4 w-4' />
                          健康主页
                        </Link>
                      </Button>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        aria-label={`编辑 ${person.name}`}
                        onClick={() =>
                          setEditing({
                            id: person.id,
                            name: person.name,
                            gender: person.gender ?? '',
                            birthDate: person.birthDate
                              ? new Date(person.birthDate).toISOString().slice(0, 10)
                              : '',
                            relationLabel: person.relationLabel ?? '',
                            heightCm: person.heightCm ? String(person.heightCm) : '',
                            bloodType: person.bloodType ?? '',
                            allergiesText: person.allergies.join('，'),
                            chronicText: person.chronicConditions.join('，'),
                            note: person.note ?? '',
                          })
                        }
                      >
                        <Pencil className='h-4 w-4' />
                      </Button>
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        aria-label={`删除 ${person.name}`}
                        className='text-destructive hover:text-destructive'
                        onClick={() => setDeletingPerson({ id: person.id, name: person.name })}
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {(isLoading || persons.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} className='h-28 text-center text-muted-foreground'>
                    {isLoading ? '正在加载人员档案...' : '暂无人员档案，请先新增人员'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>编辑人员档案</DialogTitle>
            <DialogDescription>更新人员基本信息、过敏史与慢病标签</DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleUpdate} className='space-y-4'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonName'>姓名</Label>
                  <Input
                    id='editPersonName'
                    value={editing.name}
                    onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                    maxLength={50}
                    required
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonGender'>性别</Label>
                  <Select
                    value={editing.gender || '__EMPTY__'}
                    onValueChange={(value) => setEditing({ ...editing, gender: value === '__EMPTY__' ? '' : value })}
                  >
                    <SelectTrigger id='editPersonGender' className='w-full'>
                      <SelectValue placeholder='未填写' />
                    </SelectTrigger>
                    <SelectContent position='popper'>
                      <SelectItem value='__EMPTY__'>未填写</SelectItem>
                      <SelectItem value='女'>女</SelectItem>
                      <SelectItem value='男'>男</SelectItem>
                      <SelectItem value='其他'>其他</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonBirthDate'>出生日期</Label>
                  <Input
                    id='editPersonBirthDate'
                    type='date'
                    value={editing.birthDate}
                    onChange={(event) => setEditing({ ...editing, birthDate: event.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonRelation'>关系</Label>
                  <Input
                    id='editPersonRelation'
                    value={editing.relationLabel}
                    onChange={(event) => setEditing({ ...editing, relationLabel: event.target.value })}
                    maxLength={30}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonHeight'>身高 (cm)</Label>
                  <Input
                    id='editPersonHeight'
                    type='number'
                    step='0.1'
                    value={editing.heightCm}
                    onChange={(event) => setEditing({ ...editing, heightCm: event.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonBloodType'>血型</Label>
                  <Select
                    value={editing.bloodType || '__EMPTY__'}
                    onValueChange={(value) =>
                      setEditing({ ...editing, bloodType: value === '__EMPTY__' ? '' : value })
                    }
                  >
                    <SelectTrigger id='editPersonBloodType' className='w-full'>
                      <SelectValue placeholder='未填写' />
                    </SelectTrigger>
                    <SelectContent position='popper'>
                      <SelectItem value='__EMPTY__'>未填写</SelectItem>
                      <SelectItem value='A'>A 型</SelectItem>
                      <SelectItem value='B'>B 型</SelectItem>
                      <SelectItem value='AB'>AB 型</SelectItem>
                      <SelectItem value='O'>O 型</SelectItem>
                      <SelectItem value='其他'>其他</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonAllergies'>过敏史</Label>
                  <Input
                    id='editPersonAllergies'
                    value={editing.allergiesText}
                    onChange={(event) => setEditing({ ...editing, allergiesText: event.target.value })}
                    placeholder='逗号分隔'
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='editPersonChronic'>慢病标签</Label>
                  <Input
                    id='editPersonChronic'
                    value={editing.chronicText}
                    onChange={(event) => setEditing({ ...editing, chronicText: event.target.value })}
                    placeholder='逗号分隔'
                  />
                </div>
              </div>
              <div className='space-y-2'>
                <Label htmlFor='editPersonNote'>备注</Label>
                <Textarea
                  id='editPersonNote'
                  value={editing.note}
                  onChange={(event) => setEditing({ ...editing, note: event.target.value })}
                  maxLength={500}
                  rows={3}
                />
              </div>
              <DialogFooter>
                <Button type='button' variant='outline' onClick={() => setEditing(null)}>
                  取消
                </Button>
                <Button type='submit' disabled={updatePerson.isPending || !editing.name.trim()}>
                  {updatePerson.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
                  保存
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deletingPerson !== null}
        onOpenChange={(open) => !open && setDeletingPerson(null)}
        title='删除人员档案'
        desc={`确认将「${deletingPerson?.name ?? ''}」移入回收站吗？其名下的历史体检报告会保留，可在人员回收站中恢复。`}
        cancelBtnText='取消'
        confirmText='移入回收站'
        destructive
        isLoading={deletePerson.isPending}
        handleConfirm={() => void handleConfirmDelete()}
      />

      {trashOpen && <HealthPersonsTrashDialog open={trashOpen} onOpenChange={setTrashOpen} />}
    </AppHeaderMain>
  )
}

function HealthPersonsTrashDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const { data: deletedPersons = [], isLoading, error } = useDeletedHealthPersonsQuery(open)
  const restorePerson = useRestoreHealthPerson()

  async function handleRestore(personId: string, name: string): Promise<void> {
    try {
      await restorePerson.mutateAsync(personId)
      toast.success(`已恢复人员档案「${name}」`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '恢复人员档案失败')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-w-xl'>
        <DialogHeader>
          <DialogTitle>人员档案回收站</DialogTitle>
          <DialogDescription>恢复已删除的家庭成员档案后，关联报告将重新显示其归属</DialogDescription>
        </DialogHeader>
        {isLoading && <div className='py-6 text-center text-sm text-muted-foreground'>正在加载回收站...</div>}
        {error && <div className='text-sm text-destructive'>{error.message}</div>}
        {!isLoading && !error && (
          <div className='max-h-72 space-y-2 overflow-y-auto'>
            {deletedPersons.length === 0 ? (
              <div className='py-6 text-center text-sm text-muted-foreground'>回收站为空</div>
            ) : (
              deletedPersons.map((item) => (
                <div key={item.id} className='flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm'>
                  <div>
                    <div className='font-medium'>
                      {item.name}
                      {item.relationLabel ? ` (${item.relationLabel})` : ''}
                    </div>
                    <div className='text-xs text-muted-foreground'>
                      名下报告 {item.reportCount} 份 · 删除于{' '}
                      {item.deletedAt ? new Date(item.deletedAt).toLocaleDateString('zh-CN') : '-'}
                    </div>
                  </div>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={restorePerson.isPending}
                    onClick={() => void handleRestore(item.id, item.name)}
                  >
                    <RotateCcw className='mr-1.5 h-3.5 w-3.5' />
                    恢复
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
        <DialogFooter>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
