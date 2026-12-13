import type { Doc } from './types'
import { formatOffset, splitIssuedAt } from './format'

/**
 * The issue timestamp a document carries into its ZATCA QR code.
 *
 * Documents created by this app always store a real `issuedAt` (local wall
 * clock plus the seller's UTC offset) at the moment they are created, so a
 * reprint produces byte-identical QR codes.
 *
 * Documents without a stored timestamp are older data. For those we fall back
 * to midnight on the issue date at that date's local offset. The result depends
 * only on the document, not on the current clock, so it is stable too; it is
 * still a fallback, not a real issue time.
 */
export function docIssuedAt(doc: Pick<Doc, 'issueDate' | 'issuedAt'>): string {
  const stored = (doc.issuedAt ?? '').trim()
  if (splitIssuedAt(stored)) return stored
  const noon = new Date(`${doc.issueDate}T12:00:00`)
  const offset = Number.isNaN(noon.getTime()) ? 0 : -noon.getTimezoneOffset()
  return `${doc.issueDate}T00:00:00${formatOffset(offset)}`
}

/** HH:MM shown in the editor's issue-time field. */
export function docIssuedTime(doc: Pick<Doc, 'issueDate' | 'issuedAt'>): string {
  return splitIssuedAt(docIssuedAt(doc))?.time ?? '00:00'
}
