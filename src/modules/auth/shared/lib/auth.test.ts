import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = {
  version: 0,
}

vi.mock('./auth-init', () => ({
  getAuth: vi.fn(async () => ({
    version: state.version,
    api: {
      getSession: vi.fn(async () => ({ version: state.version })),
    },
  })),
  initAuth: vi.fn(async () => ({ version: state.version })),
  reinitAuth: vi.fn(async () => {
    state.version += 1
    return { version: state.version }
  }),
}))

vi.mock('./auth-dynamic', () => ({
  clearAccessControlCache: vi.fn(),
}))

import { auth, getAuth, reinitAuth } from './auth'

describe('auth proxy delegation', () => {
  beforeEach(() => {
    state.version = 1
  })

  it('uses the rebuilt auth instance after reinitAuth()', async () => {
    const initial = await getAuth()
    expect(initial).toMatchObject({ version: 1 })
    expect(await auth.api.getSession({})).toEqual({ version: 1 })

    await reinitAuth()

    const refreshed = await getAuth()
    expect(refreshed).toMatchObject({ version: 2 })
    expect(await auth.api.getSession({})).toEqual({ version: 2 })
  })
})
