/** D1 queries for the Pages Functions API. Every query is scoped by user_id. */

export interface ApiUser {
  id: string
  email: string
  passwordHash: string
}

export interface ApiClient {
  id: string
  name: string
  vatNumber: string
  email: string
  phone: string
  address: string
  createdAt: string
}

export interface ApiItem {
  id: string
  name: string
  unit: string
  unitPrice: number
  vatRate: number
}

export interface ApiDoc {
  id: string
  kind: 'quote' | 'invoice'
  number: string
  clientId: string
  clientName: string
  clientVatNumber: string
  clientAddress: string
  issueDate: string
  issuedAt: string
  secondDate: string
  status: 'draft' | 'sent' | 'paid' | 'void'
  lines: unknown[]
  discountAmount: number
  notes: string
  currency: string
  convertedToId: string
  createdAt: string
  updatedAt: string
}

/* ------------------------------------------------------------------ users */

export async function findUserByEmail(db: D1Database, email: string): Promise<ApiUser | null> {
  const row = await db
    .prepare('select id, email, password_hash as passwordHash from users where email = ?1')
    .bind(email.trim().toLowerCase())
    .first<ApiUser>()
  return row ?? null
}

export async function findUserById(db: D1Database, id: string): Promise<{ id: string; email: string } | null> {
  const row = await db.prepare('select id, email from users where id = ?1').bind(id).first<{ id: string; email: string }>()
  return row ?? null
}

export async function createUser(
  db: D1Database,
  id: string,
  email: string,
  passwordHash: string,
): Promise<void> {
  await db
    .prepare('insert into users (id, email, password_hash) values (?1, ?2, ?3)')
    .bind(id, email.trim().toLowerCase(), passwordHash)
    .run()
}

/* --------------------------------------------------------------- company */

export async function getCompany(db: D1Database, userId: string): Promise<Record<string, unknown>> {
  const row = await db.prepare('select data from company_profile where user_id = ?1').bind(userId).first<{ data: string }>()
  if (!row?.data) return {}
  try {
    return JSON.parse(row.data) as Record<string, unknown>
  } catch {
    return {}
  }
}

export async function saveCompany(db: D1Database, userId: string, data: unknown): Promise<void> {
  await db
    .prepare(
      `insert into company_profile (user_id, data, updated_at) values (?1, ?2, datetime('now'))
       on conflict(user_id) do update set data = excluded.data, updated_at = excluded.updated_at`,
    )
    .bind(userId, JSON.stringify(data ?? {}))
    .run()
}

/* --------------------------------------------------------------- clients */

const CLIENT_COLUMNS = `id, name, vat_number as vatNumber, email, phone, address, created_at as createdAt`

export async function listClients(db: D1Database, userId: string): Promise<ApiClient[]> {
  const { results } = await db
    .prepare(`select ${CLIENT_COLUMNS} from clients where user_id = ?1 order by name`)
    .bind(userId)
    .all<ApiClient>()
  return results ?? []
}

export async function upsertClient(db: D1Database, userId: string, client: ApiClient): Promise<void> {
  await db
    .prepare(
      `insert into clients (id, user_id, name, vat_number, email, phone, address, created_at)
       values (?1, ?2, ?3, ?4, ?5, ?6, ?7, coalesce(?8, datetime('now')))
       on conflict(id) do update set
         name = excluded.name, vat_number = excluded.vat_number, email = excluded.email,
         phone = excluded.phone, address = excluded.address
       where clients.user_id = excluded.user_id`,
    )
    .bind(
      client.id,
      userId,
      client.name,
      client.vatNumber ?? '',
      client.email ?? '',
      client.phone ?? '',
      client.address ?? '',
      client.createdAt || null,
    )
    .run()
}

export async function deleteClient(db: D1Database, userId: string, id: string): Promise<void> {
  await db.prepare('delete from clients where user_id = ?1 and id = ?2').bind(userId, id).run()
}

/* ----------------------------------------------------------------- items */

export async function listItems(db: D1Database, userId: string): Promise<ApiItem[]> {
  const { results } = await db
    .prepare(
      'select id, name, unit, unit_price as unitPrice, vat_rate as vatRate from items where user_id = ?1 order by name',
    )
    .bind(userId)
    .all<ApiItem>()
  return results ?? []
}

export async function upsertItem(db: D1Database, userId: string, item: ApiItem): Promise<void> {
  await db
    .prepare(
      `insert into items (id, user_id, name, unit, unit_price, vat_rate)
       values (?1, ?2, ?3, ?4, ?5, ?6)
       on conflict(id) do update set
         name = excluded.name, unit = excluded.unit,
         unit_price = excluded.unit_price, vat_rate = excluded.vat_rate
       where items.user_id = excluded.user_id`,
    )
    .bind(item.id, userId, item.name, item.unit ?? '', item.unitPrice ?? 0, item.vatRate ?? 0)
    .run()
}

export async function deleteItem(db: D1Database, userId: string, id: string): Promise<void> {
  await db.prepare('delete from items where user_id = ?1 and id = ?2').bind(userId, id).run()
}

/* ------------------------------------------------------------- documents */

interface DocRow extends Omit<ApiDoc, 'lines'> {
  lines: string
}

const DOC_COLUMNS = `id, kind, number, client_id as clientId, client_name as clientName,
  client_vat_number as clientVatNumber, client_address as clientAddress, issue_date as issueDate,
  issued_at as issuedAt, second_date as secondDate, status, lines,
  discount_amount as discountAmount, notes, currency, converted_to_id as convertedToId,
  created_at as createdAt, updated_at as updatedAt`

function mapDoc(row: DocRow): ApiDoc {
  let lines: unknown[] = []
  try {
    const parsed = JSON.parse(row.lines || '[]')
    if (Array.isArray(parsed)) lines = parsed
  } catch {
    lines = []
  }
  return {
    ...row,
    lines,
    clientId: row.clientId ?? '',
    clientVatNumber: row.clientVatNumber ?? '',
    clientAddress: row.clientAddress ?? '',
    issuedAt: row.issuedAt ?? '',
    secondDate: row.secondDate ?? '',
    notes: row.notes ?? '',
    convertedToId: row.convertedToId ?? '',
    discountAmount: Number(row.discountAmount ?? 0),
  }
}

export async function listDocs(db: D1Database, userId: string): Promise<ApiDoc[]> {
  const { results } = await db
    .prepare(
      `select ${DOC_COLUMNS} from documents where user_id = ?1 order by issue_date desc, created_at desc`,
    )
    .bind(userId)
    .all<DocRow>()
  return (results ?? []).map(mapDoc)
}

export async function getDoc(db: D1Database, userId: string, id: string): Promise<ApiDoc | null> {
  const row = await db
    .prepare(`select ${DOC_COLUMNS} from documents where user_id = ?1 and id = ?2`)
    .bind(userId, id)
    .first<DocRow>()
  return row ? mapDoc(row) : null
}

export async function upsertDoc(db: D1Database, userId: string, doc: ApiDoc): Promise<void> {
  await db
    .prepare(
      `insert into documents (id, user_id, kind, number, client_id, client_name, client_vat_number,
         client_address, issue_date, issued_at, second_date, status, lines, discount_amount, notes,
         currency, converted_to_id, created_at, updated_at)
       values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17,
         coalesce(?18, datetime('now')), datetime('now'))
       on conflict(id) do update set
         kind = excluded.kind, number = excluded.number, client_id = excluded.client_id,
         client_name = excluded.client_name, client_vat_number = excluded.client_vat_number,
         client_address = excluded.client_address, issue_date = excluded.issue_date,
         issued_at = excluded.issued_at, second_date = excluded.second_date, status = excluded.status,
         lines = excluded.lines, discount_amount = excluded.discount_amount, notes = excluded.notes,
         currency = excluded.currency, converted_to_id = excluded.converted_to_id,
         updated_at = excluded.updated_at
       where documents.user_id = excluded.user_id`,
    )
    .bind(
      doc.id,
      userId,
      doc.kind,
      doc.number,
      doc.clientId || null,
      doc.clientName ?? '',
      doc.clientVatNumber ?? '',
      doc.clientAddress ?? '',
      doc.issueDate,
      doc.issuedAt ?? '',
      doc.secondDate || null,
      doc.status,
      JSON.stringify(doc.lines ?? []),
      doc.discountAmount ?? 0,
      doc.notes ?? '',
      doc.currency ?? 'SAR',
      doc.convertedToId || null,
      doc.createdAt || null,
    )
    .run()
}

export async function deleteDoc(db: D1Database, userId: string, id: string): Promise<void> {
  await db.prepare('delete from documents where user_id = ?1 and id = ?2').bind(userId, id).run()
}

/** Next document number, e.g. INV-2026-0007, computed from the user's own rows. */
export async function nextNumber(db: D1Database, userId: string, kind: 'quote' | 'invoice'): Promise<string> {
  const company = await getCompany(db, userId)
  const invoicePrefix = typeof company.invoicePrefix === 'string' ? company.invoicePrefix : 'INV'
  const quotePrefix = typeof company.quotePrefix === 'string' ? company.quotePrefix : 'QT'
  const prefix = kind === 'invoice' ? invoicePrefix || 'INV' : quotePrefix || 'QT'
  const year = new Date().getUTCFullYear()
  const stem = `${prefix}-${year}-`
  const { results } = await db
    .prepare('select number from documents where user_id = ?1 and kind = ?2 and number like ?3')
    .bind(userId, kind, `${stem}%`)
    .all<{ number: string }>()
  const highest = (results ?? []).reduce((max, row) => {
    const tail = Number.parseInt(row.number.slice(stem.length), 10)
    return Number.isFinite(tail) && tail > max ? tail : max
  }, 0)
  return `${stem}${String(highest + 1).padStart(4, '0')}`
}
