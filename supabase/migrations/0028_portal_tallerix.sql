-- Portal Tallerix: resolución de garantías, estado de contactos/reclamos y bitácora del equipo
alter table public.warranties add column if not exists resolution_note text;
alter table public.contact_leads add column if not exists status text not null default 'nuevo', add column if not exists category text;
alter table public.contact_leads add constraint contact_leads_status_check check (status in ('nuevo','en_proceso','atendido','descartado'));
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  actor uuid references public.profiles(id),
  action text not null,
  subject_type text, subject_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_log enable row level security;
