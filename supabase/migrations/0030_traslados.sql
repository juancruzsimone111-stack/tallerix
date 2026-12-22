-- 22-dic-2026: módulo de trasladistas (ida al taller y regreso). Aplicada en Supabase.
create table if not exists public.vehicle_transfers (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  leg text not null default 'ida' check (leg in ('ida','vuelta')),
  mode text not null check (mode in ('conductor','externo','taller')),
  driver_name text, driver_phone text, driver_email text,
  pickup_address text, pickup_lat double precision, pickup_lng double precision, pickup_at timestamptz, dropoff_address text,
  token text unique,
  status text not null default 'programado' check (status in ('programado','en_camino','recogido','entregado','cancelado')),
  fee numeric(12,2) not null default 0, notes text, odometer_pickup integer, fuel_pickup text,
  photos_pickup text[] not null default '{}', photos_delivery text[] not null default '{}',
  created_by uuid references public.profiles(id), created_at timestamptz not null default now(),
  started_at timestamptz, picked_up_at timestamptz, delivered_at timestamptz,
  unique (booking_id, leg)
);
create index if not exists vehicle_transfers_status_idx on public.vehicle_transfers(status);
alter table public.vehicle_transfers enable row level security;
