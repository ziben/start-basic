import type { BetterAuthPlugin } from 'better-auth'
import type { BetterAuthClientPlugin } from 'better-auth/client'

export interface ModuleNavItemConfig {
  readonly title: string
  readonly url: string
  readonly icon?: string
  readonly badge?: string
}

export interface ModuleNavGroupContribution {
  readonly group: string
  readonly order?: number
  readonly items: readonly ModuleNavItemConfig[]
}

export interface ModuleExportManifest {
  readonly name: string
  readonly keys: readonly string[]
}

export interface AppModuleManifest {
  readonly key: string
  readonly version?: string
  readonly dependencies?: readonly string[]
  readonly featureFlag?: string
  readonly routePrefixes?: readonly string[]
  readonly ownedTables?: readonly string[]
  readonly configKeys?: readonly string[]
  readonly navigation?: readonly ModuleNavGroupContribution[]
  readonly exports?: readonly ModuleExportManifest[]
  readonly betterAuth?: {
    readonly serverPluginIds?: readonly string[]
    readonly clientPluginIds?: readonly string[]
  }
}

export interface BetterAuthServerContext {
  readonly globalAc: unknown
  readonly orgAc: unknown
  readonly globalRoles: unknown
  readonly orgRoles: unknown
  readonly env: NodeJS.ProcessEnv
}

export interface BetterAuthModuleConfig {
  readonly serverPlugins?: readonly BetterAuthPlugin[]
  readonly clientPlugins?: readonly BetterAuthClientPlugin[]
  readonly createServerPlugins?: (ctx: BetterAuthServerContext) => readonly BetterAuthPlugin[]
  readonly createClientPlugins?: () => readonly BetterAuthClientPlugin[]
  readonly serverPluginIds?: readonly string[]
  readonly clientPluginIds?: readonly string[]
}

export interface AppModuleSetupContext {
  readonly registry: ModuleRegistry<readonly AppModule[]>
}

export interface AppModule {
  readonly key: string
  readonly version?: string
  readonly dependencies?: readonly string[]
  readonly manifest?: AppModuleManifest
  readonly betterAuth?: BetterAuthModuleConfig
  readonly exports?: Record<string, unknown>
  readonly setup?: (ctx: AppModuleSetupContext) => void | Promise<void>
}

export interface ModuleRegistry<TModules extends readonly AppModule[]> {
  readonly modules: TModules
  getModule<TKey extends TModules[number]['key']>(
    key: TKey
  ): Extract<TModules[number], { readonly key: TKey }>
  getInitializationOrder(): readonly AppModule[]
  getBetterAuthServerPlugins(ctx?: BetterAuthServerContext): BetterAuthPlugin[]
  getBetterAuthClientPlugins(): BetterAuthClientPlugin[]
  getBetterAuthServerPluginIds(): string[]
  getBetterAuthClientPluginIds(): string[]
  initializeAll(): Promise<void>
}

export function defineManifest<const TManifest extends AppModuleManifest>(
  manifest: TManifest
): TManifest {
  return manifest
}

export function defineModule<const TModule extends AppModule>(
  module: TModule
): TModule {
  return module
}

export function createModuleRegistry<const TModules extends readonly AppModule[]>(
  modules: TModules
): ModuleRegistry<TModules> {
  assertUniqueModuleKeys(modules)
  assertValidDependencies(modules)
  const orderedModules = resolveTopologicalOrder(modules)

  let initPromise: Promise<void> | null = null
  let initialized = false

  const registry: ModuleRegistry<TModules> = {
    modules,

    getModule(key) {
      const module = modules.find((item) => item.key === key)

      if (!module) {
        throw new Error(`Module "${String(key)}" is not registered`)
      }

      return module as Extract<TModules[number], { readonly key: typeof key }>
    },

    getInitializationOrder() {
      return orderedModules
    },

    getBetterAuthServerPlugins(ctx) {
      return orderedModules.flatMap((module) => [
        ...(module.betterAuth?.serverPlugins ?? []),
        ...(ctx && module.betterAuth?.createServerPlugins
          ? module.betterAuth.createServerPlugins(ctx)
          : []),
      ])
    },

    getBetterAuthClientPlugins() {
      return orderedModules.flatMap((module) => [
        ...(module.betterAuth?.clientPlugins ?? []),
        ...(module.betterAuth?.createClientPlugins ? module.betterAuth.createClientPlugins() : []),
      ])
    },

    getBetterAuthServerPluginIds() {
      return orderedModules.flatMap((module) => module.betterAuth?.serverPluginIds ?? [])
    },

    getBetterAuthClientPluginIds() {
      return orderedModules.flatMap((module) => module.betterAuth?.clientPluginIds ?? [])
    },

    async initializeAll() {
      if (initialized) return
      if (initPromise) return initPromise

      initPromise = (async () => {
        for (const module of orderedModules) {
          if (module.setup) {
            await module.setup({ registry })
          }
        }
        initialized = true
      })().catch((err) => {
        initPromise = null
        throw err
      })

      return initPromise
    },
  }

  return registry
}

function assertUniqueModuleKeys(modules: readonly AppModule[]): void {
  const seen = new Set<string>()

  for (const module of modules) {
    if (seen.has(module.key)) {
      throw new Error(`Duplicate module key "${module.key}"`)
    }

    seen.add(module.key)
  }
}

function assertValidDependencies(modules: readonly AppModule[]): void {
  const keys = new Set(modules.map((module) => module.key))

  for (const module of modules) {
    for (const dep of module.dependencies ?? []) {
      if (!keys.has(dep)) {
        throw new Error(`Module "${module.key}" declares missing dependency "${dep}"`)
      }
    }
  }
}

function resolveTopologicalOrder(modules: readonly AppModule[]): readonly AppModule[] {
  const byKey = new Map(modules.map((module) => [module.key, module]))
  const state = new Map<string, 'visiting' | 'visited'>()
  const stack: string[] = []
  const ordered: AppModule[] = []

  const visit = (module: AppModule) => {
    const current = state.get(module.key)
    if (current === 'visited') return
    if (current === 'visiting') {
      const cycleStart = stack.indexOf(module.key)
      const cycle = [...stack.slice(cycleStart), module.key].join(' -> ')
      throw new Error(`Circular module dependency detected: ${cycle}`)
    }

    state.set(module.key, 'visiting')
    stack.push(module.key)

    for (const dep of module.dependencies ?? []) {
      const target = byKey.get(dep)
      if (target) visit(target)
    }

    stack.pop()
    state.set(module.key, 'visited')
    ordered.push(module)
  }

  for (const module of modules) {
    visit(module)
  }

  return ordered
}
