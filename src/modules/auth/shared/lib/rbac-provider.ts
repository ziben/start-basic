import type { PrismaClient } from '~/generated/prisma/client'

export interface AccessControlResourceRecord {
  readonly name: string
  readonly scope: string
  readonly actions: readonly { readonly name: string }[]
}

export interface AccessControlRoleRecord {
  readonly id: string
  readonly name: string
  readonly displayName: string
  readonly scope: string
  readonly isSystem: boolean
  readonly rolePermissions: readonly {
    readonly permission: {
      readonly resource: { readonly name: string }
      readonly action: { readonly name: string }
    }
  }[]
}

export interface RbacDataProvider {
  loadAccessControlData(prisma: PrismaClient): Promise<{
    readonly resources: readonly AccessControlResourceRecord[]
    readonly roles: readonly AccessControlRoleRecord[]
  }>
  getRolePermissions(prisma: PrismaClient, fullRoleName: string): Promise<string[]>
  getDefaultNavigationRoleNames(): Promise<string[]>
  getRoleNameById(id: string): Promise<string | null>
}

let activeRbacProvider: RbacDataProvider | null = null

export function registerRbacProvider(provider: RbacDataProvider): void {
  activeRbacProvider = provider
}

export async function getRbacProvider(): Promise<RbacDataProvider> {
  if (!activeRbacProvider) {
    const { moduleRegistry } = await import('~/modules')
    await moduleRegistry.initializeAll()
  }

  if (!activeRbacProvider) {
    throw new Error('RbacDataProvider 尚未注册，请确认 rbac 模块已在 moduleRegistry 中初始化')
  }

  return activeRbacProvider
}
