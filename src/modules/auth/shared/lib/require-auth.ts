import { ServiceError } from '~/shared/utils/service-error'
import { getRequestSession } from './request-session'

export async function requireSession() {
  const session = await getRequestSession()
  if (!session?.user) throw new ServiceError('UNAUTHORIZED')
  if (session.user.banned) throw new ServiceError('FORBIDDEN', '账号已被封禁')
  return session
}
export async function requireUser() {
  return (await requireSession()).user
}
