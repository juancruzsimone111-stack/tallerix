-- Cliente particular (B2C): autos propios, cita con apartado de 15 min mientras paga con tarjeta,
-- cancelación, disputa, calificación y garantía sin empresa de por medio.

-- Apartados vigentes cuentan como ocupados (evita vender dos veces el mismo horario)
create or replace function privado.ocupados(p_workshop uuid, p_inicio timestamptz, p_fin timestamptz) returns int
language sql stable set search_path = '' as $$
  select count(*)::int from public.bookings b
  join public.workshop_services w2 on w2.id = b.workshop_service_id
  where b.workshop_id = p_workshop
    and (b.status in ('confirmada','en_taller','en_proceso') or (b.status = 'pendiente_pago' and b.slot_hold_until > now()))
    and tstzrange(b.scheduled_at, b.scheduled_at + make_interval(mins => w2.duration_min)) && tstzrange(p_inicio, p_fin);
$$;
revoke execute on function privado.ocupados(uuid,timestamptz,timestamptz) from public, anon, authenticated;

create or replace function public.horarios_disponibles(p_workshop_service uuid, p_fecha date)
returns table (inicio timestamptz, libres int)
language sql stable security definer set search_path = '' as $$
  with ws as (
    select ws.id, ws.workshop_id, ws.duration_min from public.workshop_services ws where ws.id = p_workshop_service and ws.active
  ), franjas as (
    select s.parallel_slots, gs as inicio, gs + make_interval(mins => ws.duration_min) as fin
    from ws
    join public.schedules s on s.workshop_id = ws.workshop_id and s.weekday = extract(dow from p_fecha)
    cross join lateral generate_series(
      (p_fecha + s.opens) at time zone 'America/Mexico_City',
      ((p_fecha + s.closes) at time zone 'America/Mexico_City') - make_interval(mins => ws.duration_min),
      interval '30 minutes') gs
  )
  select f.inicio, (f.parallel_slots - privado.ocupados((select workshop_id from ws), f.inicio, f.fin))::int as libres
  from franjas f
  where f.inicio >= now() + interval '30 minutes'
  order by f.inicio;
$$;

-- Las empresas también respetan los apartados de particulares
create or replace function public.api_crear_cita(
  p_company uuid, p_vehicle uuid, p_workshop_service uuid, p_scheduled_at timestamptz,
  p_external_ref text default null, p_cost_center uuid default null, p_requested_by uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_ws record; v_wallet record; v_req uuid; v_booking uuid; v_payment uuid; v_rate numeric; v_ocupados int; v_cupos int;
begin
  if not exists (select 1 from public.vehicles where id = p_vehicle and company_id = p_company) then
    raise exception 'vehicle_not_found' using errcode = 'P0002';
  end if;

  select ws.*, w.status as w_status, w.max_ticket_new into v_ws
  from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id
  where ws.id = p_workshop_service and ws.active;
  if not found or v_ws.w_status <> 'activo' then
    raise exception 'service_unavailable' using errcode = 'P0002';
  end if;

  if p_scheduled_at < now() + interval '30 minutes' then
    raise exception 'slot_too_soon' using errcode = 'P0001';
  end if;

  -- Cupo: citas que se cruzan con el horario pedido vs. citas simultáneas del taller ese día
  select coalesce(max(s.parallel_slots), 0) into v_cupos from public.schedules s
  where s.workshop_id = v_ws.workshop_id
    and s.weekday = extract(dow from p_scheduled_at at time zone 'America/Mexico_City')
    and (p_scheduled_at at time zone 'America/Mexico_City')::time >= s.opens
    and ((p_scheduled_at + make_interval(mins => v_ws.duration_min)) at time zone 'America/Mexico_City')::time <= s.closes;
  if v_cupos = 0 then raise exception 'outside_schedule' using errcode = 'P0001'; end if;

  v_ocupados := privado.ocupados(v_ws.workshop_id, p_scheduled_at, p_scheduled_at + make_interval(mins => v_ws.duration_min));
  if v_ocupados >= v_cupos then raise exception 'slot_taken' using errcode = 'P0001'; end if;

  select * into v_wallet from public.wallets where company_id = p_company for update;
  if not found or v_wallet.balance - v_wallet.frozen < v_ws.price then
    raise exception 'insufficient_funds' using errcode = 'P0001';
  end if;

  v_rate := privado.comision_taller(v_ws.workshop_id);

  insert into public.service_requests (requester_profile_id, company_id, vehicle_id, input_type, catalog_id, status)
  values (p_requested_by, p_company, p_vehicle, 'catalogo', v_ws.catalog_id, 'reservada') returning id into v_req;

  insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, company_id,
    cost_center_id, scheduled_at, status, price, commission_rate, external_ref)
  values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_requested_by, p_company, p_cost_center, p_scheduled_at,
    'confirmada', v_ws.price, v_rate, p_external_ref) returning id into v_booking;

  insert into public.payments (booking_id, amount, method, provider, status, held_at)
  values (v_booking, v_ws.price, 'cuenta_corriente', 'tallerix_cce', 'retenido', now()) returning id into v_payment;

  insert into public.escrow_events (payment_id, type, amount, actor) values (v_payment, 'retencion', v_ws.price, 'sistema');
  update public.wallets set frozen = frozen + v_ws.price where id = v_wallet.id;
  insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet.id, 'congelado', v_ws.price, v_booking);

  insert into public.checklist_items (booking_id, position, label) values
    (v_booking, 1, 'Recepción del vehículo'), (v_booking, 2, 'Diagnóstico confirmado'),
    (v_booking, 3, 'Trabajo realizado'), (v_booking, 4, 'Prueba y control de calidad'), (v_booking, 5, 'Listo para entrega');

  perform privado.encolar_webhook(p_company, 'booking.confirmed', privado.cita_json(v_booking));
  return privado.cita_json(v_booking);
end $$;

-- Crear cita de particular: queda "pendiente_pago" con el horario apartado 15 minutos
create or replace function public.crear_cita_particular(p_profile uuid, p_vehicle uuid, p_workshop_service uuid, p_scheduled_at timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ws record; v_req uuid; v_b uuid; v_cupos int; v_rate numeric;
begin
  if not exists (select 1 from public.vehicles where id = p_vehicle and owner_profile_id = p_profile and company_id is null and archived_at is null) then
    raise exception 'vehicle_not_found' using errcode = 'P0002';
  end if;
  select ws.*, w.status as w_status into v_ws from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id
  where ws.id = p_workshop_service and ws.active;
  if not found or v_ws.w_status <> 'activo' then raise exception 'service_unavailable' using errcode = 'P0002'; end if;
  if p_scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  select coalesce(max(s.parallel_slots), 0) into v_cupos from public.schedules s
  where s.workshop_id = v_ws.workshop_id
    and s.weekday = extract(dow from p_scheduled_at at time zone 'America/Mexico_City')
    and (p_scheduled_at at time zone 'America/Mexico_City')::time >= s.opens
    and ((p_scheduled_at + make_interval(mins => v_ws.duration_min)) at time zone 'America/Mexico_City')::time <= s.closes;
  if v_cupos = 0 then raise exception 'outside_schedule' using errcode = 'P0001'; end if;
  if privado.ocupados(v_ws.workshop_id, p_scheduled_at, p_scheduled_at + make_interval(mins => v_ws.duration_min)) >= v_cupos then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;
  v_rate := privado.comision_taller(v_ws.workshop_id);
  insert into public.service_requests (requester_profile_id, vehicle_id, input_type, catalog_id, status)
  values (p_profile, p_vehicle, 'catalogo', v_ws.catalog_id, 'reservada') returning id into v_req;
  insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, scheduled_at, slot_hold_until, status, price, commission_rate)
  values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_profile, p_scheduled_at, now() + interval '15 minutes', 'pendiente_pago', v_ws.price, v_rate)
  returning id into v_b;
  insert into public.payments (booking_id, amount, method, provider, status) values (v_b, v_ws.price, 'tarjeta', 'stripe', 'pendiente');
  insert into public.checklist_items (booking_id, position, label) values
    (v_b, 1, 'Recepción del vehículo'), (v_b, 2, 'Diagnóstico confirmado'), (v_b, 3, 'Trabajo realizado'),
    (v_b, 4, 'Prueba y control de calidad'), (v_b, 5, 'Listo para entrega');
  return privado.cita_json(v_b);
end $$;

-- Pago confirmado por el procesador (Stripe): el dinero queda retenido hasta la aprobación
create or replace function public.confirmar_pago_cita(p_booking uuid, p_provider_ref text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_ws record; v_cupos int;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'pendiente_pago' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  -- Si el apartado venció, se revisa que el horario siga libre
  if v_b.slot_hold_until < now() then
    select duration_min into v_ws from public.workshop_services where id = v_b.workshop_service_id;
    select coalesce(max(parallel_slots), 1) into v_cupos from public.schedules where workshop_id = v_b.workshop_id;
    if privado.ocupados(v_b.workshop_id, v_b.scheduled_at, v_b.scheduled_at + make_interval(mins => v_ws.duration_min)) >= v_cupos then
      raise exception 'slot_taken' using errcode = 'P0001';
    end if;
  end if;
  select * into v_p from public.payments where booking_id = p_booking for update;
  update public.payments set status = 'retenido', provider_ref = p_provider_ref, held_at = now() where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail) values
    (v_p.id, 'cobro', v_p.amount, 'stripe', jsonb_build_object('ref', p_provider_ref)),
    (v_p.id, 'retencion', v_p.amount, 'sistema', '{}'::jsonb);
  update public.bookings set status = 'confirmada', slot_hold_until = null where id = p_booking;
  return privado.cita_json(p_booking);
end $$;

-- Cancelación del particular: antes de pagar no cuesta nada; ya pagada aplica la regla de 24 h (10%, 5/5)
create or replace function public.cancelar_cita_particular(p_profile uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_tarde boolean := false; v_pen numeric := 0; v_mitad numeric;
begin
  select * into v_b from public.bookings where id = p_booking and customer_profile_id = p_profile and company_id is null for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  select * into v_p from public.payments where booking_id = p_booking for update;
  if v_b.status = 'pendiente_pago' then
    update public.bookings set status = 'cancelada' where id = p_booking;
    update public.payments set status = 'fallido' where id = v_p.id;
    return privado.cita_json(p_booking) || jsonb_build_object('late', false, 'penalty', 0);
  end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;
  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  if v_tarde then v_pen := round(v_b.price * 0.10, 2); v_mitad := round(v_pen / 2, 2); end if;
  update public.bookings set status = 'cancelada' where id = p_booking;
  update public.payments set status = case when v_tarde then 'reembolso_parcial'::public.estado_pago else 'reembolsado'::public.estado_pago end where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, case when v_tarde then 'reembolso_parcial'::public.evento_escrow else 'reembolso'::public.evento_escrow end, v_p.amount - v_pen, 'cliente',
    jsonb_build_object('cancelada_por', 'cliente', 'cancelacion_tardia', v_tarde, 'penalizacion', v_pen));
  if v_tarde then
    insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'taller', v_mitad, 0.05), (v_p.id, 'tallerix', v_pen - v_mitad, 0.05);
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'cliente', p_profile, 'Cancelación del cliente con menos de 24 h (10%: 5% taller, 5% Tallerix)', v_pen);
  end if;
  return privado.cita_json(p_booking) || jsonb_build_object('late', v_tarde, 'penalty', v_pen);
end $$;

create or replace function public.disputa_particular(p_profile uuid, p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_d uuid;
begin
  select * into v_b from public.bookings where id = p_booking and customer_profile_id = p_profile and company_id is null for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'terminada' or now() > v_b.approval_deadline then raise exception 'dispute_window_closed' using errcode = 'P0001'; end if;
  update public.bookings set status = 'en_disputa' where id = p_booking;
  insert into public.disputes (booking_id, opened_by, reason) values (p_booking, p_profile, p_reason) returning id into v_d;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  select id, 'disputa_abierta', v_b.price, 'cliente', jsonb_build_object('dispute_id', v_d) from public.payments where booking_id = p_booking;
end $$;

create or replace function public.calificar_particular(p_profile uuid, p_booking uuid, p_rating int, p_comment text, p_evidence_url text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_b record;
begin
  select * into v_b from public.bookings where id = p_booking and customer_profile_id = p_profile and company_id is null;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'aprobada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_rating < 1 or p_rating > 5 then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  if p_rating <= 2 and p_evidence_url is null then raise exception 'resena_requiere_foto' using errcode = 'P0001'; end if;
  insert into public.reviews (booking_id, author_profile_id, rating, comment, evidence_url) values (p_booking, p_profile, p_rating, nullif(trim(p_comment), ''), p_evidence_url);
  update public.workshops w set score = (select round(avg(r.rating)::numeric, 2) from public.reviews r join public.bookings b on b.id = r.booking_id where b.workshop_id = w.id)
  where w.id = v_b.workshop_id;
exception when unique_violation then raise exception 'ya_calificada' using errcode = 'P0001';
end $$;

create or replace function public.garantia_particular(p_profile uuid, p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_w record;
begin
  if not exists (select 1 from public.bookings where id = p_booking and customer_profile_id = p_profile and company_id is null) then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  select * into v_w from public.warranties where booking_id = p_booking for update;
  if not found or v_w.claimed_at is not null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_w.expires_at < now() then raise exception 'garantia_vencida' using errcode = 'P0001'; end if;
  update public.warranties set claimed_at = now(), status = 'reclamada', claim_reason = left(trim(p_reason), 1000) where id = v_w.id;
end $$;

-- Alta de particular con su primer auto
create or replace function public.registrar_particular(p_profile uuid, p_nombre text, p_telefono text, p_marca text, p_modelo text, p_anio int, p_placas text, p_km int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_v uuid;
begin
  update public.profiles set full_name = trim(p_nombre), phone = p_telefono,
    role = case when role in ('admin','taller','empresa_admin') then role else 'cliente' end where id = p_profile;
  insert into public.vehicles (owner_profile_id, brand, model, year, plate, mileage_km)
  values (p_profile, trim(p_marca), trim(p_modelo), p_anio, nullif(upper(trim(p_placas)), ''), p_km) returning id into v_v;
  return v_v;
end $$;

-- Apartados vencidos sin pago se cancelan solos
create or replace function public.expirar_apartados() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with x as (
    update public.bookings set status = 'cancelada' where status = 'pendiente_pago' and slot_hold_until < now() - interval '5 minutes' returning id
  ), y as (update public.payments set status = 'fallido' where booking_id in (select id from x) and status = 'pendiente' returning 1)
  select count(*) into n from x;
  return n;
end $$;
select cron.schedule('expirar-apartados', '*/5 * * * *', 'select public.expirar_apartados()');

do $$
declare f text;
begin
  foreach f in array array[
    'public.crear_cita_particular(uuid,uuid,uuid,timestamptz)', 'public.confirmar_pago_cita(uuid,text)', 'public.cancelar_cita_particular(uuid,uuid)',
    'public.disputa_particular(uuid,uuid,text)', 'public.calificar_particular(uuid,uuid,int,text,text)', 'public.garantia_particular(uuid,uuid,text)',
    'public.registrar_particular(uuid,text,text,text,text,int,text,int)', 'public.expirar_apartados()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
