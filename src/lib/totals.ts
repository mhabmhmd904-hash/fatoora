import type { Doc, DocStatus, Line, Totals } from '../lib/types'
import { round2 } from '../lib/format'

/** Line amount before VAT, after the line's own share of the invoice discount. */
export function computeTotals(doc: Pick<Doc, 'lines' | 'discountAmount'>): Totals {
  const subtotal = round2(
    doc.lines.reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0),
  )
  const discount = Math.min(round2(Number(doc.discountAmount) || 0), subtotal)
  const factor = subtotal > 0 ? (subtotal - discount) / subtotal : 0
  const vat = round2(
    doc.lines.reduce((sum, line) => {
      const net = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0) * factor
      return sum + net * ((Number(line.vatRate) || 0) / 100)
    }, 0),
  )
  const taxable = round2(subtotal - discount)
  return { subtotal, discount, taxable, vat, total: round2(taxable + vat) }
}

export function lineNet(line: Line, factor: number): number {
  return round2((Number(line.quantity) || 0) * (Number(line.unitPrice) || 0) * factor)
}

export const statusOrder: DocStatus[] = ['draft', 'sent', 'paid', 'void']

export function isOverdue(doc: Doc): boolean {
  if (doc.kind !== 'invoice') return false
  if (doc.status === 'paid' || doc.status === 'void') return false
  if (!doc.secondDate) return false
  return doc.secondDate < new Date().toISOString().slice(0, 10)
}
