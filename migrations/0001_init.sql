-- Fatoora / فاتورة — D1 schema (SQLite dialect)
--
-- Apply locally:  npx wrangler d1 migrations apply fatoora --local
-- Apply remotely: npx wrangler d1 migrations apply fatoora --remote
--
-- Every table is scoped by user_id. The API always filters on the session's
-- user id, so a signed-in user can only read and write their own rows.
-- No secret lives in the database or in this file.

create table if not exists users (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  created_at text not null default (datetime('now'))
);

create table if not exists company_profile (
  user_id text primary key references users (id) on delete cascade,
  data text not null default '{}',
  updated_at text not null default (datetime('now'))
);

create table if not exists clients (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  name text not null,
  vat_number text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  created_at text not null default (datetime('now'))
);

create index if not exists clients_by_user on clients (user_id, name);

create table if not exists items (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  name text not null,
  unit text not null default '',
  unit_price real not null default 0,
  vat_rate real not null default 15,
  created_at text not null default (datetime('now'))
);

create index if not exists items_by_user on items (user_id, name);

create table if not exists documents (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  kind text not null check (kind in ('quote', 'invoice')),
  number text not null,
  client_id text,
  client_name text not null default '',
  client_vat_number text not null default '',
  client_address text not null default '',
  issue_date text not null,
  -- exact issue moment, ISO 8601 with the seller's UTC offset (feeds the ZATCA QR code)
  issued_at text not null default '',
  second_date text,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'void')),
  lines text not null default '[]',
  discount_amount real not null default 0,
  notes text not null default '',
  currency text not null default 'SAR',
  converted_to_id text,
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create index if not exists documents_by_user on documents (user_id, issue_date desc);
create unique index if not exists documents_number_per_user on documents (user_id, kind, number);
