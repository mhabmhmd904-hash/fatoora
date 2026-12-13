export type DocKind = 'quote' | 'invoice'
export type DocStatus = 'draft' | 'sent' | 'paid' | 'void'

export interface Company {
  name: string
  nameEn: string
  vatNumber: string
  crNumber: string
  address: string
  phone: string
  email: string
  currency: string
  defaultVatRate: number
  invoicePrefix: string
  quotePrefix: string
  bankDetails: string
  footerNote: string
}

export interface Client {
  id: string
  name: string
  vatNumber: string
  email: string
  phone: string
  address: string
  createdAt: string
}

export interface CatalogItem {
  id: string
  name: string
  unit: string
  unitPrice: number
  vatRate: number
}

export interface Line {
  id: string
  description: string
  unit: string
  quantity: number
  unitPrice: number
  vatRate: number
}

export interface Totals {
  subtotal: number
  discount: number
  taxable: number
  vat: number
  total: number
}

export interface Doc {
  id: string
  kind: DocKind
  number: string
  clientId: string
  clientName: string
  clientVatNumber: string
  clientAddress: string
  issueDate: string
  /** Exact issue moment, ISO 8601 with the seller's UTC offset, e.g. 2026-12-10T09:15:42+02:00.
   *  Stored so the ZATCA QR code stays byte-identical across reprints. */
  issuedAt: string
  secondDate: string
  status: DocStatus
  lines: Line[]
  discountAmount: number
  notes: string
  currency: string
  convertedToId: string
  createdAt: string
  updatedAt: string
}

export const emptyCompany: Company = {
  name: '',
  nameEn: '',
  vatNumber: '',
  crNumber: '',
  address: '',
  phone: '',
  email: '',
  currency: 'SAR',
  defaultVatRate: 15,
  invoicePrefix: 'INV',
  quotePrefix: 'QT',
  bankDetails: '',
  footerNote: '',
}

export const statusLabels: Record<DocStatus, string> = {
  draft: 'مسودة',
  sent: 'مُرسلة',
  paid: 'مدفوعة',
  void: 'ملغاة',
}

export const kindLabels: Record<DocKind, string> = {
  quote: 'عرض سعر',
  invoice: 'فاتورة',
}
