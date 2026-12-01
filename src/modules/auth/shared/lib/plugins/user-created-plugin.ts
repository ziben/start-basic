/**
 * 用户创建钩子插件
 *
 * 拦截 better-auth 的用户注册流程，在用户创建后触发领域事件。
 */
import type { BetterAuthPlugin } from 'better-auth'
import { createAuthMiddleware } from 'better-auth/api'

interface ReturnedAuthUser {
  id: string
  email: string
  name?: string | null
  username?: string | null
  role?: string | null
  createdAt?: string | Date
}

export function userCreatedPlugin(): BetterAuthPlugin {
  return {
    id: 'user-created-hooks',
    hooks: {
      after: [
        {
          matcher(context) {
            return context.path === '/sign-up/email'
          },
          handler: createAuthMiddleware(async (ctx) => {
            const returned = ctx.context.returned as { user?: ReturnedAuthUser } | undefined
            const user = returned?.user ?? (ctx.context.newSession?.user as ReturnedAuthUser | undefined)
            if (!user) return

            try {
              const { appEventBus } = await import('~/modules/events')
              await appEventBus.emit('auth.user.created', {
                userId: user.id,
                email: user.email,
                name: user.name ?? undefined,
                username: user.username ?? undefined,
                role: user.role ?? undefined,
                createdAt: user.createdAt ? new Date(user.createdAt) : undefined,
              })
            } catch (err) {
              console.error('[Auth] User created hook failed:', err)
              // 不影响注册流程
            }
          }),
        },
      ],
    },
  }
}
