import { apiFetch } from './api'

export interface SessionUser {
  id: string
  email: string
}

export async function fetchMe(): Promise<SessionUser | null> {
  const data = await apiFetch<{ user: SessionUser | null }>('/auth/me')
  return data.user
}

export async function signIn(email: string, password: string): Promise<SessionUser> {
  const data = await apiFetch<{ user: SessionUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  return data.user
}

export async function signUp(email: string, password: string): Promise<SessionUser> {
  const data = await apiFetch<{ user: SessionUser }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  return data.user
}

export async function signOut(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' })
}
