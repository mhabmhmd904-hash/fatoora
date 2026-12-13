import { describe, expect, it } from 'vitest'
import { buildZatcaTlv, decodeZatcaPayload, zatcaQrPayload } from '../src/lib/zatca'

const fields = {
  sellerName: 'مؤسسة نور التجارية',
  vatNumber: '310123456700003',
  timestamp: '2026-12-13T09:30:00Z',
  totalWithVat: 115,
  vatTotal: 15,
}

describe('ZATCA Phase 1 QR payload', () => {
  it('encodes tags 1-5 in tag-length-value order', () => {
    const bytes = buildZatcaTlv(fields)
    // tag 1, length, then the UTF-8 seller name (Arabic letters are 2 bytes each)
    expect(bytes[0]).toBe(1)
    expect(bytes[1]).toBe(new TextEncoder().encode(fields.sellerName).length)
    const decoded = decodeZatcaPayload(zatcaQrPayload(fields))
    expect(decoded.map((field) => field.tag)).toEqual([1, 2, 3, 4, 5])
  })

  it('round-trips every field', () => {
    const decoded = decodeZatcaPayload(zatcaQrPayload(fields))
    const byTag = new Map(decoded.map((field) => [field.tag, field.value]))
    expect(byTag.get(1)).toBe(fields.sellerName)
    expect(byTag.get(2)).toBe(fields.vatNumber)
    expect(byTag.get(3)).toBe(fields.timestamp)
    expect(byTag.get(4)).toBe('115.00')
    expect(byTag.get(5)).toBe('15.00')
  })

  it('keeps the payload under the 500 character limit for a long Arabic seller name', () => {
    const payload = zatcaQrPayload({
      ...fields,
      sellerName: 'مؤسسة عبد الرحمن بن محمد العتيبي للتجارة والمقاولات العامة',
    })
    expect(payload.length).toBeLessThan(500)
  })

  it('rejects an empty field instead of emitting a broken QR code', () => {
    expect(() => buildZatcaTlv({ ...fields, vatNumber: '' })).toThrow()
  })
})
