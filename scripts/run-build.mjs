import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const viteBin = resolve(process.cwd(), 'node_modules/vite/bin/vite.js')
const result = spawnSync(process.execPath, [viteBin, 'build', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
  },
})

if (result.error) {
  console.error(result.error)
  process.exit(1)
}
process.exit(result.status ?? 1)
