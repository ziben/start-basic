import { adminClient, organizationClient, usernameClient } from 'better-auth/client/plugins'
import { wechatOAuthClient } from './shared/lib/plugins/wechat-oauth-client'

export function createAuthClientPlugins() {
  return [
    usernameClient(),
    adminClient(),
    organizationClient({
      teams: {
        enabled: false, // 禁用 teams，使用 OrganizationRole
      },
      dynamicAccessControl: {
        enabled: true,
      },
    }),
    wechatOAuthClient(),
  ]
}
