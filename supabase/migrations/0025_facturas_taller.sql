-- Facturas de Tallerix a talleres (comisiones y penalizaciones) vía Facturapi; datos fiscales del taller
alter table public.workshops add column if not exists tax_regime text, add column if not exists tax_zip text, add column if not exists specialties text[];
create table if not exists public.workshop_invoices (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  period text not null,
  kind text not null default 'comision' check (kind in ('comision','penalizacion')),
  total numeric not null default 0,
  facturapi_id text, pdf_url text, xml_url text,
  status text not null default 'borrador' check (status in ('borrador','emitida','cancelada','error')),
  error text,
  created_at timestamptz not null default now(),
  unique (workshop_id, period, kind)
);
alter table public.workshop_invoices enable row level security;
