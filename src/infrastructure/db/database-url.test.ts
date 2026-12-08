import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getDatabaseUrl, getDirectDatabaseUrl } from './database-url'

const workspace = resolve('fixtures', 'start-basic')

describe('getDatabaseUrl', () => {
  it('normalizes relative sqlite urls against cwd', () => {
    const value = getDatabaseUrl({
      cwd: workspace,
      env: {
        DATABASE_URL: 'file:./db/dev.db',
      } as NodeJS.ProcessEnv,
    })

    expect(value).toBe(`file:${resolve(workspace, 'db', 'dev.db').replace(/\\/g, '/')}`)
  })

  it('keeps absolute postgres urls unchanged', () => {
    const value = getDatabaseUrl({
      cwd: workspace,
      env: {
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/app?schema=public',
      } as NodeJS.ProcessEnv,
    })

    expect(value).toBe('postgresql://user:pass@localhost:5432/app?schema=public')
  })

  it('throws when DATABASE_URL is missing', () => {
    expect(() =>
      getDatabaseUrl({
        cwd: workspace,
        env: {} as NodeJS.ProcessEnv,
      })
    ).toThrow('DATABASE_URL is required')
  })
})

describe('getDirectDatabaseUrl', () => {
  it('prefers DIRECT_URL over DATABASE_URL_UNPOOLED and DATABASE_URL', () => {
    const value = getDirectDatabaseUrl({
      cwd: workspace,
      env: {
        DIRECT_URL: 'postgresql://direct@host/db',
        DATABASE_URL_UNPOOLED: 'postgresql://unpooled@host/db',
        DATABASE_URL: 'postgresql://pooled@host/db',
      } as NodeJS.ProcessEnv,
    })

    expect(value).toBe('postgresql://direct@host/db')
  })

  it('falls back to DATABASE_URL_UNPOOLED when DIRECT_URL is empty', () => {
    const value = getDirectDatabaseUrl({
      cwd: workspace,
      env: {
        DIRECT_URL: '   ',
        DATABASE_URL_UNPOOLED: 'postgresql://unpooled@host/db',
        DATABASE_URL: 'postgresql://pooled@host/db',
      } as NodeJS.ProcessEnv,
    })

    expect(value).toBe('postgresql://unpooled@host/db')
  })

  it('falls back to DATABASE_URL when direct urls are absent', () => {
    const value = getDirectDatabaseUrl({
      cwd: workspace,
      env: {
        DATABASE_URL: 'postgresql://pooled@host/db',
      } as NodeJS.ProcessEnv,
    })

    expect(value).toBe('postgresql://pooled@host/db')
  })

  it('throws when all database url env vars are missing', () => {
    expect(() =>
      getDirectDatabaseUrl({
        cwd: workspace,
        env: {} as NodeJS.ProcessEnv,
      })
    ).toThrow('DATABASE_URL is required')
  })
})
