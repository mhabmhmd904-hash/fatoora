import { describe, expect, it } from 'vitest'
import {
  createSessionToken,
  emailProblem,
  hashPassword,
  passwordProblem,
  readSessionToken,
  verifyPassword,
} from '../functions/_lib/auth'

const secret = 'test-secret-long-enough-to-sign'

describe('password hashing', () => {
  it('accepts the password it hashed and rejects another', async () => {
    const stored = await hashPassword('correct horse battery')
    expect(stored.startsWith('pbkdf2$100000$')).toBe(true)
    expect(await verifyPassword('correct horse battery', stored)).toBe(true)
    expect(await verifyPassword('correct horse batterY', stored)).toBe(false)
  })

  it('never stores the same hash twice for the same password', async () => {
    const first = await hashPassword('same password')
    const second = await hashPassword('same password')
    expect(first).not.toBe(second)
  })

  it('refuses malformed or empty stored hashes instead of throwing', async () => {
    expect(await verifyPassword('anything', '')).toBe(false)
    expect(await verifyPassword('anything', 'plain-text-password')).toBe(false)
    expect(await verifyPassword('anything', 'pbkdf2$1$abc$def')).toBe(false)
  })

  it('validates password and email input', () => {
    expect(passwordProblem('short')).not.toBeNull()
    expect(passwordProblem('longenough1')).toBeNull()
    expect(emailProblem('not-an-email')).not.toBeNull()
    expect(emailProblem('seller@example.com')).toBeNull()
  })
})

describe('session tokens', () => {
  it('reads back the user id from its own token', async () => {
    const token = await createSessionToken('user-1', secret, 60)
    expect(await readSessionToken(token, secret)).toBe('user-1')
  })

  it('rejects a token whose payload was edited', async () => {
    const token = await createSessionToken('user-1', secret, 60)
    const [payload, signature] = token.split('.')
    const tampered = `${payload.slice(0, -2)}${payload.slice(-2) === 'AA' ? 'BB' : 'AA'}.${signature}`
    expect(await readSessionToken(tampered, secret)).toBeNull()
  })

  it('rejects a token signed with a different secret', async () => {
    const token = await createSessionToken('user-1', secret, 60)
    expect(await readSessionToken(token, 'another-secret-long-enough')).toBeNull()
  })

  it('rejects an expired token', async () => {
    const token = await createSessionToken('user-1', secret, 60, Date.now() - 120_000)
    expect(await readSessionToken(token, secret)).toBeNull()
  })

  it('rejects nothing at all', async () => {
    expect(await readSessionToken(null, secret)).toBeNull()
    expect(await readSessionToken('', secret)).toBeNull()
    expect(await readSessionToken('no-dot-here', secret)).toBeNull()
  })
})
