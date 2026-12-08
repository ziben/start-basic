import { loadLocalEnv } from './src/infrastructure/env/load-local-env'

loadLocalEnv()
import { defineConfig } from 'prisma/config'
import { getDirectDatabaseUrl } from './src/infrastructure/db/database-url'

const DATABASE_URL = getDirectDatabaseUrl()

export default defineConfig({
  schema: 'db/prisma/schema.prisma',
  migrations: {
    seed: 'pnpm exec tsx db/prisma/seed.ts',
    path: 'db/prisma/migrations_pg',
  },
  datasource: {
    url: DATABASE_URL,
  },
})
