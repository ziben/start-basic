import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  parseState: vi.fn(),
  generateState: vi.fn(async () => ({ state: 'generated-state' })),
  setSessionCookie: vi.fn(async () => {}),
  deleteVerificationByIdentifier: vi.fn(),
  findAccountOwnerByKey: vi.fn(),
  findUserByEmail: vi.fn(),
  createOAuthUser: vi.fn(),
  linkAccount: vi.fn(),
  createSession: vi.fn(),
}))

vi.mock('better-auth', () => ({
  generateState: mocks.generateState,
  parseState: mocks.parseState,
}))

vi.mock('better-auth/api', () => ({
  createAuthEndpoint: (_path: string, _opts: unknown, handler: (ctx: unknown) => Promise<unknown>) => ({
    handler,
  }),
}))

vi.mock('better-auth/cookies', () => ({
  setSessionCookie: mocks.setSessionCookie,
}))

import { wechatOAuth } from './wechat-oauth'

describe('wechatOAuth security', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('validates OAuth state via parseState and refuses pre-registered synthetic email takeover', async () => {
    const plugin = wechatOAuth({
      appId: 'wx_app',
      appSecret: 'wx_secret',
      syntheticEmailDomain: 'wechat.local',
    })

    const callbackEndpoint = plugin.endpoints['/oauth2/callback/wechat'] as unknown as {
      handler: (ctx: unknown) => Promise<unknown>
    }

    mocks.parseState.mockResolvedValue({ callbackURL: '/m' })
    mocks.findAccountOwnerByKey.mockResolvedValue(null)
    mocks.findUserByEmail.mockResolvedValue({
      user: { id: 'attacker-user', email: 'wx_union_1@wechat.local' },
      accounts: [{ id: 'acc-cred', providerId: 'credential' }],
    })

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'at_1', openid: 'oid_1' }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ unionid: 'wx_union_1', openid: 'oid_1', nickname: 'Victim' }), { status: 200 })
      )

    const ctx = {
      query: { code: 'code_1', state: 'state_1' },
      redirect: (url: string) => new Error(`REDIRECT:${url}`),
      context: {
        baseURL: 'https://example.com/api/auth',
        internalAdapter: {
          deleteVerificationByIdentifier: mocks.deleteVerificationByIdentifier,
          findAccountOwnerByKey: mocks.findAccountOwnerByKey,
          findUserByEmail: mocks.findUserByEmail,
          createOAuthUser: mocks.createOAuthUser,
          linkAccount: mocks.linkAccount,
          createSession: mocks.createSession,
        },
      },
    }

    await expect(callbackEndpoint.handler(ctx)).rejects.toThrow('REDIRECT:/m?error=wechat_account_conflict')

    expect(mocks.parseState).toHaveBeenCalledWith(ctx)
    expect(mocks.deleteVerificationByIdentifier).not.toHaveBeenCalled()
    expect(mocks.linkAccount).not.toHaveBeenCalled()
    expect(mocks.createOAuthUser).not.toHaveBeenCalled()

    fetchSpy.mockRestore()
  })
})
