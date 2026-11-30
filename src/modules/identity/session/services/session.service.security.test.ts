import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  count: vi.fn(),
  findMany: vi.fn(),
}))

vi.mock('@/shared/lib/db', () => ({
  default: {
    session: {
      count: mocks.count,
      findMany: mocks.findMany,
    },
  },
}))

import { SessionService } from './session.service'

describe('SessionService sortBy allowlist', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.count.mockResolvedValue(0)
    mocks.findMany.mockResolvedValue([])
  })

  it('ignores non-allowlisted sortBy such as token and falls back to createdAt desc', async () => {
    await SessionService.getList({ sortBy: 'token', sortDir: 'asc' })

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'desc' },
      })
    )
  })

  it('forwards allowlisted sortBy fields', async () => {
    await SessionService.getList({ sortBy: 'expiresAt', sortDir: 'asc' })

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { expiresAt: 'asc' },
      })
    )
  })
})
