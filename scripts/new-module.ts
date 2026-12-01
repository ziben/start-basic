import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

function parseArgs(argv: string[]) {
  const flags = new Set<string>()
  const values = new Map<string, string>()
  const positionals: string[] = []

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    if (!arg.startsWith('--')) {
      positionals.push(arg)
      continue
    }
    const next = argv[i + 1]
    if (next && !next.startsWith('--')) {
      values.set(arg.slice(2), next)
      i++
    } else {
      flags.add(arg.slice(2))
    }
  }

  return {
    key: positionals[0] ?? '',
    title: values.get('title'),
    featureFlag: flags.has('feature-flag'),
    withSchema: flags.has('with-schema'),
    dryRun: flags.has('dry-run'),
  }
}

function toCamelCase(key: string): string {
  return key.replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase())
}

function toPascalCase(key: string): string {
  const camel = toCamelCase(key)
  return camel.charAt(0).toUpperCase() + camel.slice(1)
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (!opts.key || !/^[a-z][a-z0-9-]*$/.test(opts.key)) {
    console.error('用法: pnpm module:new <kebab-case-key> [--title <中文名称>] [--feature-flag] [--with-schema] [--dry-run]')
    process.exit(1)
  }

  const camel = toCamelCase(opts.key)
  const pascal = toPascalCase(opts.key)
  const displayTitle = opts.title || pascal
  const moduleDir = join(process.cwd(), 'src/modules', opts.key)

  if (existsSync(moduleDir)) {
    console.error(`模块目录已存在: ${moduleDir}`)
    process.exit(1)
  }

  const manifestFile = `import { defineManifest } from '~/core/module-registry'

export const ${camel}Manifest = defineManifest({
  key: '${opts.key}',
  version: '1.0.0',
  dependencies: ['auth'],
${opts.featureFlag ? `  featureFlag: 'module.${opts.key}.enabled',\n  routePrefixes: ['/${opts.key}'],\n` : ''}${opts.withSchema ? `  ownedTables: ['${camel}Record'],\n` : ''}  navigation: [
    {
      group: '业务管理',
      items: [{ title: '${displayTitle}', url: '/${opts.key}', icon: 'Boxes' }],
    },
  ],
  exports: [{ name: 'services', keys: ['${pascal}Service'] }],
})
`

  const moduleFile = `import { defineModule } from '~/core/module-registry'
import { ${camel}Manifest } from './manifest'
import { ${pascal}Service } from './shared/services/${opts.key}.service'

export const ${camel}Module = defineModule({
  key: ${camel}Manifest.key,
  version: ${camel}Manifest.version,
  dependencies: ${camel}Manifest.dependencies,
  manifest: ${camel}Manifest,
  exports: {
    services: {
      ${pascal}Service,
    },
  },
})

export type ${pascal}Module = typeof ${camel}Module
`

  const indexFile = `export { ${camel}Manifest } from './manifest'
`

  const serviceFile = `export const ${pascal}Service = {
  async health() {
    return { module: '${opts.key}', ok: true }
  },
}
`

  const testFile = `import { describe, expect, it } from 'vitest'
import { ${camel}Module } from './module'
import { ${pascal}Service } from './shared/services/${opts.key}.service'

describe('${camel}Module', () => {
  it('declares auth dependency and service exports', () => {
    expect(${camel}Module.key).toBe('${opts.key}')
    expect(${camel}Module.dependencies).toEqual(['auth'])
    expect(${camel}Module.exports?.services).toEqual({ ${pascal}Service })
  })
})
`

  const outputs: Array<{ path: string; content: string }> = [
    { path: join(moduleDir, 'manifest.ts'), content: manifestFile },
    { path: join(moduleDir, 'module.ts'), content: moduleFile },
    { path: join(moduleDir, 'index.ts'), content: indexFile },
    { path: join(moduleDir, `shared/services/${opts.key}.service.ts`), content: serviceFile },
    { path: join(moduleDir, 'module.test.ts'), content: testFile },
  ]

  if (opts.withSchema) {
    outputs.push({
      path: join(process.cwd(), `db/prisma/schema/09-${opts.key}.prisma.part`),
      content: `model ${pascal}Record {\n  id        String   @id @default(cuid())\n  createdAt DateTime @default(now())\n  updatedAt DateTime @updatedAt\n}\n`,
    })
  }

  for (const item of outputs) {
    const rel = relative(process.cwd(), item.path).replace(/\\/g, '/')
    if (opts.dryRun) {
      console.log(`[dry-run] create ${rel}`)
    } else {
      mkdirSync(join(item.path, '..'), { recursive: true })
      writeFileSync(item.path, item.content, 'utf8')
      console.log(`created ${rel}`)
    }
  }

  console.log('\n下一步注册清册:')
  console.log(`1. src/modules/manifests.ts 导入并加入: ${camel}Manifest`)
  console.log(`2. src/modules/index.ts 导入并注册: ${camel}Module`)
  if (opts.featureFlag) {
    console.log(`3. src/infrastructure/config/runtime-config-defaults.ts 增加开关键: 'module.${opts.key}.enabled'`)
  }
  if (opts.withSchema) {
    console.log('4. 运行 pnpm db:gen 并生成 PostgreSQL 迁移')
  }
}

main()
