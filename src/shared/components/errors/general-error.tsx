import { useNavigate, useRouter } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/lib/utils'
import { useTranslation } from '~/shared/hooks/use-translation'

type GeneralErrorProps = React.HTMLAttributes<HTMLDivElement> & {
  minimal?: boolean
  error?: unknown
  reset?: () => void
}

export function GeneralError({ className, minimal = false, reset }: GeneralErrorProps): React.ReactElement {
  const navigate = useNavigate()
  const { history } = useRouter()
  const { t } = useTranslation()
  return (
    <div className={cn('h-svh w-full', className)}>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2 px-4'>
        {!minimal && <h1 className='text-[7rem] leading-tight font-bold'>500</h1>}
        <span className='font-medium'>{t('errors.general.title')}</span>
        <p className='text-center text-muted-foreground'>
          {t('errors.general.desc.line1')} <br /> {t('errors.general.desc.line2')}
        </p>
        {!minimal && (
          <div className='mt-6 flex flex-wrap justify-center gap-3'>
            {reset && (
              <Button variant='outline' onClick={() => reset()}>
                重试
              </Button>
            )}
            <Button variant='outline' onClick={() => history.go(-1)}>
              {t('errors.actions.back')}
            </Button>
            <Button onClick={() => navigate({ to: '/' })}>{t('errors.actions.home')}</Button>
          </div>
        )}
      </div>
    </div>
  )
}
