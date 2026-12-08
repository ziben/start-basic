/**
 * Better-Auth 初始化
 * 使用动态加载的权限配置
 */

import { betterAuth, type Auth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { getDb } from '@/shared/lib/db'
import { getRuntimeConfig } from '~/infrastructure/config/runtime-config'
import { getAccessControl } from './auth-dynamic'

let authInstance: Auth<any> | null = null
let initPromise: Promise<Auth<any>> | null = null

export function getVercelTrustedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const candidates = [
    env.VERCEL_URL,
    env.VERCEL_BRANCH_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL,
  ]

  const origins: string[] = []
  for (const raw of candidates) {
    const trimmed = raw?.trim()
    if (!trimmed) continue
    origins.push(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  }
  return origins
}

/**
 * 初始化 better-auth 实例
 */
export async function initAuth() {
  if (authInstance) {
    return authInstance
  }
  if (initPromise) {
    return initPromise
  }

  initPromise = (async () => {
    try {
      console.log('🔐 初始化 Better-Auth...')

      // 获取数据库实例
      const prisma = await getDb()

      // 先初始化模块（确保 rbacDataProvider 等已注册），再加载权限配置
      const { moduleRegistry } = await import('~/modules')
      await moduleRegistry.initializeAll()

      // 加载权限配置
      const { globalAc, orgAc, globalRoles, orgRoles } = await getAccessControl(prisma)

      // 创建 better-auth 实例
      const trustedOrigins = Array.from(
        new Set([...getRuntimeConfig('auth.trustedOrigins'), ...getVercelTrustedOrigins()]),
      )
      const plugins = moduleRegistry.getBetterAuthServerPlugins({
        globalAc,
        orgAc,
        globalRoles,
        orgRoles,
        env: process.env,
      })

      const instance = betterAuth({
        trustedOrigins: trustedOrigins.length > 0 ? trustedOrigins : undefined,
        hooks: {
          before: createAuthMiddleware(async (ctx) => {
            if (ctx.path === '/sign-up/email') {
              const email = typeof ctx.body?.email === 'string' ? ctx.body.email.trim().toLowerCase() : ''
              if (email.endsWith('@wechat.local')) {
                throw new APIError('BAD_REQUEST', { message: '不允许使用系统保留域名邮箱注册' })
              }
            }
          }),
        },
        database: prismaAdapter(prisma, {
          provider: 'postgresql',
        }),
        emailAndPassword: {
          enabled: true,
          requireEmailVerification: false,
        },
        session: {
          cookieCache: {
            enabled: true,
            maxAge: 5 * 60,
          },
        },
        plugins,
        user: {
          additionalFields: {
            displayUsername: { type: 'string', required: false },
          },
        },
      })

      authInstance = instance
      console.log('✅ Better-Auth 初始化完成')

      return instance
    } catch (error) {
      initPromise = null
      throw error
    }
  })()

  return initPromise
}

/**
 * 获取 auth 实例（懒加载）
 */
export async function getAuth() {
  if (!authInstance) {
    await initAuth()
  }
  return authInstance!
}

/**
 * 重新初始化 auth（权限更新后调用）
 */
export async function reinitAuth() {
  authInstance = null
  initPromise = null
  return initAuth()
}
