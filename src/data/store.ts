import { ApiError, apiFetch } from '../lib/api'
import type { AppMode } from '../lib/api'
import { emptyCompany } from '../lib/types'
import type { CatalogItem, Client, Company, Doc, DocKind } from '../lib/types'
import { isoWithOffset, uid } from '../lib/format'
import { DEMO_SCHEMA, DEMO_SEED_KEY, demoClients, demoCompany, demoDocs, demoItems } from './demo-seed'

export type StoreMode = 'local' | 'cloud'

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

/** Bumped whenever the stored demo shape changes, so stale data is replaced. */
const SCHEMA_KEY = 'fatoora.schema'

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

/**
 * Stale stored data is the one thing that can break a render: a row saved by
 * an older build can be missing a field a page now reads. Anything that is not
 * a list of objects with an id is dropped instead of trusted.
 */
function readList<T extends { id: string }>(key: string): T[] {
  const rows = readLocal<unknown>(key, [])
  if (!Array.isArray(rows)) return []
  return rows.filter(
    (row): row is T =>
      Boolean(row) && typeof row === 'object' && typeof (row as { id?: unknown }).id === 'string',
  )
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

/** Demo mode: everything stays in this browser, no account, no network. */
export const localStore: Store = {
  mode: 'local',
  async getCompany() {
    return { ...emptyCompany, ...readLocal<Partial<Company>>(KEYS.company, {}) }
  },
  async saveCompany(company) {
    writeLocal(KEYS.company, company)
  },
  async listClients() {
    return readList<Client>(KEYS.clients).sort((a, b) => a.name.localeCompare(b.name, 'ar'))
  },
  async saveClient(client) {
    const clients = readList<Client>(KEYS.clients)
    const index = clients.findIndex((row) => row.id === client.id)
    if (index >= 0) clients[index] = client
    else clients.push(client)
    writeLocal(KEYS.clients, clients)
  },
  async deleteClient(id) {
    writeLocal(
      KEYS.clients,
      readList<Client>(KEYS.clients).filter((row) => row.id !== id),
    )
  },
  async listItems() {
    return readList<CatalogItem>(KEYS.items)
  },
  async saveItem(item) {
    const items = readList<CatalogItem>(KEYS.items)
    const index = items.findIndex((row) => row.id === item.id)
    if (index >= 0) items[index] = item
    else items.push(item)
    writeLocal(KEYS.items, items)
  },
  async deleteItem(id) {
    writeLocal(
      KEYS.items,
      readList<CatalogItem>(KEYS.items).filter((row) => row.id !== id),
    )
  },
  async listDocs() {
    return readList<Doc>(KEYS.docs).sort((a, b) => b.issueDate.localeCompare(a.issueDate))
  },
  async getDoc(id) {
    return readList<Doc>(KEYS.docs).find((row) => row.id === id) ?? null
  },
  async saveDoc(doc) {
    const docs = readList<Doc>(KEYS.docs)
    const index = docs.findIndex((row) => row.id === doc.id)
    if (index >= 0) docs[index] = doc
    else docs.push(doc)
    writeLocal(KEYS.docs, docs)
  },
  async deleteDoc(id) {
    writeLocal(
      KEYS.docs,
      readList<Doc>(KEYS.docs).filter((row) => row.id !== id),
    )
  },
  async nextNumber(kind) {
    return buildNumber(kind, readList<Doc>(KEYS.docs), await localStore.getCompany())
  },
  async signOut() {
    /* nothing to sign out of in demo mode */
  },
}

/** Cloud mode: the Pages Functions API over D1, with a session cookie. */
export const apiStore: Store = {
  mode: 'cloud',
  async getCompany() {
    const data = await apiFetch<{ company: Partial<Company> }>('/company')
    return { ...emptyCompany, ...data.company }
  },
  async saveCompany(company) {
    await apiFetch('/company', { method: 'PUT', body: JSON.stringify({ company }) })
  },
  async listClients() {
    const data = await apiFetch<{ clients: Client[] }>('/clients')
    return data.clients
  },
  async saveClient(client) {
    await apiFetch('/clients', { method: 'POST', body: JSON.stringify({ client }) })
  },
  async deleteClient(id) {
    await apiFetch(`/clients/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
  async listItems() {
    const data = await apiFetch<{ items: CatalogItem[] }>('/items')
    return data.items
  },
  async saveItem(item) {
    await apiFetch('/items', { method: 'POST', body: JSON.stringify({ item }) })
  },
  async deleteItem(id) {
    await apiFetch(`/items/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
  async listDocs() {
    const data = await apiFetch<{ documents: Doc[] }>('/documents')
    return data.documents
  },
  async getDoc(id) {
    try {
      const data = await apiFetch<{ document: Doc }>(`/documents/${encodeURIComponent(id)}`)
      return data.document
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  },
  async saveDoc(doc) {
    await apiFetch('/documents', { method: 'POST', body: JSON.stringify({ document: doc }) })
  },
  async deleteDoc(id) {
    await apiFetch(`/documents/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
  async nextNumber(kind) {
    const data = await apiFetch<{ number: string }>(`/number?kind=${kind}`)
    return data.number
  },
  async signOut() {
    await apiFetch('/auth/logout', { method: 'POST' })
  },
}

/** Fills demo mode with a working set of clients, items, quotes and invoices. */
export function seedDemoData(force = false): void {
  const upToDate =
    localStorage.getItem(DEMO_SEED_KEY) === '1' && localStorage.getItem(SCHEMA_KEY) === DEMO_SCHEMA
  if (!force && upToDate) return
  writeLocal(KEYS.company, demoCompany)
  writeLocal(KEYS.clients, demoClients)
  writeLocal(KEYS.items, demoItems)
  writeLocal(KEYS.docs, demoDocs)
  localStorage.setItem(DEMO_SEED_KEY, '1')
  localStorage.setItem(SCHEMA_KEY, DEMO_SCHEMA)
}

export function resetDemoData(): void {
  seedDemoData(true)
}

let active: Store = localStore

export function setStoreMode(mode: AppMode): void {
  active = mode === 'cloud' ? apiStore : localStore
  if (mode === 'demo') seedDemoData()
}

/**
 * Pages call one stable `store`, and the active implementation is chosen at
 * startup by `setStoreMode`. Demo mode therefore keeps working with no
 * configuration, and no page needs to know which backend it is talking to.
 */
export const store: Store = {
  get mode() {
    return active.mode
  },
  getCompany: () => active.getCompany(),
  saveCompany: (company) => active.saveCompany(company),
  listClients: () => active.listClients(),
  saveClient: (client) => active.saveClient(client),
  deleteClient: (id) => active.deleteClient(id),
  listItems: () => active.listItems(),
  saveItem: (item) => active.saveItem(item),
  deleteItem: (id) => active.deleteItem(id),
  listDocs: () => active.listDocs(),
  getDoc: (id) => active.getDoc(id),
  saveDoc: (doc) => active.saveDoc(doc),
  deleteDoc: (id) => active.deleteDoc(id),
  nextNumber: (kind) => active.nextNumber(kind),
  signOut: () => active.signOut(),
}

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

