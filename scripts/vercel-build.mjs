import { spawnSync } from 'node:child_process'

function runPnpm(args) {
  const command = ['pnpm', ...args].join(' ')
  console.log(`[vercel-build] Running: ${command}`)

  const result =
    process.platform === 'win32'
      ? spawnSync(command, { stdio: 'inherit', shell: true })
      : spawnSync('pnpm', args, { stdio: 'inherit' })

  if (result.error) {
    console.error(`[vercel-build] Failed to run ${command}:`, result.error)
    process.exit(1)
  }

  if ((result.status ?? 1) !== 0) {
    process.exit(result.status ?? 1)
  }
}

runPnpm(['run', 'db:gen'])

const hasDatabaseUrl = Boolean(
  process.env.DIRECT_URL?.trim() ||
    process.env.DATABASE_URL_UNPOOLED?.trim() ||
    process.env.DATABASE_URL?.trim(),
)
const shouldMigrate =
  process.env.VERCEL_ENV === 'production' || process.env.VERCEL_RUN_MIGRATIONS === 'true'

if (shouldMigrate && hasDatabaseUrl) {
  runPnpm(['exec', 'prisma', 'migrate', 'deploy'])
} else {
  console.log('[vercel-build] Skipping prisma migrate deploy (not production or no DB URL)')
}

if (process.env.VERCEL_RUN_SEED === 'true') {
  runPnpm(['run', 'db:seed'])
}

runPnpm(['run', 'build'])
