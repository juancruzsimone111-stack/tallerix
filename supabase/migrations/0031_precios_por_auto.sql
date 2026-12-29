-- Precios por auto: cada taller fija precio por marca, modelo, versión y años, o marca que no atiende ese auto.
-- La regla más específica gana: versión > modelo > marca; un rango de años suma especificidad.
create extension if not exists unaccent with schema extensions;

create or replace function privado.norm(t text) returns text language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(lower(extensions.unaccent(btrim(coalesce(t, '')))), '\s+', ' ', 'g'), '')
$$;

create table if not exists public.workshop_service_prices (
  id uuid primary key default gen_random_uuid(),
  workshop_service_id uuid not null references public.workshop_services(id) on delete cascade,
  brand text not null,
  model text,
  version text,
  year_from int,
  year_to int,
  price numeric(12,2),
  not_served boolean not null default false,
  created_at timestamptz not null default now(),
  constraint precio_o_no_atiende check (not_served or (price is not null and price > 0 and price <= 500000)),
  constraint anios_validos check (year_from is null or year_to is null or year_from <= year_to)
);
create index if not exists wsp_ws on public.workshop_service_prices(workshop_service_id);
alter table public.workshop_service_prices enable row level security;

-- Precio para un auto en varios servicios a la vez. atiende=false → el taller no atiende ese auto.
create or replace function public.precios_auto(p_ws uuid[], p_vehicle uuid)
returns table (workshop_service_id uuid, price numeric, atiende boolean, regla text)
language sql stable security definer set search_path = '' as $$
  with v as (select privado.norm(brand) b, privado.norm(model) m, privado.norm(version) ve, year y from public.vehicles where id = p_vehicle)
  select ws.id,
         case when r.id is null then ws.price when r.not_served then null else r.price end,
         coalesce(not r.not_served, true),
         case when r.id is null then 'general'
              else concat_ws(' ', r.brand, r.model, r.version, case when r.year_from is not null or r.year_to is not null then concat(coalesce(r.year_from::text, '…'), '–', coalesce(r.year_to::text, '…')) end) end
  from public.workshop_services ws
  left join lateral (
    select p.* from public.workshop_service_prices p, v
    where p.workshop_service_id = ws.id
      and privado.norm(p.brand) = v.b
      and (p.model is null or privado.norm(p.model) = v.m)
      and (p.version is null or privado.norm(p.version) = v.ve)
      and (p.year_from is null or v.y >= p.year_from)
      and (p.year_to is null or v.y <= p.year_to)
    order by (p.model is not null)::int * 4 + (p.version is not null)::int * 2 + (p.year_from is not null or p.year_to is not null)::int desc, p.created_at desc
    limit 1
  ) r on true
  where ws.id = any(p_ws)
$$;

create or replace function privado.precio_cita(p_ws uuid, p_vehicle uuid) returns numeric language plpgsql stable security definer set search_path = '' as $$
declare v record;
begin
  select * into v from public.precios_auto(array[p_ws], p_vehicle);
  if not found or not v.atiende then raise exception 'no_atiende_vehiculo' using errcode = 'P0001'; end if;
  return v.price;
end $$;
