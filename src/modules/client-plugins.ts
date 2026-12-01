import { createAuthClientPlugins } from './auth/client'

export function getBetterAuthClientPlugins() {
  return [...createAuthClientPlugins()]
}
