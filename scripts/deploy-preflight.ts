import { loadLocalEnv } from '../src/infrastructure/env/load-local-env'

loadLocalEnv()

import { runDeployPreflight } from '../src/infrastructure/deploy/preflight'

const result = await runDeployPreflight()

if (!result.passed) {
  console.error(`Deploy preflight failed:\n- ${result.failures.join('\n- ')}`)
  process.exit(1)
}

console.log('Deploy preflight passed: configuration, build output, migrations, and optional health check are ready.')
