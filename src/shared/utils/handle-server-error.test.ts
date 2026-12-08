import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleServerError } from './handle-server-error'

vi.mock('sonner', () => {
  return {
    toast: {
      error: vi.fn(),
    },
  }
})

beforeEach(() => {
  vi.clearAllMocks()
})

describe('handleServerError', () => {
  it('does not throw', () => {
    expect(() => handleServerError(new Error('boom'))).not.toThrow()
  })

  it('ignores AbortError without toasting', () => {
    const abortErr = new Error('aborted')
    abortErr.name = 'AbortError'
    handleServerError(abortErr)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('uses Error.message when available', () => {
    handleServerError(new Error('保存失败'))
    expect(toast.error).toHaveBeenCalledWith('保存失败')
  })

  it('uses SafeError message when provided', () => {
    handleServerError({ code: 'FORBIDDEN', status: 403, message: '无权限执行此操作' })
    expect(toast.error).toHaveBeenCalledWith('无权限执行此操作')
  })

  it('shows content not found when status is 204', () => {
    handleServerError({ status: 204 })
    expect(toast.error).toHaveBeenCalledWith('未找到相关内容')
  })

  it('falls back to default message for unknown error shapes', () => {
    handleServerError({})
    expect(toast.error).toHaveBeenCalledWith('操作失败，请稍后重试')
  })
})
