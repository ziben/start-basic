import { createAuthClient } from 'better-auth/client'
import { getBetterAuthClientPlugins } from '~/modules/client-plugins'

/**
 * Better-Auth 客户端配置
 *
 * 注意：客户端不需要完整的 access control 配置
 * 权限检查在服务端进行
 */
export const authClient = createAuthClient({
  plugins: getBetterAuthClientPlugins(),
})
