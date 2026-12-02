import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import {
  useUpdateUserPreference,
  useUserPreferenceQuery,
  type UserNotificationType,
} from '~/modules/identity/preferences/hooks/use-user-preference'

interface NotificationsDraft {
  readonly notificationType?: UserNotificationType
  readonly communicationEmails?: boolean
  readonly socialEmails?: boolean
  readonly marketingEmails?: boolean
}

export function NotificationsForm(): React.ReactElement {
  const { data: preference, isLoading, error } = useUserPreferenceQuery()
  const updatePreference = useUpdateUserPreference()
  const [draft, setDraft] = useState<NotificationsDraft>({})

  const notificationType = draft.notificationType ?? preference?.notificationType ?? 'all'
  const communicationEmails = draft.communicationEmails ?? preference?.communicationEmails ?? false
  const socialEmails = draft.socialEmails ?? preference?.socialEmails ?? true
  const marketingEmails = draft.marketingEmails ?? preference?.marketingEmails ?? false

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    try {
      await updatePreference.mutateAsync({
        notificationType,
        communicationEmails,
        socialEmails,
        marketingEmails,
        securityEmails: true,
      })
      setDraft({})
      toast.success('通知偏好已保存')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存通知偏好失败')
    }
  }

  return (
    <form onSubmit={handleSubmit} className='space-y-6'>
      <div className='space-y-3'>
        <Label>通知类型</Label>
        <RadioGroup
          value={notificationType}
          disabled={isLoading || updatePreference.isPending}
          onValueChange={(value) => setDraft((prev) => ({ ...prev, notificationType: value as UserNotificationType }))}
          className='grid gap-2'
        >
          {[
            { value: 'all', label: '所有新消息' },
            { value: 'mentions', label: '仅提及我的消息' },
            { value: 'none', label: '不接收通知' },
          ].map((item) => (
            <div key={item.value} className='flex items-center space-x-2'>
              <RadioGroupItem value={item.value} id={`notify-${item.value}`} />
              <Label htmlFor={`notify-${item.value}`}>{item.label}</Label>
            </div>
          ))}
        </RadioGroup>
      </div>

      <div className='space-y-3'>
        <div className='flex flex-row items-center justify-between rounded-lg border p-4'>
          <div className='space-y-0.5'>
            <Label htmlFor='notify-security'>安全邮件</Label>
            <p className='text-sm text-muted-foreground'>账号安全与异常登录提醒（默认必选）</p>
          </div>
          <Checkbox id='notify-security' checked disabled />
        </div>

        {[
          {
            id: 'notify-commun',
            label: '通信邮件',
            description: '产品通信与系统公告',
            checked: communicationEmails,
            onChange: (checked: boolean) => setDraft((prev) => ({ ...prev, communicationEmails: checked })),
          },
          {
            id: 'notify-social',
            label: '社交邮件',
            description: '互动与协作提醒',
            checked: socialEmails,
            onChange: (checked: boolean) => setDraft((prev) => ({ ...prev, socialEmails: checked })),
          },
          {
            id: 'notify-marketing',
            label: '活动邮件',
            description: '功能更新与专题信息',
            checked: marketingEmails,
            onChange: (checked: boolean) => setDraft((prev) => ({ ...prev, marketingEmails: checked })),
          },
        ].map((item) => (
          <div key={item.id} className='flex flex-row items-center justify-between rounded-lg border p-4'>
            <div className='space-y-0.5'>
              <Label htmlFor={item.id}>{item.label}</Label>
              <p className='text-sm text-muted-foreground'>{item.description}</p>
            </div>
            <Switch
              id={item.id}
              checked={item.checked}
              disabled={isLoading || updatePreference.isPending}
              onCheckedChange={item.onChange}
            />
          </div>
        ))}
      </div>

      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error instanceof Error ? error.message : '加载通知偏好失败'}
        </p>
      )}

      <Button type='submit' disabled={isLoading || updatePreference.isPending}>
        {updatePreference.isPending && <Loader2 className='mr-2 h-4 w-4 animate-spin' />}
        保存通知设置
      </Button>
    </form>
  )
}
