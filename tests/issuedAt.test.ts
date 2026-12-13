import { describe, expect, it } from 'vitest'
import { formatOffset, isoWithOffset, splitIssuedAt, withIssueDate, withIssueTime } from '../src/lib/format'
import { docIssuedAt, docIssuedTime } from '../src/lib/issued'
import { decodeZatcaPayload, zatcaQrPayload } from '../src/lib/zatca'

describe('issue timestamp formatting', () => {
  it('renders offsets as ±HH:MM', () => {
    expect(formatOffset(180)).toBe('+03:00')
    expect(formatOffset(-300)).toBe('-05:00')
    expect(formatOffset(0)).toBe('+00:00')
    expect(formatOffset(330)).toBe('+05:30')
    expect(formatOffset(-210)).toBe('-03:30')
  })

  it('keeps the local wall clock and appends the offset', () => {
    const instant = new Date('2026-12-13T07:38:05Z')
    expect(isoWithOffset(instant, 180)).toBe('2026-12-13T10:38:05+03:00')
    expect(isoWithOffset(instant, -300)).toBe('2026-12-13T02:38:05-05:00')
    expect(isoWithOffset(instant, 0)).toBe('2026-12-13T07:38:05+00:00')
  })

  it('splits a stored timestamp without reinterpreting it in the local zone', () => {
    expect(splitIssuedAt('2026-12-13T10:38:05+03:00')).toEqual({
      date: '2026-12-13',
      time: '10:38',
      seconds: '05',
      offset: '+03:00',
    })
    expect(splitIssuedAt('not a timestamp')).toBeNull()
  })

  it('moves the date and the time while keeping the recorded offset', () => {
    const stored = '2026-12-10T09:15:42+02:00'
    expect(withIssueDate(stored, '2027-01-05')).toBe('2027-01-05T09:15:42+02:00')
    expect(withIssueTime(stored, '18:40')).toBe('2026-12-10T18:40:42+02:00')
    expect(withIssueDate(stored, '')).toBe(stored)
    expect(withIssueTime(stored, 'oops')).toBe(stored)
  })
})

describe('document issue timestamp', () => {
  it('uses the stored timestamp exactly as recorded', () => {
    const doc = { issueDate: '2026-12-10', issuedAt: '2026-12-10T09:15:42+02:00' }
    expect(docIssuedAt(doc)).toBe('2026-12-10T09:15:42+02:00')
    expect(docIssuedTime(doc)).toBe('09:15')
  })

  it('is stable across repeated reads for a document with no stored timestamp', () => {
    const legacy = { issueDate: '2026-12-10', issuedAt: '' }
    const first = docIssuedAt(legacy)
    const second = docIssuedAt({ ...legacy })
    expect(first).toBe(second)
    expect(first.startsWith('2026-12-10T00:00:00')).toBe(true)
    expect(first.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(first)).toBe(true)
  })

  it('carries the real issue time into the QR payload', () => {
    const doc = { issueDate: '2026-12-10', issuedAt: '2026-12-10T09:15:42+02:00' }
    const payload = zatcaQrPayload({
      sellerName: 'مؤسسة نور التجارية',
      vatNumber: '310123456700003',
      timestamp: docIssuedAt(doc),
      totalWithVat: 115,
      vatTotal: 15,
    })
    const tag3 = decodeZatcaPayload(payload).find((field) => field.tag === 3)
    expect(tag3?.value).toBe('2026-12-10T09:15:42+02:00')
  })
})
