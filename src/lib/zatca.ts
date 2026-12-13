import QRCode from 'qrcode'

/**
 * ZATCA (Saudi Zakat, Tax and Customs Authority) Phase 1 e-invoicing QR payload.
 *
 * The QR code holds a Base64 string. Decoded, it is a tag-length-value (TLV)
 * sequence: one tag byte, one length byte, then the UTF-8 value.
 *   Tag 1: seller name
 *   Tag 2: seller VAT registration number
 *   Tag 3: invoice timestamp (ISO 8601)
 *   Tag 4: invoice total including VAT
 *   Tag 5: VAT total
 *
 * Phase 2 adds tags 6-9 (invoice hash, ECDSA signature, public key, certificate
 * signature) which require a ZATCA-issued CSID. This module implements Phase 1
 * only, which is what a business issuing simplified tax invoices needs before
 * it onboards with ZATCA's Fatoora portal.
 *
 * Field rules: at most 255 bytes per field, UTF-8 (Arabic takes 2 bytes per
 * letter), and the whole Base64 string stays under 500 characters.
 */
export interface ZatcaQrFields {
  sellerName: string
  vatNumber: string
  /** ISO 8601 timestamp, e.g. 2026-12-13T09:30:00Z */
  timestamp: string
  totalWithVat: number
  vatTotal: number
}

export const ZATCA_TAGS = {
  sellerName: 1,
  vatNumber: 2,
  timestamp: 3,
  totalWithVat: 4,
  vatTotal: 5,
} as const

const encoder = new TextEncoder()

function field(tag: number, value: string): number[] {
  const bytes = encoder.encode(value)
  if (bytes.length === 0) throw new Error(`ZATCA field ${tag} is empty`)
  if (bytes.length > 255) throw new Error(`ZATCA field ${tag} exceeds 255 bytes`)
  return [tag, bytes.length, ...Array.from(bytes)]
}

function amount(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  return safe.toFixed(2)
}

export function buildZatcaTlv(fields: ZatcaQrFields): Uint8Array {
  return new Uint8Array([
    ...field(ZATCA_TAGS.sellerName, fields.sellerName.trim()),
    ...field(ZATCA_TAGS.vatNumber, fields.vatNumber.trim()),
    ...field(ZATCA_TAGS.timestamp, fields.timestamp),
    ...field(ZATCA_TAGS.totalWithVat, amount(fields.totalWithVat)),
    ...field(ZATCA_TAGS.vatTotal, amount(fields.vatTotal)),
  ])
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** The exact text that belongs inside the QR image. */
export function zatcaQrPayload(fields: ZatcaQrFields): string {
  return bytesToBase64(buildZatcaTlv(fields))
}

export interface DecodedField {
  tag: number
  value: string
}

export function decodeZatcaPayload(payload: string): DecodedField[] {
  const bytes = base64ToBytes(payload)
  const decoder = new TextDecoder()
  const out: DecodedField[] = []
  let i = 0
  while (i < bytes.length) {
    const tag = bytes[i]
    const length = bytes[i + 1]
    if (tag === undefined || length === undefined) break
    out.push({ tag, value: decoder.decode(bytes.slice(i + 2, i + 2 + length)) })
    i += 2 + length
  }
  return out
}

/** True when the company profile has what a compliant QR code needs. */
export function canRenderZatcaQr(sellerName: string, vatNumber: string): boolean {
  return sellerName.trim().length > 0 && vatNumber.trim().length > 0
}

export async function zatcaQrDataUrl(fields: ZatcaQrFields, width = 240): Promise<string> {
  return QRCode.toDataURL(zatcaQrPayload(fields), {
    errorCorrectionLevel: 'M',
    margin: 1,
    width,
  })
}
