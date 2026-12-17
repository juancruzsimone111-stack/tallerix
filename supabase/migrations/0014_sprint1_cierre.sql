-- Sprint 1 · cierre: checklist en vivo, trabajo adicional con aprobación del cliente,
-- etiquetas en reseñas y referencia de precio de mercado para talleres.

-- ───────── Checklist en vivo ─────────
create or replace function public.taller_tarea(p_workshop uuid, p_item uuid, p_hecha boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_i record;
begin
  select ci.*, b.status, b.workshop_id into v_i
    from public.checklist_items ci join public.bookings b on b.id = ci.booking_id
   where ci.id = p_item for update of ci;
  if not found or v_i.workshop_id <> p_workshop then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_i.status not in ('en_taller', 'en_proceso') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.checklist_items set done_at = case when p_hecha then coalesce(done_at, now()) else null end where id = p_item;
  return jsonb_build_object('id', p_item, 'hecha', p_hecha);
end $$;

-- ───────── Trabajo adicional ─────────
alter table public.booking_extras drop constraint if exists booking_extras_status_check;
alter table public.booking_extras add constraint booking_extras_status_check
  check (status in ('propuesto', 'por_pagar', 'aprobado', 'rechazado'));
alter table public.booking_extras add column if not exists decided_by text;

create or replace function public.taller_proponer_extra(p_workshop uuid, p_booking uuid, p_desc text, p_precio numeric, p_evidencia text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_b record; v_id uuid;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status not in ('en_taller', 'en_proceso') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if coalesce(length(trim(p_desc)), 0) < 5 or p_precio is null or p_precio <= 0 or p_precio > 200000 then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.booking_extras where booking_id = p_booking and status in ('propuesto', 'por_pagar')) then
    raise exception 'extra_pendiente' using errcode = 'P0001';
  end if;
  insert into public.booking_extras (booking_id, description, price, evidence_url)
  values (p_booking, trim(p_desc), round(p_precio, 2), p_evidencia) returning id into v_id;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.extra_proposed',
      privado.cita_json(p_booking) || jsonb_build_object('extra', jsonb_build_object('id', v_id, 'description', trim(p_desc), 'price', round(p_precio, 2))));
  end if;
  return v_id;
end $$;

-- Suma el adicional aprobado y ya cubierto al pago retenido de la cita.
create or replace function privado.aplicar_extra(p_extra uuid, p_actor text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_e record;
begin
  select * into v_e from public.booking_extras where id = p_extra for update;
  update public.booking_extras set status = 'aprobado', decided_at = now(), decided_by = p_actor where id = p_extra;
  update public.bookings set price = price + v_e.price where id = v_e.booking_id;
  update public.payments set amount = amount + v_e.price where booking_id = v_e.booking_id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  select id, 'retencion', v_e.price, p_actor, jsonb_build_object('adicional', p_extra, 'descripcion', v_e.description)
    from public.payments where booking_id = v_e.booking_id;
end $$;

-- El cliente (o el admin de la empresa) aprueba o rechaza. Empresa: se aparta del saldo al instante.
-- Particular: queda "por_pagar" hasta que se cobre con tarjeta (confirmar_pago_extra).
create or replace function public.resolver_extra(p_extra uuid, p_aprobar boolean, p_actor text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_e record; v_b record; v_p record; v_w record;
begin
  select * into v_e from public.booking_extras where id = p_extra for update;
  if not found then raise exception 'extra_no_encontrado' using errcode = 'P0002'; end if;
  if v_e.status <> 'propuesto' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  select * into v_b from public.bookings where id = v_e.booking_id for update;
  if v_b.status not in ('en_taller', 'en_proceso') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if not p_aprobar then
    update public.booking_extras set status = 'rechazado', decided_at = now(), decided_by = p_actor where id = p_extra;
    return jsonb_build_object('id', p_extra, 'status', 'rechazado');
  end if;
  select * into v_p from public.payments where booking_id = v_b.id for update;
  if v_p.method = 'cuenta_corriente' then
    select * into v_w from public.wallets where company_id = v_b.company_id for update;
    if v_w.balance - v_w.frozen < v_e.price then raise exception 'insufficient_funds' using errcode = 'P0001'; end if;
    update public.wallets set frozen = frozen + v_e.price where id = v_w.id;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_w.id, 'congelado', v_e.price, v_b.id);
    perform privado.aplicar_extra(p_extra, p_actor);
    return jsonb_build_object('id', p_extra, 'status', 'aprobado');
  end if;
  update public.booking_extras set status = 'por_pagar', decided_at = now(), decided_by = p_actor where id = p_extra;
  return jsonb_build_object('id', p_extra, 'status', 'por_pagar');
end $$;

create or replace function public.confirmar_pago_extra(p_extra uuid, p_provider_ref text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_e record;
begin
  select * into v_e from public.booking_extras where id = p_extra for update;
  if not found then raise exception 'extra_no_encontrado' using errcode = 'P0002'; end if;
  if v_e.status <> 'por_pagar' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  perform privado.aplicar_extra(p_extra, 'pago:' || coalesce(p_provider_ref, ''));
  return jsonb_build_object('id', p_extra, 'status', 'aprobado');
end $$;

-- No se puede terminar con un adicional sin resolver.
create or replace function public.taller_terminar(p_workshop uuid, p_booking uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_b record; v_fotos int;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'en_proceso' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if exists (select 1 from public.booking_extras where booking_id = p_booking and status in ('propuesto', 'por_pagar')) then
    raise exception 'extra_pendiente' using errcode = 'P0001';
  end if;
  select count(*) into v_fotos from public.evidence where booking_id = p_booking and kind = 'despues' and coalesce(ai_validated, true);
  if v_fotos < 2 then raise exception 'evidence_required' using errcode = 'P0001'; end if;
  update public.bookings set status = 'terminada', completed_at = now(), approval_deadline = now() + interval '24 hours' where id = p_booking;
  update public.checklist_items set done_at = coalesce(done_at, now()) where booking_id = p_booking;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.completed', privado.cita_json(p_booking));
  end if;
  return privado.cita_json(p_booking);
end $$;

-- ───────── Etiquetas en reseñas ─────────
alter table public.reviews add column if not exists tags text[] not null default '{}';
alter table public.reviews drop constraint if exists reviews_tags_check;
alter table public.reviews add constraint reviews_tags_check
  check (tags <@ array['puntual', 'prolijo', 'rapido', 'amable', 'buen_precio', 'explico_bien']::text[]);

-- ───────── Referencia de precio de mercado ─────────
create or replace function public.precio_referencia(p_catalog uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'talleres', count(ws.*),
    'p25', percentile_cont(0.25) within group (order by ws.price),
    'mediana', percentile_cont(0.5) within group (order by ws.price),
    'p75', percentile_cont(0.75) within group (order by ws.price),
    'min_catalogo', max(sc.price_min), 'max_catalogo', max(sc.price_max))
  from public.service_catalog sc
  left join public.workshop_services ws on ws.catalog_id = sc.id and ws.active
    and exists (select 1 from public.workshops w where w.id = ws.workshop_id and w.status = 'activo')
  where sc.id = p_catalog
$$;

do $$
declare f text;
begin
  foreach f in array array['taller_tarea(uuid,uuid,boolean)', 'taller_proponer_extra(uuid,uuid,text,numeric,text)',
    'resolver_extra(uuid,boolean,text)', 'confirmar_pago_extra(uuid,text)', 'taller_terminar(uuid,uuid)', 'precio_referencia(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  revoke all on function privado.aplicar_extra(uuid, text) from public, anon, authenticated;
end $$;
