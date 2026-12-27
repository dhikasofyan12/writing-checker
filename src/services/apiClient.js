const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
const TOKEN_KEY = 'wc-auth-token'

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Ignore storage quota or private mode restrictions.
  }
}

export class ApiError extends Error {
  constructor(message, status, code = 'API_ERROR', details = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, token = getAuthToken(), signal, timeoutMs = 20000 } = options
  const headers = {
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }

  const timeoutController = new AbortController()
  const timer = setTimeout(() => timeoutController.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs)
  const combinedController = new AbortController()
  let externalAbortHandler
  let timeoutAbortHandler
  const forwardAbort = source => {
    if (!combinedController.signal.aborted) combinedController.abort(source.reason)
  }
  let requestSignal = timeoutController.signal
  if (signal && typeof AbortSignal.any === 'function') {
    requestSignal = AbortSignal.any([signal, timeoutController.signal])
  } else if (signal) {
    externalAbortHandler = () => forwardAbort(signal)
    timeoutAbortHandler = () => forwardAbort(timeoutController.signal)
    signal.addEventListener('abort', externalAbortHandler, { once: true })
    timeoutController.signal.addEventListener('abort', timeoutAbortHandler, { once: true })
    if (signal.aborted) forwardAbort(signal)
    requestSignal = combinedController.signal
  }

  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: requestSignal
    })
  } catch (err) {
    if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
      const timedOut = timeoutController.signal.aborted && !signal?.aborted
      const abortErr = new ApiError(
        timedOut ? 'Permintaan melewati batas waktu.' : 'Permintaan dibatalkan.',
        0,
        timedOut ? 'TIMEOUT' : 'ABORTED'
      )
      throw abortErr
    }
    throw new ApiError('Tidak dapat terhubung ke server backend.', 0, 'NETWORK_ERROR')
  } finally {
    clearTimeout(timer)
    if (externalAbortHandler) signal.removeEventListener('abort', externalAbortHandler)
    if (timeoutAbortHandler) timeoutController.signal.removeEventListener('abort', timeoutAbortHandler)
  }

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('wc:auth-expired'))
    }
    throw new ApiError(
      payload?.error || `Permintaan gagal (HTTP ${response.status}).`,
      response.status,
      payload?.code || 'HTTP_ERROR',
      payload?.details || null
    )
  }
  return payload
}

export const api = {
  health: () => apiRequest('/api/health'),
  models: () => apiRequest('/api/models'),
  languages: () => apiRequest('/api/languages'),
  createWorkspace: () => apiRequest('/api/auth/workspace', { method: 'POST' }),
  register: data => apiRequest('/api/auth/register', { method: 'POST', body: data }),
  login: data => apiRequest('/api/auth/login', { method: 'POST', body: data }),
  demoLogin: () => apiRequest('/api/auth/demo', { method: 'POST' }),
  me: () => apiRequest('/api/auth/me'),
  listDocuments: (params = {}) => {
    const query = new URLSearchParams()
    if (params.q) query.set('q', params.q)
    if (params.page) query.set('page', String(params.page))
    if (params.limit) query.set('limit', String(params.limit))
    const qs = query.toString()
    return apiRequest(`/api/documents${qs ? `?${qs}` : ''}`)
  },
  createDocument: data => apiRequest('/api/documents', { method: 'POST', body: data }),
  getDocument: (id, signal) => apiRequest(`/api/documents/${encodeURIComponent(id)}`, { signal }),
  updateDocument: (id, data) => apiRequest(`/api/documents/${encodeURIComponent(id)}`, { method: 'PATCH', body: data }),
  deleteDocument: id => apiRequest(`/api/documents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  checkWriting: (data, signal) => apiRequest('/api/check', { method: 'POST', body: data, signal }),
  updateSuggestion: (id, status) => apiRequest(`/api/suggestions/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } }),
  listHistory: (page = 1, limit = 20) => apiRequest(`/api/history?page=${page}&limit=${limit}`),
  deleteHistory: id => apiRequest(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  analytics: () => apiRequest('/api/analytics'),
  getSettings: () => apiRequest('/api/settings'),
  updateSettings: data => apiRequest('/api/settings', { method: 'PATCH', body: data })
}
