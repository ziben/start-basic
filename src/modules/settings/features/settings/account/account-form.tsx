import { useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/shared/context/auth-context'
import { useOptionalLocale } from '@/shared/context/locale-context'
import {
  useUpdateUserPreference,
  useUserPreferenceQuery,
  type UserPreferenceLanguage,
} from '~/modules/identity/preferences/hooks/use-user-preference'

export function AccountForm(): React.ReactElement {
  const { user } = useAuth()
  const localeContext = useOptionalLocale()
  const { data: preference, isLoading, error } = useUserPreferenceQuery()
  const updatePreference = useUpdateUserPreference()

  const [birthDateDraft, setBirthDateDraft] = useState<string | null>(null)
  const [languageDraft, setLanguageDraft] = useState<UserPreferenceLanguage | null>(null)

  const birthDate = birthDateDraft ?? preference?.birthDate ?? ''
  const language = languageDraft ?? preference?.language ?? localeContext?.locale ?? 'zh'

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      const updated = await updatePreference.mutateAsync({
        birthDate: birthDate ? birthDate : null,
        language,
      })
      if (updated.language && localeContext) {
        localeContext.setLocale(updated.language)
      }
      setBirthDateDraft(null)
      setLanguageDraft(null)
      toast.success('账号偏好已保存')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存账号偏好失败')
    }
  }

  return (
    <form onSubmit={handleSubmit} className='space-y-6'>
      <div className='space-y-2'>
        <Label htmlFor='account-display-name'>显示名称</Label>
        <Input
          id='account-display-name'
          value={user?.name ?? ''}
          readOnly
          aria-readonly='true'
          className='max-w-md'
        />
        <p className='text-sm text-muted-foreground'>
          显示名称在个人资料页维护。
          <Button asChild variant='link' size='sm' className='ml-1 h-auto p-0'>
            <Link to='/settings'>前往修改</Link>
          </Button>
        </p>
      </div>

      <div className='space-y-2'>
        <Label htmlFor='account-birth-date'>出生日期</Label>
        <Input
          id='account-birth-date'
          type='date'
          value={birthDate}
          disabled={isLoading || updatePreference.isPending}
          onChange={(event) => setBirthDateDraft(event.target.value)}
          className='max-w-md'
        />
      </div>

      <div className='space-y-2'>
        <Label htmlFor='account-language'>界面语言</Label>
        <select
          id='account-language'
          value={language}
          disabled={isLoading || updatePreference.isPending}
          onChange={(event) => setLanguageDraft(event.target.value as UserPreferenceLanguage)}
          className='h-9 w-full max-w-md rounded-md border border-input bg-background px-3 text-sm'
        >
          <option value='zh'>简体中文 (zh)</option>
          <option value='en'>English (en)</option>
        </select>
      </div>

      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error instanceof Error ? error.message : '加载账号偏好失败'}
        </p>
      )}

      <Button type='submit' disabled={isLoading || updatePreference.isPending}>
        {updatePreference.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
        保存账号设置
      </Button>
    </form>
  )
}
