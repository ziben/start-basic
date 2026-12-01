import { z } from 'zod'
import { createServerFn } from '@tanstack/react-start'

/**
 * 返回所有带特性开关模块当前的启用状态（仅客户端安全键值）。
 */
export const getModuleEnabledStatesFn = createServerFn({ method: 'GET' })
  .validator(z.void())
  .handler(async (): Promise<Record<string, boolean>> => {
    const [{ moduleManifests }, { isModuleEnabled }] = await Promise.all([
      import('~/modules/manifests'),
      import('~/modules/module-flags'),
    ])

    const states: Record<string, boolean> = {}
    for (const manifest of moduleManifests) {
      if (!manifest.featureFlag) continue
      states[manifest.key] = isModuleEnabled(manifest.key)
    }

    return states
  })
