import { useState } from 'react'
import { useNavigate, useLocation, useRouter } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { authClient } from '~/modules/auth/shared/lib/auth-client'
import { authQueryKeys, userQueryKeys } from '~/shared/lib/query-keys'

interface SignOutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SignOutDialog({ open, onOpenChange }: SignOutDialogProps): React.ReactElement {
  const navigate = useNavigate()
  const location = useLocation()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [isLoading, setIsLoading] = useState(false)

  const handleSignOut = async (): Promise<void> => {
    setIsLoading(true)
    try {
      await authClient.signOut()
      try {
        localStorage.removeItem('admin-tabs')
      } catch {
        // ignore storage errors
      }
      queryClient.setQueryData(userQueryKeys.current, null)
      queryClient.setQueryData(authQueryKeys.session, null)
      queryClient.invalidateQueries({ queryKey: userQueryKeys.current })
      queryClient.invalidateQueries({ queryKey: authQueryKeys.session })
      await router.invalidate()
      onOpenChange(false)
      const currentPath = location.href
      void navigate({
        to: '/sign-in',
        search: { redirect: currentPath },
        replace: true,
      })
    } catch {
      toast.error('退出登录失败，请重试')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title='退出登录'
      desc='确定要退出登录吗？您需要重新登录才能访问您的账户。'
      confirmText='退出'
      cancelBtnText='取消'
      destructive
      isLoading={isLoading}
      handleConfirm={() => void handleSignOut()}
      className='sm:max-w-sm'
    />
  )
}
