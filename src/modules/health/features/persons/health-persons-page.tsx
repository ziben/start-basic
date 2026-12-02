import { useState, type FormEvent, type ReactElement } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, Loader2, Pencil, Plus, Trash2, Users } from 'lucide-react'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/components/ui/table'
import { Textarea } from '~/components/ui/textarea'
import {
  useCreateHealthPerson,
  useDeleteHealthPerson,
  useHealthPersonsQuery,
  useUpdateHealthPerson,
} from '../../shared/hooks/use-health-persons'

interface PersonEditDraft {
  readonly id: string
  readonly name: string
  readonly gender: string
  readonly birthDate: string
  readonly relationLabel: string
  readonly note: string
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
  const [note, setNote] = useState('')

  const [editing, setEditing] = useState<PersonEditDraft | null>(null)
  const [deletingPerson, setDeletingPerson] = useState<{ id: string; name: string } | null>(null)

  async function handleCreate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      await createPerson.mutateAsync({
        name,
        gender: gender || undefined,
        birthDate: birthDate || undefined,
        relationLabel: relationLabel || undefined,
        note: note || undefined,
      })
      setName('')
      setGender('')
      setBirthDate('')
      setRelationLabel('')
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
      await updatePerson.mutateAsync({
        personId: editing.id,
        name: editing.name,
        gender: editing.gender || null,
        birthDate: editing.birthDate || null,
        relationLabel: editing.relationLabel || null,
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
      toast.success('人员档案已删除')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除人员档案失败')
    }
  }

  return (
    <AppHeaderMain fixed>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>人员档案</h2>
          <p className='text-muted-foreground'>维护本人及家庭成员的健康档案</p>
        </div>
        <Button asChild variant='outline'>
          <Link to='/health/reports'>体检报告</Link>
        </Button>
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
                <select
                  id='personGender'
                  value={gender}
                  onChange={(event) => setGender(event.target.value)}
                  className='h-9 w-full rounded-md border border-input bg-background px-3 text-sm'
                >
                  <option value=''>未填写</option>
                  <option value='女'>女</option>
                  <option value='男'>男</option>
                  <option value='其他'>其他</option>
                </select>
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
            </div>
            <div className='space-y-2'>
              <Label htmlFor='personNote'>备注</Label>
              <Textarea
                id='personNote'
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder='可记录过敏史、长期用药等档案备注'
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
                <TableHead>性别</TableHead>
                <TableHead>关系</TableHead>
                <TableHead>出生日期</TableHead>
                <TableHead>报告数</TableHead>
                <TableHead>备注</TableHead>
                <TableHead className='text-right'>操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {persons.map((person) => (
                <TableRow key={person.id}>
                  <TableCell className='font-medium'>{person.name}</TableCell>
                  <TableCell>{person.gender ?? '-'}</TableCell>
                  <TableCell>{person.relationLabel ?? '-'}</TableCell>
                  <TableCell>
                    {person.birthDate ? new Date(person.birthDate).toLocaleDateString('zh-CN') : '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant='secondary'>{person.reportCount} 份</Badge>
                  </TableCell>
                  <TableCell className='max-w-xs truncate text-muted-foreground'>{person.note ?? '-'}</TableCell>
                  <TableCell className='text-right'>
                    <div className='inline-flex items-center gap-1'>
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
                  <TableCell colSpan={7} className='h-28 text-center text-muted-foreground'>
                    {isLoading ? '正在加载人员档案...' : '暂无人员档案，请先新增人员'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑人员档案</DialogTitle>
            <DialogDescription>更新人员基本信息与健康备注</DialogDescription>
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
                  <select
                    id='editPersonGender'
                    value={editing.gender}
                    onChange={(event) => setEditing({ ...editing, gender: event.target.value })}
                    className='h-9 w-full rounded-md border border-input bg-background px-3 text-sm'
                  >
                    <option value=''>未填写</option>
                    <option value='女'>女</option>
                    <option value='男'>男</option>
                    <option value='其他'>其他</option>
                  </select>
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
        desc={`确认删除「${deletingPerson?.name ?? ''}」吗？其名下的历史体检报告会保留并变为“未分配人员”。`}
        cancelBtnText='取消'
        confirmText='确认删除'
        destructive
        isLoading={deletePerson.isPending}
        handleConfirm={() => void handleConfirmDelete()}
      />
    </AppHeaderMain>
  )
}
