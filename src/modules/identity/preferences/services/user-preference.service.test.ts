import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockDb = vi.hoisted(() => ({
  userPreference: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
  },
}))

vi.mock('@/shared/lib/db', () => ({
  default: mockDb,
}))

import { DEFAULT_USER_PREFERENCE, UserPreferenceService } from './user-preference.service'

describe('UserPreferenceService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns default preference when user has no persisted record', async () => {
    mockDb.userPreference.findUnique.mockResolvedValue(null)

    const result = await UserPreferenceService.getForUser('user-1')

    expect(result).toEqual(DEFAULT_USER_PREFERENCE)
    expect(mockDb.userPreference.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1' } })
    )
  })

  it('normalizes persisted dates and invalid sidebar items on read', async () => {
    mockDb.userPreference.findUnique.mockResolvedValue({
      birthDate: new Date('1995-04-12T00:00:00.000Z'),
      language: 'zh',
      notificationType: 'mentions',
      communicationEmails: true,
      socialEmails: false,
      marketingEmails: true,
      securityEmails: true,
      sidebarItems: ['home', 'unknown_key', 'home', 'documents'],
    })

    const result = await UserPreferenceService.getForUser('user-1')

    expect(result).toEqual({
      birthDate: '1995-04-12',
      language: 'zh',
      notificationType: 'mentions',
      communicationEmails: true,
      socialEmails: false,
      marketingEmails: true,
      securityEmails: true,
      sidebarItems: ['home', 'documents'],
    })
  })

  it('validates birthDate and upserts preference updates', async () => {
    await expect(
      UserPreferenceService.updateForUser('user-1', { birthDate: '2026-02-30' })
    ).rejects.toThrow('出生日期格式不正确')

    mockDb.userPreference.upsert.mockResolvedValue({
      birthDate: new Date('1998-09-01T00:00:00.000Z'),
      language: 'en',
      notificationType: 'none',
      communicationEmails: true,
      socialEmails: false,
      marketingEmails: false,
      securityEmails: true,
      sidebarItems: ['recents', 'desktop'],
    })

    const updated = await UserPreferenceService.updateForUser('user-1', {
      birthDate: '1998-09-01',
      language: 'en',
      notificationType: 'none',
      communicationEmails: true,
      socialEmails: false,
      sidebarItems: ['recents', 'desktop'],
    })

    expect(mockDb.userPreference.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        update: expect.objectContaining({
          language: 'en',
          notificationType: 'none',
          communicationEmails: true,
          socialEmails: false,
          sidebarItems: ['recents', 'desktop'],
        }),
      })
    )
    expect(updated.birthDate).toBe('1998-09-01')
    expect(updated.sidebarItems).toEqual(['recents', 'desktop'])
  })
})
