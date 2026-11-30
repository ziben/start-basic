import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  systemConfigCreate: vi.fn(),
  systemConfigFindMany: vi.fn(),
  systemConfigFindUnique: vi.fn(),
  systemConfigUpdate: vi.fn(),
  systemConfigChangeCreate: vi.fn(),
  systemConfigChangeFindMany: vi.fn(),
}))

vi.mock('~/shared/lib/db', () => ({
  getDb: vi.fn(async () => ({
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        systemConfig: {
          create: mocks.systemConfigCreate,
          findUnique: mocks.systemConfigFindUnique,
          update: mocks.systemConfigUpdate,
        },
        systemConfigChange: {
          create: mocks.systemConfigChangeCreate,
        },
      }),
    systemConfig: {
      findMany: mocks.systemConfigFindMany,
      findUnique: mocks.systemConfigFindUnique,
    },
    systemConfigChange: {
      findMany: mocks.systemConfigChangeFindMany,
    },
  })),
}))

vi.mock('~/infrastructure/config/runtime-config', () => ({
  refreshRuntimeConfig: vi.fn(async () => ({ refreshedAt: Date.now() })),
}))

vi.mock('~/modules/events', () => ({
  appEventBus: {
    emit: vi.fn(async () => {}),
  },
}))

import { RuntimeConfigService, SECRET_MASK } from './runtime-config.service'

describe('RuntimeConfigService security', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('rejects creating a config that is both secret and public', async () => {
    await expect(
      RuntimeConfigService.create({
        key: 'wechat.secret',
        value: 'top-secret',
        category: 'security',
        valueType: 'STRING',
        isSecret: true,
        isPublic: true,
      })
    ).rejects.toThrow('敏感配置不能设为公开')
  })

  it('rejects updating a secret config to public', async () => {
    mocks.systemConfigFindUnique.mockResolvedValue({
      id: 'cfg-1',
      key: 'wechat.secret',
      value: 'top-secret',
      category: 'security',
      valueType: 'STRING',
      isSecret: true,
      isPublic: false,
      isEnabled: true,
      version: 1,
      description: null,
      updatedBy: 'admin-1',
      publishedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    await expect(
      RuntimeConfigService.update({
        id: 'cfg-1',
        value: '',
        isPublic: true,
      })
    ).rejects.toThrow('敏感配置不能设为公开')
  })

  it('filters listPublic by isSecret=false and omits updatedBy/isSecret in select', async () => {
    mocks.systemConfigFindMany.mockResolvedValue([])

    await RuntimeConfigService.listPublic()

    expect(mocks.systemConfigFindMany).toHaveBeenCalledWith({
      where: {
        isPublic: true,
        isEnabled: true,
        isSecret: false,
      },
      select: expect.not.objectContaining({
        updatedBy: true,
        isSecret: true,
      }),
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    })
  })

  it('masks secret values in list, create, update, and listChanges while preserving existing value on blank update', async () => {
    const now = new Date()
    mocks.systemConfigCreate.mockResolvedValue({
      id: 'cfg-1',
      key: 'api.key',
      value: 'real-secret',
      category: 'security',
      valueType: 'STRING',
      isSecret: true,
      isPublic: false,
      isEnabled: true,
      version: 1,
      description: null,
      updatedBy: 'admin-1',
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    })

    const created = await RuntimeConfigService.create({
      key: 'api.key',
      value: 'real-secret',
      category: 'security',
      valueType: 'STRING',
      isSecret: true,
      isPublic: false,
    })

    expect(created.value).toBe(SECRET_MASK)
    expect(mocks.systemConfigChangeCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          newValue: SECRET_MASK,
        }),
      })
    )

    mocks.systemConfigFindMany.mockResolvedValue([
      {
        id: 'cfg-1',
        key: 'api.key',
        value: 'real-secret',
        category: 'security',
        valueType: 'STRING',
        isSecret: true,
        isPublic: false,
        isEnabled: true,
        version: 1,
        description: null,
        updatedBy: 'admin-1',
        publishedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ])
    const listed = await RuntimeConfigService.list()
    expect(listed[0].value).toBe(SECRET_MASK)

    mocks.systemConfigFindUnique.mockResolvedValue({
      id: 'cfg-1',
      key: 'api.key',
      value: 'real-secret',
      category: 'security',
      valueType: 'STRING',
      isSecret: true,
      isPublic: false,
      isEnabled: true,
      version: 1,
      description: null,
      updatedBy: 'admin-1',
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    mocks.systemConfigUpdate.mockResolvedValue({
      id: 'cfg-1',
      key: 'api.key',
      value: 'real-secret',
      category: 'security',
      valueType: 'STRING',
      isSecret: true,
      isPublic: false,
      isEnabled: true,
      version: 2,
      description: 'updated desc',
      updatedBy: 'admin-1',
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
    })

    const updated = await RuntimeConfigService.update({
      id: 'cfg-1',
      value: '',
      description: 'updated desc',
    })
    expect(updated.value).toBe(SECRET_MASK)
    expect(mocks.systemConfigUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          value: 'real-secret',
        }),
      })
    )

    mocks.systemConfigFindUnique.mockResolvedValue({ isSecret: true })
    mocks.systemConfigChangeFindMany.mockResolvedValue([
      {
        id: 'chg-1',
        configId: 'cfg-1',
        configKey: 'api.key',
        oldValue: 'old-plain',
        newValue: 'new-plain',
        valueType: 'STRING',
        changeType: 'UPDATE',
        operatorId: 'admin-1',
        operatorName: 'Admin',
        note: null,
        createdAt: now,
      },
    ])
    const changes = await RuntimeConfigService.listChanges('cfg-1')
    expect(changes[0].oldValue).toBe(SECRET_MASK)
    expect(changes[0].newValue).toBe(SECRET_MASK)
  })
})
