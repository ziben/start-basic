import dotenv from 'dotenv'
import { existsSync } from 'node:fs'
import path from 'node:path'

/**
 * 加载本地环境变量：优先级始终为 process.env > .env.local > .env。
 */
export function loadLocalEnv(cwd: string = process.cwd()): void {
  const localEnvPath = path.resolve(cwd, '.env.local')
  if (existsSync(localEnvPath)) {
    dotenv.config({ path: localEnvPath, quiet: true })
  }

  const envPath = path.resolve(cwd, '.env')
  if (existsSync(envPath)) {
    dotenv.config({ path: envPath, quiet: true })
  }
}
