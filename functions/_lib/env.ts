export interface Env {
  DB: D1Database
  SESSION_SECRET?: string
}

export const SESSION_COOKIE = 'fatoora_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30
