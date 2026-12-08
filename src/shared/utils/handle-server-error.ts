import { toast } from 'sonner'

export function handleServerError(error: unknown) {
  const err = error as Record<string, unknown> | null

  if (
    err &&
    typeof err === 'object' &&
    typeof err.name === 'string' &&
    err.name === 'AbortError'
  ) {
    return
  }

  let errMsg = '操作失败，请稍后重试'

  if (error instanceof Error && error.message.trim()) {
    errMsg = error.message
  } else if (err && typeof err === 'object') {
    if (typeof err.message === 'string' && err.message.trim()) {
      errMsg = err.message
    } else if (typeof err.status === 'number' && err.status === 204) {
      errMsg = '未找到相关内容'
    } else if (typeof err.response === 'object' && err.response) {
      const resp = err.response as Record<string, unknown>
      const data = resp.data as Record<string, unknown> | undefined
      if (data && typeof data.title === 'string') {
        errMsg = data.title
      }
    }
  }

  toast.error(errMsg)
}
