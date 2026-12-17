-- Web pública (formulario de contacto) y alta de nuevos talleres y empresas.

create table if not exists public.contact_leads (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null,
  phone       text,
  company     text,
  kind        text not null check (kind in ('flota','taller','conductor','prensa','otro')),
  fleet_size  text,
  message     text not null,
  status      text not null default 'nuevo' check (status in ('nuevo','contactado','cerrado')),
  source      text,
  created_at  timestamptz not null default now()
);
create index if not exists contact_leads_fecha on public.contact_leads (created_at desc);
alter table public.contact_leads enable row level security;

alter table public.companies add column if not exists phone text;
alter table public.companies add column if not exists fleet_size text;
alter table public.workshops add column if not exists phone text;

-- Alta de empresa: queda activa al instante (prepago con cuenta corriente en cero)
create or replace function public.registrar_empresa(p_profile uuid, p_razon text, p_rfc text, p_telefono text, p_flota text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_c uuid;
begin
  if exists (select 1 from public.company_members where profile_id = p_profile and member_role = 'admin') then
    raise exception 'ya_tienes_empresa' using errcode = 'P0001';
  end if;
  insert into public.companies (legal_name, rfc, billing_mode, credit_limit, phone, fleet_size)
  values (trim(p_razon), nullif(upper(trim(p_rfc)), ''), 'prepago', 0, p_telefono, p_flota) returning id into v_c;
  insert into public.wallets (company_id, balance, frozen) values (v_c, 0, 0);
  insert into public.company_members (company_id, profile_id, member_role) values (v_c, p_profile, 'admin');
  update public.profiles set role = case when role = 'admin' then role else 'empresa_admin' end, phone = coalesce(phone, p_telefono) where id = p_profile;
  return v_c;
end $$;

-- Alta de taller: queda "pendiente" hasta que el equipo de Tallerix lo revise.
-- Arranca con comisión 0% por 90 días (periodo de introducción) y horario lun-sáb 9-18.
create or replace function public.registrar_taller(p_profile uuid, p_nombre text, p_direccion text, p_rfc text, p_telefono text, p_servicios jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_t uuid; v_s jsonb; v_c record; d int;
begin
  if exists (select 1 from public.workshops where owner_profile_id = p_profile) then
    raise exception 'ya_tienes_taller' using errcode = 'P0001';
  end if;
  if jsonb_array_length(coalesce(p_servicios, '[]')) = 0 then raise exception 'sin_servicios' using errcode = 'P0001'; end if;
  insert into public.workshops (owner_profile_id, name, address, rfc, phone, status, tier, intro_zero_fee_until, is_demo)
  values (p_profile, trim(p_nombre), trim(p_direccion), nullif(upper(trim(p_rfc)), ''), p_telefono, 'pendiente', 'estandar', current_date + 90, false)
  returning id into v_t;
  for v_s in select * from jsonb_array_elements(p_servicios) loop
    select * into v_c from public.service_catalog where id = (v_s->>'catalogo')::uuid;
    if not found then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
    if (v_s->>'precio')::numeric < v_c.price_min or (v_s->>'precio')::numeric > v_c.price_max then
      raise exception 'precio_fuera_de_rango' using errcode = 'P0001';
    end if;
    insert into public.workshop_services (workshop_id, catalog_id, price, duration_min, active)
    values (v_t, v_c.id, (v_s->>'precio')::numeric, v_c.base_duration_min, true);
  end loop;
  for d in 1..6 loop
    insert into public.schedules (workshop_id, weekday, opens, closes, parallel_slots, buffer_min) values (v_t, d, '09:00', '18:00', 1, 0);
  end loop;
  update public.profiles set role = case when role = 'admin' then role else 'taller' end, phone = coalesce(phone, p_telefono) where id = p_profile;
  return v_t;
end $$;

revoke execute on function public.registrar_empresa(uuid,text,text,text,text) from public, anon, authenticated;
revoke execute on function public.registrar_taller(uuid,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.registrar_empresa(uuid,text,text,text,text) to service_role;
grant execute on function public.registrar_taller(uuid,text,text,text,text,jsonb) to service_role;
