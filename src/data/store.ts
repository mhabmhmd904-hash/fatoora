import { supabase, supabaseConfigured } from '../lib/supabase'
import { emptyCompany } from '../lib/types'
import type { CatalogItem, Client, Company, Doc, DocKind } from '../lib/types'
import { isoWithOffset, round2, uid } from '../lib/format'

export type StoreMode = 'local' | 'supabase'

export interface Store {
  mode: StoreMode
  getCompany(): Promise<Company>
  saveCompany(company: Company): Promise<void>
  listClients(): Promise<Client[]>
  saveClient(client: Client): Promise<void>
  deleteClient(id: string): Promise<void>
  listItems(): Promise<CatalogItem[]>
  saveItem(item: CatalogItem): Promise<void>
  deleteItem(id: string): Promise<void>
  listDocs(): Promise<Doc[]>
  getDoc(id: string): Promise<Doc | null>
  saveDoc(doc: Doc): Promise<void>
  deleteDoc(id: string): Promise<void>
  nextNumber(kind: DocKind): Promise<string>
  signOut(): Promise<void>
}

const KEYS = {
  company: 'fatoora.company',
  clients: 'fatoora.clients',
  items: 'fatoora.items',
  docs: 'fatoora.docs',
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeLocal(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value))
}

function buildNumber(kind: DocKind, docs: Doc[], company: Company): string {
  const prefix = kind === 'invoice' ? company.invoicePrefix || 'INV' : company.quotePrefix || 'QT'
  const year = new Date().getFullYear()
  const stem = `${prefix}-${year}-`
  const highest = docs
    .filter((doc) => doc.kind === kind && doc.number.startsWith(stem))
    .reduce((max, doc) => {
      const tail = Number.parseInt(doc.number.slice(stem.length), 10)
      return Number.isFinite(tail) && tail > max ? tail : max
    }, 0)
  return `${stem}${String(highest + 1).padStart(4, '0')}`
}

export const localStore: Store = {
  mode: 'local',
  async getCompany() {
    return { ...emptyCompany, ...readLocal<Partial<Company>>(KEYS.company, {}) }
  },
  async saveCompany(company) {
    writeLocal(KEYS.company, company)
  },
  async listClients() {
    return readLocal<Client[]>(KEYS.clients, []).sort((a, b) => a.name.localeCompare(b.name, 'ar'))
  },
  async saveClient(client) {
    const clients = readLocal<Client[]>(KEYS.clients, [])
    const index = clients.findIndex((row) => row.id === client.id)
    if (index >= 0) clients[index] = client
    else clients.push(client)
    writeLocal(KEYS.clients, clients)
  },
  async deleteClient(id) {
    writeLocal(
      KEYS.clients,
      readLocal<Client[]>(KEYS.clients, []).filter((row) => row.id !== id),
    )
  },
  async listItems() {
    return readLocal<CatalogItem[]>(KEYS.items, [])
  },
  async saveItem(item) {
    const items = readLocal<CatalogItem[]>(KEYS.items, [])
    const index = items.findIndex((row) => row.id === item.id)
    if (index >= 0) items[index] = item
    else items.push(item)
    writeLocal(KEYS.items, items)
  },
  async deleteItem(id) {
    writeLocal(
      KEYS.items,
      readLocal<CatalogItem[]>(KEYS.items, []).filter((row) => row.id !== id),
    )
  },
  async listDocs() {
    return readLocal<Doc[]>(KEYS.docs, []).sort((a, b) => b.issueDate.localeCompare(a.issueDate))
  },
  async getDoc(id) {
    return readLocal<Doc[]>(KEYS.docs, []).find((row) => row.id === id) ?? null
  },
  async saveDoc(doc) {
    const docs = readLocal<Doc[]>(KEYS.docs, [])
    const index = docs.findIndex((row) => row.id === doc.id)
    if (index >= 0) docs[index] = doc
    else docs.push(doc)
    writeLocal(KEYS.docs, docs)
  },
  async deleteDoc(id) {
    writeLocal(
      KEYS.docs,
      readLocal<Doc[]>(KEYS.docs, []).filter((row) => row.id !== id),
    )
  },
  async nextNumber(kind) {
    const [docs, company] = [readLocal<Doc[]>(KEYS.docs, []), await localStore.getCompany()]
    return buildNumber(kind, docs, company)
  },
  async signOut() {
    /* nothing to sign out of in demo mode */
  },
}

interface ClientRow {
  id: string
  name: string
  vat_number: string | null
  email: string | null
  phone: string | null
  address: string | null
  created_at: string
}

interface ItemRow {
  id: string
  name: string
  unit: string | null
  unit_price: number | string
  vat_rate: number | string
}

interface DocRow {
  id: string
  kind: DocKind
  number: string
  client_id: string | null
  client_name: string
  client_vat_number: string | null
  client_address: string | null
  issue_date: string
  issued_at: string | null
  second_date: string | null
  status: Doc['status']
  lines: Doc['lines']
  discount_amount: number | string
  notes: string | null
  currency: string
  converted_to_id: string | null
  created_at: string
  updated_at: string
}

function clientFromRow(row: ClientRow): Client {
  return {
    id: row.id,
    name: row.name,
    vatNumber: row.vat_number ?? '',
    email: row.email ?? '',
    phone: row.phone ?? '',
    address: row.address ?? '',
    createdAt: row.created_at,
  }
}

function docFromRow(row: DocRow): Doc {
  return {
    id: row.id,
    kind: row.kind,
    number: row.number,
    clientId: row.client_id ?? '',
    clientName: row.client_name,
    clientVatNumber: row.client_vat_number ?? '',
    clientAddress: row.client_address ?? '',
    issueDate: row.issue_date,
    issuedAt: row.issued_at ?? '',
    secondDate: row.second_date ?? '',
    status: row.status,
    lines: Array.isArray(row.lines) ? row.lines : [],
    discountAmount: Number(row.discount_amount ?? 0),
    notes: row.notes ?? '',
    currency: row.currency,
    convertedToId: row.converted_to_id ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function db() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

export const supabaseStore: Store = {
  mode: 'supabase',
  async getCompany() {
    const { data, error } = await db().from('company_profile').select('data').maybeSingle()
    if (error) throw error
    const stored = (data?.data ?? {}) as Partial<Company>
    return { ...emptyCompany, ...stored }
  },
  async saveCompany(company) {
    const { error } = await db()
      .from('company_profile')
      .upsert({ data: company, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    if (error) throw error
  },
  async listClients() {
    const { data, error } = await db().from('clients').select('*').order('name')
    if (error) throw error
    return (data as ClientRow[]).map(clientFromRow)
  },
  async saveClient(client) {
    const { error } = await db().from('clients').upsert({
      id: client.id,
      name: client.name,
      vat_number: client.vatNumber,
      email: client.email,
      phone: client.phone,
      address: client.address,
    })
    if (error) throw error
  },
  async deleteClient(id) {
    const { error } = await db().from('clients').delete().eq('id', id)
    if (error) throw error
  },
  async listItems() {
    const { data, error } = await db().from('items').select('*').order('name')
    if (error) throw error
    return (data as ItemRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      unit: row.unit ?? '',
      unitPrice: Number(row.unit_price ?? 0),
      vatRate: Number(row.vat_rate ?? 15),
    }))
  },
  async saveItem(item) {
    const { error } = await db().from('items').upsert({
      id: item.id,
      name: item.name,
      unit: item.unit,
      unit_price: round2(item.unitPrice),
      vat_rate: item.vatRate,
    })
    if (error) throw error
  },
  async deleteItem(id) {
    const { error } = await db().from('items').delete().eq('id', id)
    if (error) throw error
  },
  async listDocs() {
    const { data, error } = await db().from('documents').select('*').order('issue_date', { ascending: false })
    if (error) throw error
    return (data as DocRow[]).map(docFromRow)
  },
  async getDoc(id) {
    const { data, error } = await db().from('documents').select('*').eq('id', id).maybeSingle()
    if (error) throw error
    return data ? docFromRow(data as DocRow) : null
  },
  async saveDoc(doc) {
    const { error } = await db().from('documents').upsert({
      id: doc.id,
      kind: doc.kind,
      number: doc.number,
      client_id: doc.clientId || null,
      client_name: doc.clientName,
      client_vat_number: doc.clientVatNumber,
      client_address: doc.clientAddress,
      issue_date: doc.issueDate,
      issued_at: doc.issuedAt,
      second_date: doc.secondDate || null,
      status: doc.status,
      lines: doc.lines,
      discount_amount: round2(doc.discountAmount),
      notes: doc.notes,
      currency: doc.currency,
      converted_to_id: doc.convertedToId || null,
      updated_at: new Date().toISOString(),
    })
    if (error) throw error
  },
  async deleteDoc(id) {
    const { error } = await db().from('documents').delete().eq('id', id)
    if (error) throw error
  },
  async nextNumber(kind) {
    const [docs, company] = [await supabaseStore.listDocs(), await supabaseStore.getCompany()]
    return buildNumber(kind, docs, company)
  },
  async signOut() {
    if (supabase) await supabase.auth.signOut()
  },
}

export const store: Store = supabaseConfigured ? supabaseStore : localStore

export function newClient(): Client {
  return {
    id: uid(),
    name: '',
    vatNumber: '',
    email: '',
    phone: '',
    address: '',
    createdAt: new Date().toISOString(),
  }
}

export function newItem(): CatalogItem {
  return { id: uid(), name: '', unit: 'حبة', unitPrice: 0, vatRate: 15 }
}

export function newDoc(kind: DocKind, number: string, company: Company): Doc {
  const today = new Date().toISOString().slice(0, 10)
  return {
    id: uid(),
    kind,
    number,
    clientId: '',
    clientName: '',
    clientVatNumber: '',
    clientAddress: '',
    issueDate: today,
    issuedAt: isoWithOffset(new Date()),
    secondDate: '',
    status: 'draft',
    lines: [
      { id: uid(), description: '', unit: 'حبة', quantity: 1, unitPrice: 0, vatRate: company.defaultVatRate },
    ],
    discountAmount: 0,
    notes: '',
    currency: company.currency,
    convertedToId: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}
