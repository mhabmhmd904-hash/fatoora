const CURRENCY_SYMBOLS: Record<string, string> = {
  SAR: 'ر.س',
  AED: 'د.إ',
  EGP: 'ج.م',
  KWD: 'د.ك',
  QAR: 'ر.ق',
  OMR: 'ر.ع',
  BHD: 'د.ب',
  JOD: 'د.أ',
  USD: '$',
  EUR: '€',
  GBP: '£',
}

export const CURRENCIES = Object.keys(CURRENCY_SYMBOLS)

export function currencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] ?? currency
}

export function num(amount: number, digits = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(safe)
}

export function money(amount: number, currency = 'SAR'): string {
  return `${num(amount)} ${currencySymbol(currency)}`
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** yyyy-mm-dd -> dd/mm/yyyy */
export function formatDate(iso: string): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  if (!y || !m || !d) return iso
  return `${d}/${m}/${y}`
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/* ---------------------------------------------------------------------------
 * Issue timestamps
 *
 * A ZATCA QR code carries the invoice issue date and time, so it has to be a
 * real moment and it has to stay identical every time the invoice is printed
 * or re-generated. We therefore store the exact ISO 8601 string (with the
 * seller's local offset) on the document instead of rebuilding it from the
 * clock, and we never pass it through `Date` on the way out: parsing would
 * convert it to the browser's zone and change the bytes in the QR code.
 * ------------------------------------------------------------------------- */

const pad = (value: number, size = 2) => String(value).padStart(size, '0')

/** Minutes east of UTC as ±HH:MM, e.g. 180 -> "+03:00". */
export function formatOffset(offsetMinutes: number): string {
  const safe = Number.isFinite(offsetMinutes) ? Math.trunc(offsetMinutes) : 0
  const sign = safe < 0 ? '-' : '+'
  const abs = Math.abs(safe)
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

/** Local wall-clock ISO 8601 with an explicit offset, e.g. 2026-12-13T09:15:00+02:00. */
export function isoWithOffset(date: Date, offsetMinutes = -date.getTimezoneOffset()): string {
  const shifted = new Date(date.getTime() + offsetMinutes * 60_000)
  const stamp =
    `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}` +
    `T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`
  return `${stamp}${formatOffset(offsetMinutes)}`
}

const ISO_PARTS = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})$/

export interface IssuedAtParts {
  date: string
  time: string
  seconds: string
  offset: string
}

/** Split an offset ISO 8601 string without letting the browser reinterpret it. */
export function splitIssuedAt(iso: string): IssuedAtParts | null {
  const match = ISO_PARTS.exec((iso ?? '').trim())
  if (!match) return null
  const [, date, hours, minutes, seconds, offset] = match
  return { date, time: `${hours}:${minutes}`, seconds: seconds ?? '00', offset }
}

function baseParts(iso: string): IssuedAtParts {
  return splitIssuedAt(iso) ?? splitIssuedAt(isoWithOffset(new Date()))!
}

/** Keep the recorded time and offset, move the document to another issue date. */
export function withIssueDate(iso: string, date: string): string {
  if (!date) return iso
  const parts = baseParts(iso)
  return `${date}T${parts.time}:${parts.seconds}${parts.offset}`
}

/** Keep the recorded date and offset, change the issue time (HH:MM). */
export function withIssueTime(iso: string, time: string): string {
  const parts = baseParts(iso)
  const match = /^(\d{2}):(\d{2})$/.exec((time ?? '').trim())
  if (!match) return iso
  return `${parts.date}T${match[1]}:${match[2]}:${parts.seconds}${parts.offset}`
}
