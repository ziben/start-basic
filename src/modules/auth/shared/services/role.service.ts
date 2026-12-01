import { getRbacProvider } from '~/modules/auth/shared/lib/rbac-provider'

export async function getDefaultNavigationRoleNames(): Promise<string[]> {
  const provider = await getRbacProvider()
  return provider.getDefaultNavigationRoleNames()
}

export async function getRoleNameById(id: string): Promise<string | null> {
  const provider = await getRbacProvider()
  return provider.getRoleNameById(id)
}
