export type AppMode = 'demo' | 'cloud'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json')
  const response = await fetch(`/api${path}`, { credentials: 'same-origin', ...init, headers })
  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error: unknown }).error)
        : `HTTP ${response.status}`
    throw new ApiError(message, response.status)
  }
  return data as T
}

/**
 * The app has two modes and needs no configuration to pick one:
 *
 *   cloud — a Pages Function answered GET /api/health, so the D1 API is there.
 *   demo  — nothing answered (plain `npm run dev`, `vite preview`, a static
 *           host), so everything stays in this browser's localStorage.
 *
 * The content-type check matters: a dev server that answers unknown paths with
 * index.html would otherwise look like a working API.
 */
export async function detectMode(): Promise<AppMode> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2500)
    const response = await fetch('/api/health', { credentials: 'same-origin', signal: controller.signal })
    clearTimeout(timer)
    const contentType = response.headers.get('content-type') ?? ''
    if (!response.ok || !contentType.includes('application/json')) return 'demo'
    const data = (await response.json()) as { ok?: boolean; ready?: boolean }
    // An API that is up but not configured (no session secret) cannot sign
    // anyone in, so the app stays in demo mode rather than showing a dead login.
    return data.ok && data.ready !== false ? 'cloud' : 'demo'
  } catch {
    return 'demo'
  }
}
