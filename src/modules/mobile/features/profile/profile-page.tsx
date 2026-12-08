import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Settings, LogOut } from 'lucide-react'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/shared/context/auth-context'
import { authClient } from '@/modules/auth/shared/lib/auth-client'
import { toast } from 'sonner'
import { authQueryKeys, userQueryKeys } from '@/shared/lib/query-keys'

export function MobileProfilePage(): React.ReactElement {
  const { user } = useAuth()
  const navigate = useNavigate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleLogout = async (): Promise<void> => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      await authClient.signOut()
      try {
        localStorage.removeItem('admin-tabs')
      } catch {
        // ignore
      }
      queryClient.setQueryData(userQueryKeys.current, null)
      queryClient.setQueryData(authQueryKeys.session, null)
      queryClient.invalidateQueries({ queryKey: userQueryKeys.current })
      queryClient.invalidateQueries({ queryKey: authQueryKeys.session })
      toast.success('已退出登录')
      await router.invalidate()
      navigate({ to: '/m' })
    } catch {
      toast.error('退出登录失败')
    } finally {
      setIsSigningOut(false)
    }
  }

  if (!user) {
    return (
      <div className='flex min-h-svh items-center justify-center p-6'>
        <Card className='w-full max-w-sm text-center'>
          <CardHeader>
            <CardTitle>尚未登录</CardTitle>
          </CardHeader>
          <CardContent className='flex flex-col gap-4'>
            <p className='text-sm text-muted-foreground'>请登录后查看您的个人信息</p>
            <Button className='rounded-full' onClick={() => navigate({ to: '/m/login' })}>
              前往登录
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const initial = (user.name || user.email || 'U').trim().charAt(0).toUpperCase()

  return (
    <div className='flex flex-col gap-4 bg-background pb-6 font-sans'>
      <section className='flex items-center gap-4 rounded-b-3xl border-b border-border bg-card px-6 pt-12 pb-8'>
        <Avatar className='h-20 w-20 border-4 border-primary/10'>
          <AvatarImage src={user.image || ''} alt={user.name} />
          <AvatarFallback className='bg-primary/10 text-xl font-semibold text-primary'>{initial}</AvatarFallback>
        </Avatar>
        <div className='min-w-0 flex-1'>
          <h2 className='truncate text-2xl font-bold tracking-tight'>{user.name}</h2>
          <p className='truncate text-sm text-muted-foreground'>{user.email}</p>
          <div className='mt-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary uppercase'>
            {user.role}
          </div>
        </div>
        <Button variant='ghost' size='icon' className='rounded-full' asChild>
          <Link to='/settings' aria-label='设置'>
            <Settings className='h-5 w-5' />
          </Link>
        </Button>
      </section>

      <section className='space-y-2 px-4'>
        <Card className='overflow-hidden py-0'>
          <Button
            variant='ghost'
            disabled={isSigningOut}
            className='h-14 w-full justify-between px-4 text-destructive hover:bg-destructive/5 hover:text-destructive'
            onClick={() => void handleLogout()}
          >
            <div className='flex items-center gap-3'>
              <LogOut className='h-5 w-5' />
              <span className='font-medium'>{isSigningOut ? '退出中...' : '退出登录'}</span>
            </div>
          </Button>
        </Card>
      </section>
    </div>
  )
}
