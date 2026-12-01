import { describe, expect, it } from 'vitest'
import { createModuleRegistry, defineManifest, defineModule } from './module-registry'

describe('module-registry', () => {
  it('rejects duplicate module keys', () => {
    const a = defineModule({ key: 'dup' })
    const b = defineModule({ key: 'dup' })
    expect(() => createModuleRegistry([a, b])).toThrowError('Duplicate module key "dup"')
  })

  it('rejects missing dependencies', () => {
    const a = defineModule({ key: 'a', dependencies: ['missing'] })
    expect(() => createModuleRegistry([a])).toThrowError('Module "a" declares missing dependency "missing"')
  })

  it('rejects circular dependencies', () => {
    const a = defineModule({ key: 'a', dependencies: ['b'] })
    const b = defineModule({ key: 'b', dependencies: ['a'] })
    expect(() => createModuleRegistry([a, b])).toThrowError('Circular module dependency detected: a -> b -> a')
  })

  it('orders initialization topologically with dependencies first', async () => {
    const order: string[] = []
    const auth = defineModule({
      key: 'auth',
      setup: async () => {
        order.push('auth')
      },
    })
    const rbac = defineModule({
      key: 'rbac',
      dependencies: ['auth', 'organization'],
      setup: async () => {
        order.push('rbac')
      },
    })
    const org = defineModule({
      key: 'organization',
      dependencies: ['auth'],
      setup: async () => {
        order.push('organization')
      },
    })

    const registry = createModuleRegistry([rbac, org, auth])
    expect(registry.getInitializationOrder().map((m) => m.key)).toEqual(['auth', 'organization', 'rbac'])

    await registry.initializeAll()
    await registry.initializeAll()
    expect(order).toEqual(['auth', 'organization', 'rbac'])
  })

  it('assembles server plugins via factory callbacks in dependency order', () => {
    const ctx = {
      globalAc: {},
      orgAc: {},
      globalRoles: {},
      orgRoles: {},
      env: {},
    }
    const basePlugin = { id: 'base' } as any
    const extPlugin = { id: 'ext' } as any

    const ext = defineModule({
      key: 'ext',
      dependencies: ['base'],
      betterAuth: { serverPlugins: [extPlugin] },
    })
    const base = defineModule({
      key: 'base',
      manifest: defineManifest({ key: 'base', ownedTables: ['user'] }),
      betterAuth: { createServerPlugins: () => [basePlugin] },
    })

    const registry = createModuleRegistry([ext, base])
    expect(registry.getBetterAuthServerPlugins(ctx).map((p) => p.id)).toEqual(['base', 'ext'])
  })
})
