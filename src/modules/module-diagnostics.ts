import { moduleManifests } from './manifests'

export type ModuleDiagnosticsExportGroup = { name: string; keys: string[] }
export type ModuleDiagnosticsItem = {
  key: string
  version?: string
  dependencies: string[]
  exports: ModuleDiagnosticsExportGroup[]
  betterAuthServerPluginIds: string[]
  betterAuthClientPluginIds: string[]
}

export const moduleDiagnostics: ModuleDiagnosticsItem[] = moduleManifests.map((manifest) => ({
  key: manifest.key,
  version: manifest.version,
  dependencies: [...(manifest.dependencies ?? [])],
  exports: (manifest.exports ?? []).map((group) => ({
    name: group.name,
    keys: [...group.keys],
  })),
  betterAuthServerPluginIds: [...(manifest.betterAuth?.serverPluginIds ?? [])],
  betterAuthClientPluginIds: [...(manifest.betterAuth?.clientPluginIds ?? [])],
}))
