-- Operaciones atómicas del ciclo de vida de una cita pagada con cuenta corriente empresarial (CCE).
-- Solo las ejecuta el servidor (service_role). Cada una deja rastro en escrow_events y wallet_movements.

-- Comisión que paga el taller según su tier (0% si está en periodo de introducción)
create or replace function privado.comision_taller(p_workshop uuid) returns numeric
language sql stable set search_path = '' as $$
  select case
    when w.intro_zero_fee_until is not null and w.intro_zero_fee_until >= current_date then 0
    when w.tier = 'elite' then 0.06
    when w.tier = 'premium' then 0.07
    else 0.08 end
  from public.workshops w where w.id = p_workshop;
$$;

-- Encola un webhook para todos los endpoints de la empresa suscritos al evento
create or replace function privado.encolar_webhook(p_company uuid, p_event text, p_payload jsonb) returns void
language sql volatile set search_path = '' as $$
  insert into public.webhook_deliveries (endpoint_id, event, payload)
  select e.id, p_event, jsonb_build_object('event', p_event, 'created_at', now(), 'data', p_payload)
  from public.webhook_endpoints e
  join public.api_clients c on c.id = e.api_client_id
  where c.company_id = p_company and c.revoked_at is null and e.active and p_event = any(e.events);
$$;

create or replace function privado.cita_json(p_booking uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'status', b.status, 'external_ref', b.external_ref, 'vehicle_id', b.vehicle_id,
    'workshop', jsonb_build_object('id', w.id, 'name', w.name, 'address', w.address, 'lat', w.lat, 'lng', w.lng),
    'service', jsonb_build_object('code', c.code, 'name', c.name, 'duration_min', ws.duration_min),
    'price', b.price, 'currency', 'MXN', 'scheduled_at', b.scheduled_at, 'qr_code', b.qr_code,
    'checkin_at', b.checkin_at, 'completed_at', b.completed_at, 'approval_deadline', b.approval_deadline,
    'approved_at', b.approved_at, 'created_at', b.created_at)
  from public.bookings b
  join public.workshops w on w.id = b.workshop_id
  join public.workshop_services ws on ws.id = b.workshop_service_id
  join public.service_catalog c on c.id = ws.catalog_id
  where b.id = p_booking;
$$;

-- 1) Crear cita y congelar fondos de la CCE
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

  select count(*) into v_ocupados from public.bookings b
  join public.workshop_services ws2 on ws2.id = b.workshop_service_id
  where b.workshop_id = v_ws.workshop_id
    and b.status in ('confirmada','en_taller','en_proceso')
    and tstzrange(b.scheduled_at, b.scheduled_at + make_interval(mins => ws2.duration_min))
     && tstzrange(p_scheduled_at, p_scheduled_at + make_interval(mins => v_ws.duration_min));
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

-- 2) Cancelar: con 24 h o más, se libera el dinero; con menos, queda registrada la penalización
create or replace function public.api_cancelar_cita(p_company uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_wallet uuid; v_tarde boolean;
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;

  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  select * into v_p from public.payments where booking_id = p_booking for update;
  select id into v_wallet from public.wallets where company_id = p_company;

  update public.bookings set status = 'cancelada' where id = p_booking;
  update public.payments set status = 'reembolsado' where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, 'reembolso', v_p.amount, 'sistema', jsonb_build_object('cancelacion_tardia', v_tarde));
  update public.wallets set frozen = frozen - v_p.amount where id = v_wallet;
  insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'descongelado', v_p.amount, p_booking);

  if v_tarde then
    -- Monto de la penalización pendiente de definir por Tallerix: se registra en 0
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'empresa', p_company, 'Cancelación con menos de 24 h', 0);
  end if;

  perform privado.encolar_webhook(p_company, 'booking.cancelled', privado.cita_json(p_booking) || jsonb_build_object('late', v_tarde));
  return privado.cita_json(p_booking) || jsonb_build_object('late', v_tarde);
end $$;

-- 3) Aprobar: libera el pago al taller (menos comisión) y activa la garantía de 15 días
create or replace function public.api_aprobar_cita(p_booking uuid, p_actor text default 'cliente') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_wallet uuid; v_com numeric;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'terminada' then raise exception 'booking_not_completed' using errcode = 'P0001'; end if;

  select * into v_p from public.payments where booking_id = p_booking for update;
  v_com := round(v_p.amount * v_b.commission_rate, 2);

  update public.bookings set status = 'aprobada', approved_at = now() where id = p_booking;
  update public.payments set status = 'liberado', released_at = now() where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor) values (v_p.id, 'liberacion', v_p.amount, p_actor);
  insert into public.payment_splits (payment_id, recipient, amount, rate) values
    (v_p.id, 'taller', v_p.amount - v_com, 1 - v_b.commission_rate),
    (v_p.id, 'tallerix', v_com, v_b.commission_rate);
  insert into public.warranties (booking_id, expires_at) values (p_booking, now() + interval '15 days');

  if v_p.method = 'cuenta_corriente' then
    select id into v_wallet from public.wallets where company_id = v_b.company_id;
    update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_p.amount where id = v_wallet;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'cargo', v_p.amount, p_booking);
  end if;

  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.approved', privado.cita_json(p_booking));
  end if;
  return privado.cita_json(p_booking);
end $$;

-- 4) Abrir disputa dentro de la ventana de 24 h
create or replace function public.api_abrir_disputa(p_company uuid, p_booking uuid, p_reason text, p_opened_by uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p uuid; v_d uuid;
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'terminada' or now() > v_b.approval_deadline then
    raise exception 'dispute_window_closed' using errcode = 'P0001';
  end if;
  update public.bookings set status = 'en_disputa' where id = p_booking;
  insert into public.disputes (booking_id, opened_by, reason) values (p_booking, p_opened_by, p_reason) returning id into v_d;
  select id into v_p from public.payments where booking_id = p_booking;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p, 'disputa_abierta', v_b.price, 'cliente', jsonb_build_object('dispute_id', v_d));
  perform privado.encolar_webhook(p_company, 'booking.disputed', privado.cita_json(p_booking) || jsonb_build_object('dispute_id', v_d));
  return privado.cita_json(p_booking) || jsonb_build_object('dispute_id', v_d);
end $$;

-- 5) Taller: check-in con QR, inicio y cierre con evidencia (abre ventana de 24 h)
create or replace function public.taller_checkin(p_workshop uuid, p_qr text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record;
begin
  select * into v_b from public.bookings where workshop_id = p_workshop and qr_code = upper(p_qr) for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.bookings set status = 'en_proceso', checkin_at = now(), started_at = now() where id = v_b.id;
  update public.checklist_items set done_at = now() where booking_id = v_b.id and position = 1;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.checked_in', privado.cita_json(v_b.id));
  end if;
  return privado.cita_json(v_b.id);
end $$;

create or replace function public.taller_terminar(p_workshop uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_fotos int;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'en_proceso' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  select count(*) into v_fotos from public.evidence where booking_id = p_booking and kind = 'despues' and coalesce(ai_validated, true);
  if v_fotos < 2 then raise exception 'evidence_required' using errcode = 'P0001'; end if;
  update public.bookings set status = 'terminada', completed_at = now(), approval_deadline = now() + interval '24 hours' where id = p_booking;
  update public.checklist_items set done_at = coalesce(done_at, now()) where booking_id = p_booking;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.completed', privado.cita_json(p_booking));
  end if;
  return privado.cita_json(p_booking);
end $$;

-- 6) Liberación automática: citas terminadas cuya ventana de 24 h venció sin disputa
create or replace function public.liberar_vencidas() returns int
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; n int := 0;
begin
  for v_id in select id from public.bookings where status = 'terminada' and approval_deadline < now() loop
    perform public.api_aprobar_cita(v_id, 'sistema:24h');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Solo el servidor puede ejecutar estas funciones
revoke execute on function public.api_crear_cita(uuid,uuid,uuid,timestamptz,text,uuid,uuid) from public, anon, authenticated;
revoke execute on function public.api_cancelar_cita(uuid,uuid) from public, anon, authenticated;
revoke execute on function public.api_aprobar_cita(uuid,text) from public, anon, authenticated;
revoke execute on function public.api_abrir_disputa(uuid,uuid,text,uuid) from public, anon, authenticated;
revoke execute on function public.taller_checkin(uuid,text) from public, anon, authenticated;
revoke execute on function public.taller_terminar(uuid,uuid) from public, anon, authenticated;
revoke execute on function public.liberar_vencidas() from public, anon, authenticated;
grant execute on function public.api_crear_cita(uuid,uuid,uuid,timestamptz,text,uuid,uuid) to service_role;
grant execute on function public.api_cancelar_cita(uuid,uuid) to service_role;
grant execute on function public.api_aprobar_cita(uuid,text) to service_role;
grant execute on function public.api_abrir_disputa(uuid,uuid,text,uuid) to service_role;
grant execute on function public.taller_checkin(uuid,text) to service_role;
grant execute on function public.taller_terminar(uuid,uuid) to service_role;
grant execute on function public.liberar_vencidas() to service_role;
revoke execute on function privado.comision_taller(uuid) from public, anon, authenticated;
revoke execute on function privado.encolar_webhook(uuid,text,jsonb) from public, anon, authenticated;
revoke execute on function privado.cita_json(uuid) from public, anon, authenticated;
