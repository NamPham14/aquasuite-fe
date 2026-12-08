import { store } from '../../../app/store'
import { getApiBaseUrl } from '../../../shared/api/apiBaseUrl'

/**
 * Tải Blob từ endpoint cần xác thực Bearer token trong Redux store.
 */
export async function fetchAuthorizedBlob(
  relativeApiPath: string,
  mimeTypeHint?: string | null,
): Promise<Blob> {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '')
  const path = relativeApiPath.startsWith('/') ? relativeApiPath : `/${relativeApiPath}`
  const token = store.getState().auth?.accessToken

  const res = await fetch(`${baseUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })

  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const json = await res.json()
      if (json?.message) detail = json.message
    } catch {
      // Bỏ qua nếu response không phải JSON
    }
    throw new Error(detail)
  }

  const rawBlob = await res.blob()
  return mimeTypeHint ? new Blob([rawBlob], { type: mimeTypeHint }) : rawBlob
}

export async function fetchAuthorizedJson<T>(relativeApiPath: string): Promise<T> {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '')
  const path = relativeApiPath.startsWith('/') ? relativeApiPath : `/${relativeApiPath}`
  const token = store.getState().auth?.accessToken

  const res = await fetch(`${baseUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })

  const json = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(json?.message || `HTTP ${res.status}`)
  }
  return (json?.data ?? json) as T
}

/**
 * Tải xuống tệp đính kèm từ endpoint bảo vệ bằng Bearer token và kích hoạt lưu file trên trình duyệt.
 */
export async function triggerAuthorizedFileDownload(
  relativeApiPath: string,
  fileName: string,
): Promise<void> {
  const blob = await fetchAuthorizedBlob(relativeApiPath)
  const url = URL.createObjectURL(blob)
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    URL.revokeObjectURL(url)
  }
}
