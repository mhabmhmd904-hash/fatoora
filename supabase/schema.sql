-- Fatoora / فاتورة — Supabase schema
--
-- Run this in the Supabase SQL editor (Dashboard -> SQL -> New query) on a fresh
-- project. It creates four tables, locks each row to its owner with RLS, and
-- keeps invoice/quote numbers unique per user.
--
-- Nothing here contains a secret. The only values the app needs at build time
-- are the project URL and the publishable (anon) key.

create extension if not exists "pgcrypto";

-- Company profile: one JSON row per user.
create table if not exists public.company_profile (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  vat_number text default '',
  email text default '',
  phone text default '',
  address text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  unit text default '',
  unit_price numeric(14, 2) not null default 0,
  vat_rate numeric(5, 2) not null default 15,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('quote', 'invoice')),
  number text not null,
  client_id uuid references public.clients (id) on delete set null,
  client_name text not null default '',
  client_vat_number text default '',
  client_address text default '',
  issue_date date not null default current_date,
  -- exact issue moment, ISO 8601 with the seller's UTC offset (feeds the ZATCA QR code)
  issued_at text default '',
  second_date date,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'void')),
  lines jsonb not null default '[]'::jsonb,
  discount_amount numeric(14, 2) not null default 0,
  notes text default '',
  currency text not null default 'SAR',
  converted_to_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- existing projects created before issued_at existed
alter table public.documents add column if not exists issued_at text default '';

create unique index if not exists documents_number_per_user
  on public.documents (user_id, kind, number);

create index if not exists documents_user_issue_date
  on public.documents (user_id, issue_date desc);

-- Row level security: a signed-in user only ever sees their own rows.
alter table public.company_profile enable row level security;
alter table public.clients enable row level security;
alter table public.items enable row level security;
alter table public.documents enable row level security;

drop policy if exists "own company profile" on public.company_profile;
create policy "own company profile" on public.company_profile
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own clients" on public.clients;
create policy "own clients" on public.clients
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own items" on public.items;
create policy "own items" on public.items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own documents" on public.documents;
create policy "own documents" on public.documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
