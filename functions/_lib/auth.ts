/**
 * Password hashing and stateless session tokens for the Pages Functions API.
 *
 * Passwords: PBKDF2-HMAC-SHA-256, 100k iterations (Workers rejects anything
 * above 100000), 16-byte random salt, stored
 * as `pbkdf2$<iterations>$<salt-b64url>$<hash-b64url>`.
 *
 * Sessions: `<payload>.<hmac>` where payload is `v1|<userId>|<expiresAtMs>`,
 * both parts base64url, signed with HMAC-SHA-256 using SESSION_SECRET. There is
 * no session table: the cookie is self-contained and verified on every request.
 * Logout clears the cookie, so a stolen cookie stays valid until it expires;
 * rotating SESSION_SECRET invalidates every session at once.
 *
 * Everything here uses WebCrypto only, so it runs in Workers and in Node 20+
 * (which is how the tests exercise it).
 */

const encoder = new TextEncoder()
const PBKDF2_ITERATIONS = 100_000
const SALT_BYTES = 16
const KEY_BITS = 256

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i]
  return diff === 0
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  // Copy into a plain ArrayBuffer: WebCrypto wants BufferSource, and the bytes
  // may arrive as a view over a wider or shared buffer.
  const saltBuffer = salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBuffer, iterations, hash: 'SHA-256' },
    key,
    KEY_BITS,
  )
  return new Uint8Array(bits)
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS)
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(hash)}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = (stored ?? '').split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false
  const iterations = Number.parseInt(parts[1], 10)
  if (!Number.isFinite(iterations) || iterations < 1000) return false
  const salt = fromBase64Url(parts[2])
  const expected = fromBase64Url(parts[3])
  const actual = await pbkdf2(password, salt, iterations)
  return timingSafeEqual(actual, expected)
}

async function hmac(secret: string, payload: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  return new Uint8Array(signature)
}

export async function createSessionToken(
  userId: string,
  secret: string,
  ttlSeconds: number,
  now = Date.now(),
): Promise<string> {
  const payload = `v1|${userId}|${now + ttlSeconds * 1000}`
  const signature = await hmac(secret, payload)
  return `${toBase64Url(encoder.encode(payload))}.${toBase64Url(signature)}`
}

/** Returns the user id for a valid, unexpired token, otherwise null. */
export async function readSessionToken(
  token: string | null,
  secret: string,
  now = Date.now(),
): Promise<string | null> {
  if (!token) return null
  const dot = token.indexOf('.')
  if (dot <= 0) return null
  const payloadBytes = fromBase64Url(token.slice(0, dot))
  const signature = fromBase64Url(token.slice(dot + 1))
  const payload = new TextDecoder().decode(payloadBytes)
  const expected = await hmac(secret, payload)
  if (!timingSafeEqual(signature, expected)) return null
  const [version, userId, expiresAt] = payload.split('|')
  if (version !== 'v1' || !userId) return null
  const expiry = Number.parseInt(expiresAt ?? '', 10)
  if (!Number.isFinite(expiry) || expiry < now) return null
  return userId
}

export function passwordProblem(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < 8) return 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
  if (password.length > 200) return 'كلمة المرور طويلة جدًا.'
  return null
}

export function emailProblem(email: unknown): string | null {
  if (typeof email !== 'string') return 'البريد الإلكتروني مطلوب.'
  const value = email.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'صيغة البريد الإلكتروني غير صحيحة.'
  if (value.length > 200) return 'البريد الإلكتروني طويل جدًا.'
  return null
}
