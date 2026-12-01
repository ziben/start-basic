import { admin, bearer, organization, username } from 'better-auth/plugins'
import { defineModule } from '~/core/module-registry'
import { authManifest } from './manifest'
import { auth, getAuth } from './shared/lib/auth'
import { userCreatedPlugin } from './shared/lib/plugins/user-created-plugin'
import { wechatOAuth } from './shared/lib/plugins/wechat-oauth'

export const authModule = defineModule({
  key: authManifest.key,
  version: authManifest.version,
  dependencies: authManifest.dependencies,
  manifest: authManifest,
  betterAuth: {
    serverPluginIds: authManifest.betterAuth.serverPluginIds,
    clientPluginIds: authManifest.betterAuth.clientPluginIds,
    createServerPlugins: ({ globalAc, orgAc, globalRoles, orgRoles, env }) => [
      bearer(),
      username(),
      organization({
        teams: { enabled: false }, // 禁用 teams，使用 OrganizationRole
        allowUserToCreateOrganization: true,
        organizationLimit: 10,
        dynamicAccessControl: {
          enabled: true,
          ac: orgAc as any,
          roles: orgRoles as any,
        },
      }),
      admin({
        defaultRole: 'user',
        adminRoles: ['admin', 'superadmin'],
        ac: globalAc as any,
        roles: globalRoles as any,
      }),
      ...(env.WECHAT_APP_ID && env.WECHAT_APP_SECRET
        ? [
            wechatOAuth({
              appId: env.WECHAT_APP_ID,
              appSecret: env.WECHAT_APP_SECRET,
              syntheticEmailDomain: 'wechat.local',
              debug: env.NODE_ENV === 'development',
            }),
          ]
        : []),
      userCreatedPlugin(),
    ],
  },
  exports: {
    runtime: {
      auth,
      getAuth,
    },
  },
})

export type AuthModule = typeof authModule
