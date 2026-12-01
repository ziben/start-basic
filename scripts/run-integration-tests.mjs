import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const vitestBin = resolve(process.cwd(), 'node_modules/vitest/vitest.mjs')
const result = spawnSync(process.execPath, [vitestBin, 'run', 'tests/integration', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    RUN_DB_INTEGRATION_TESTS: 'true',
  },
})

if (result.error) {
  console.error(result.error)
  process.exit(1)
}
process.exit(result.status ?? 1)
