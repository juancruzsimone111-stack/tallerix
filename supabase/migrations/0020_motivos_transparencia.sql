-- 0020: toda cancelación lleva motivo y quién canceló; el taller responde disputas; cobros cuadran.

alter table public.bookings
  add column if not exists cancelled_by text check (cancelled_by in ('cliente','empresa','taller','sistema','tallerix')),
  add column if not exists cancel_reason text,
  add column if not exists cancelled_at timestamptz;

alter table public.disputes
  add column if not exists workshop_response text,
  add column if not exists workshop_responded_at timestamptz;

-- Datos existentes: se toman del registro de escrow
update public.bookings b set
  cancelled_by = case when e.detail->>'cancelada_por' = 'taller' then 'taller'
                      when b.company_id is not null then 'empresa' else 'cliente' end,
  cancel_reason = coalesce(e.detail->>'motivo', 'Sin motivo registrado (cancelada antes de pedir motivo)'),
  cancelled_at = e.created_at
from (
  select distinct on (p.booking_id) p.booking_id, ev.detail, ev.created_at
  from public.escrow_events ev join public.payments p on p.id = ev.payment_id
  where ev.detail ? 'cancelada_por' order by p.booking_id, ev.created_at desc
) e
where e.booking_id = b.id and b.status = 'cancelada' and b.cancelled_by is null;

update public.bookings set cancelled_by = 'tallerix', cancel_reason = 'Disputa resuelta a favor del cliente', cancelled_at = coalesce(cancelled_at, now())
where status = 'cancelada' and cancelled_by is null
  and id in (select booking_id from public.disputes where status = 'resuelta_cliente');

update public.bookings set cancelled_by = 'sistema', cancel_reason = 'No se completó el pago a tiempo', cancelled_at = coalesce(slot_hold_until, now())
where status = 'cancelada' and cancelled_by is null;

-- Cliente particular
drop function if exists public.cancelar_cita_particular(uuid, uuid);
create or replace function public.cancelar_cita_particular(p_profile uuid, p_booking uuid, p_reason text default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_b record; v_p record; v_tarde boolean := false; v_pen numeric := 0; v_mitad numeric; v_motivo text := nullif(btrim(p_reason), '');
begin
  select * into v_b from public.bookings where id = p_booking and customer_profile_id = p_profile and company_id is null for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  select * into v_p from public.payments where booking_id = p_booking for update;
  if v_b.status = 'pendiente_pago' then
    update public.bookings set status = 'cancelada', cancelled_by = 'cliente', cancelled_at = now(),
      cancel_reason = coalesce(v_motivo, 'Cancelada antes de pagar') where id = p_booking;
    update public.payments set status = 'fallido' where id = v_p.id;
    return privado.cita_json(p_booking) || jsonb_build_object('late', false, 'penalty', 0);
  end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;
  if v_motivo is null or length(v_motivo) < 3 then raise exception 'motivo_requerido' using errcode = 'P0001'; end if;
  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  if v_tarde then v_pen := round(v_b.price * 0.10, 2); v_mitad := round(v_pen / 2, 2); end if;
  update public.bookings set status = 'cancelada', cancelled_by = 'cliente', cancel_reason = left(v_motivo, 500), cancelled_at = now() where id = p_booking;
  update public.payments set status = case when v_tarde then 'reembolso_parcial'::public.estado_pago else 'reembolsado'::public.estado_pago end where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, case when v_tarde then 'reembolso_parcial'::public.evento_escrow else 'reembolso'::public.evento_escrow end, v_p.amount - v_pen, 'cliente',
    jsonb_build_object('cancelada_por', 'cliente', 'motivo', v_motivo, 'cancelacion_tardia', v_tarde, 'penalizacion', v_pen));
  if v_tarde then
    insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'taller', v_mitad, 0.05), (v_p.id, 'tallerix', v_pen - v_mitad, 0.05);
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'cliente', p_profile, 'Cancelación del cliente con menos de 24 h (10%: 5% taller, 5% Tallerix)', v_pen);
  end if;
  return privado.cita_json(p_booking) || jsonb_build_object('late', v_tarde, 'penalty', v_pen);
end $function$;

-- Empresa (portal y API)
drop function if exists public.api_cancelar_cita(uuid, uuid);
create or replace function public.api_cancelar_cita(p_company uuid, p_booking uuid, p_reason text default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_b record; v_p record; v_wallet uuid; v_tarde boolean; v_pen numeric := 0; v_mitad numeric := 0; v_motivo text := nullif(btrim(p_reason), '');
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;
  if v_motivo is null or length(v_motivo) < 3 then raise exception 'motivo_requerido' using errcode = 'P0001'; end if;
  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  if v_tarde then v_pen := round(v_b.price * 0.10, 2); v_mitad := round(v_pen / 2, 2); end if;
  select * into v_p from public.payments where booking_id = p_booking for update;
  select id into v_wallet from public.wallets where company_id = p_company for update;
  update public.bookings set status = 'cancelada', cancelled_by = 'empresa', cancel_reason = left(v_motivo, 500), cancelled_at = now() where id = p_booking;
  update public.payments set status = case when v_tarde then 'reembolso_parcial'::public.estado_pago else 'reembolsado'::public.estado_pago end where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, case when v_tarde then 'reembolso_parcial'::public.evento_escrow else 'reembolso'::public.evento_escrow end,
          v_p.amount - v_pen, 'sistema',
          jsonb_build_object('cancelada_por', 'cliente', 'motivo', v_motivo, 'cancelacion_tardia', v_tarde, 'penalizacion', v_pen));
  update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_pen where id = v_wallet;
  insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'descongelado', v_p.amount, p_booking);
  if v_tarde then
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'cargo', v_pen, p_booking);
    insert into public.payment_splits (payment_id, recipient, amount, rate) values
      (v_p.id, 'taller', v_mitad, 0.05), (v_p.id, 'tallerix', v_pen - v_mitad, 0.05);
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'empresa', p_company, 'Cancelación del cliente con menos de 24 h (10%: 5% taller, 5% Tallerix)', v_pen);
  end if;
  perform privado.encolar_webhook(p_company, 'booking.cancelled',
    privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'customer', 'reason', v_motivo, 'late', v_tarde, 'penalty', v_pen, 'credit', 0));
  return privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'customer', 'reason', v_motivo, 'late', v_tarde, 'penalty', v_pen, 'credit', 0);
end $function$;

-- Taller
create or replace function public.taller_cancelar_cita(p_workshop uuid, p_booking uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_b record; v_p record; v_wallet uuid; v_tarde boolean; v_pen numeric := 0; v_credito numeric := 0; v_motivo text := nullif(btrim(p_reason), '');
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;
  if v_motivo is null or length(v_motivo) < 3 then raise exception 'motivo_requerido' using errcode = 'P0001'; end if;
  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  if v_tarde then v_pen := round(v_b.price * 0.10, 2); v_credito := round(v_pen / 2, 2); end if;
  select * into v_p from public.payments where booking_id = p_booking for update;
  update public.bookings set status = 'cancelada', cancelled_by = 'taller', cancel_reason = left(v_motivo, 500), cancelled_at = now() where id = p_booking;
  update public.payments set status = 'reembolsado' where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, 'reembolso', v_p.amount, 'taller:' || p_workshop,
          jsonb_build_object('cancelada_por', 'taller', 'motivo', v_motivo, 'cancelacion_tardia', v_tarde,
                             'penalizacion_taller', v_pen, 'credito_cliente', v_credito));
  if v_p.method = 'cuenta_corriente' and v_b.company_id is not null then
    select id into v_wallet from public.wallets where company_id = v_b.company_id for update;
    update public.wallets set frozen = frozen - v_p.amount, balance = balance + v_credito where id = v_wallet;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'descongelado', v_p.amount, p_booking);
    if v_credito > 0 then
      insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'abono', v_credito, p_booking);
    end if;
  end if;
  if v_tarde then
    insert into public.workshop_deductions (workshop_id, booking_id, reason, amount, remaining)
    values (p_workshop, p_booking, 'Cancelación del taller con menos de 24 h (10%: 5% crédito al cliente, 5% Tallerix)', v_pen, v_pen);
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'taller', p_workshop, 'Cancelación del taller con menos de 24 h: ' || v_motivo, v_pen);
  end if;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.cancelled',
      privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'workshop', 'reason', v_motivo, 'late', v_tarde, 'penalty', 0, 'credit', v_credito));
  end if;
  return privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'workshop', 'reason', v_motivo, 'late', v_tarde, 'penalty', 0, 'credit', v_credito);
end $function$;

-- Apartados vencidos
create or replace function public.expirar_apartados()
returns integer language plpgsql security definer set search_path to '' as $function$
declare n int;
begin
  with x as (
    update public.bookings set status = 'cancelada', cancelled_by = 'sistema', cancel_reason = 'No se completó el pago a tiempo', cancelled_at = now()
    where status = 'pendiente_pago' and slot_hold_until < now() - interval '5 minutes' returning id
  ), y as (update public.payments set status = 'fallido' where booking_id in (select id from x) and status = 'pendiente' returning 1)
  select count(*) into n from x;
  return n;
end $function$;

-- Respuesta del taller a una disputa
create or replace function public.taller_responder_disputa(p_workshop uuid, p_booking uuid, p_respuesta text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_d uuid; v_r text := nullif(btrim(p_respuesta), '');
begin
  if v_r is null or length(v_r) < 10 then raise exception 'respuesta_corta' using errcode = 'P0001'; end if;
  perform 1 from public.bookings where id = p_booking and workshop_id = p_workshop;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  select id into v_d from public.disputes where booking_id = p_booking and status = 'abierta' order by created_at desc limit 1 for update;
  if v_d is null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.disputes set workshop_response = left(v_r, 2000), workshop_responded_at = now() where id = v_d;
  return jsonb_build_object('ok', true);
end $function$;

-- Disputa a favor del cliente: queda registrado quién canceló y por qué
create or replace function public.resolver_disputa(p_booking uuid, p_admin uuid, p_decision text, p_refund numeric default 0, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_b record; v_p record; v_w uuid; v_d uuid; v_rest numeric;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'en_disputa' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_decision not in ('cliente','taller','parcial') then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  select * into v_p from public.payments where booking_id = p_booking for update;
  select id into v_d from public.disputes where booking_id = p_booking and status = 'abierta' order by created_at desc limit 1;

  if p_decision = 'taller' then
    update public.bookings set status = 'terminada' where id = p_booking;
    perform public.api_aprobar_cita(p_booking, 'admin:' || p_admin || ':disputa');
  elsif p_decision = 'cliente' then
    update public.bookings set status = 'cancelada', cancelled_by = 'tallerix', cancelled_at = now(),
      cancel_reason = 'Disputa resuelta a favor del cliente' || coalesce(': ' || nullif(btrim(p_note), ''), '') where id = p_booking;
    update public.payments set status = 'reembolsado' where id = v_p.id;
    insert into public.escrow_events (payment_id, type, amount, actor, detail)
    values (v_p.id, 'disputa_resuelta', v_p.amount, 'admin:' || p_admin, jsonb_build_object('decision', 'cliente', 'reembolso', v_p.amount, 'motivo', p_note));
    if v_p.method = 'cuenta_corriente' and v_b.company_id is not null then
      select id into v_w from public.wallets where company_id = v_b.company_id for update;
      update public.wallets set frozen = frozen - v_p.amount where id = v_w;
      insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_w, 'devolucion', v_p.amount, p_booking);
    end if;
  else
    if p_refund <= 0 or p_refund >= v_p.amount then raise exception 'monto_invalido' using errcode = 'P0001'; end if;
    v_rest := v_p.amount - p_refund;
    update public.bookings set status = 'aprobada', approved_at = now() where id = p_booking;
    update public.payments set status = 'reembolso_parcial', released_at = now() where id = v_p.id;
    insert into public.escrow_events (payment_id, type, amount, actor, detail)
    values (v_p.id, 'disputa_resuelta', v_p.amount, 'admin:' || p_admin, jsonb_build_object('decision', 'parcial', 'reembolso', p_refund, 'liberado', v_rest, 'motivo', p_note));
    insert into public.payment_splits (payment_id, recipient, amount, rate) values
      (v_p.id, 'taller', round(v_rest * (1 - v_b.commission_rate), 2), 1 - v_b.commission_rate),
      (v_p.id, 'tallerix', v_rest - round(v_rest * (1 - v_b.commission_rate), 2), v_b.commission_rate);
    insert into public.warranties (booking_id, expires_at) values (p_booking, now() + interval '15 days') on conflict do nothing;
    if v_p.method = 'cuenta_corriente' and v_b.company_id is not null then
      select id into v_w from public.wallets where company_id = v_b.company_id for update;
      update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_rest where id = v_w;
      insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_w, 'descongelado', v_p.amount, p_booking), (v_w, 'cargo', v_rest, p_booking);
    end if;
  end if;

  update public.disputes set status = case p_decision when 'cliente' then 'resuelta_cliente' when 'taller' then 'resuelta_taller' else 'resuelta_parcial' end::public.estado_disputa,
    resolved_at = now(), resolution = jsonb_build_object('decision', p_decision, 'reembolso', p_refund, 'nota', p_note, 'admin', p_admin)
  where id = v_d;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'dispute.resolved', privado.cita_json(p_booking) || jsonb_build_object('decision', p_decision, 'refund', p_refund, 'reason', p_note));
  end if;
  return privado.cita_json(p_booking) || jsonb_build_object('decision', p_decision);
end $function$;

-- Tablero: el neto incluye la compensación del 5% por cancelaciones tardías del cliente (misma regla que Cobros)
create or replace function public.tablero_taller(p_workshop uuid, p_desde date, p_hasta date)
returns jsonb language sql stable security definer set search_path to '' as $function$
  with b as (
    select b.*, sc.name as servicio from public.bookings b
    join public.workshop_services ws on ws.id = b.workshop_service_id
    join public.service_catalog sc on sc.id = ws.catalog_id
    where b.workshop_id = p_workshop and (b.scheduled_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
  ), ok as (select * from b where status = 'aprobada'),
  comp as (
    select coalesce(sum(s.amount), 0) m from public.payment_splits s join public.payments p on p.id = s.payment_id join b on b.id = p.booking_id
    where b.status = 'cancelada' and p.status = 'reembolso_parcial' and s.recipient = 'taller'
  )
  select jsonb_build_object(
    'ventas', coalesce((select sum(price) from ok), 0),
    'neto', coalesce((select sum(s.amount) from public.payment_splits s join public.payments p on p.id = s.payment_id join ok on ok.id = p.booking_id where s.recipient = 'taller'), 0) + (select m from comp),
    'compensaciones', (select m from comp),
    'comision', coalesce((select sum(s.amount) from public.payment_splits s join public.payments p on p.id = s.payment_id join ok on ok.id = p.booking_id where s.recipient = 'tallerix' and s.rate > 0), 0),
    'servicios', (select count(*) from ok),
    'ticket_promedio', coalesce((select round(avg(price), 2) from ok), 0),
    'citas', (select count(*) from b),
    'canceladas_taller', (select count(*) from b where status = 'cancelada' and cancelled_by = 'taller'),
    'canceladas', (select count(*) from b where status = 'cancelada'),
    'disputas', (select count(*) from b where status = 'en_disputa'),
    'calificacion', (select round(avg(r.rating)::numeric, 2) from public.reviews r join b on b.id = r.booking_id),
    'resenas', (select count(*) from public.reviews r join b on b.id = r.booking_id),
    'retenido', coalesce((select sum(p.amount) from public.payments p join public.bookings bb on bb.id = p.booking_id where bb.workshop_id = p_workshop and p.status = 'retenido'), 0),
    'deuda', coalesce((select sum(remaining) from public.workshop_deductions where workshop_id = p_workshop), 0),
    'top_servicios', coalesce((select jsonb_agg(jsonb_build_object('nombre', servicio, 'n', n, 'monto', m) order by n desc) from (select servicio, count(*) n, sum(price) m from ok group by 1 order by 2 desc limit 5) x), '[]'),
    'por_dia', coalesce((select jsonb_agg(jsonb_build_object('dia', d, 'monto', m) order by d) from (select (scheduled_at at time zone 'America/Mexico_City')::date d, sum(price) m from ok group by 1) x), '[]')
  );
$function$;

do $$ declare f text; begin
  foreach f in array array['public.cancelar_cita_particular(uuid,uuid,text)','public.api_cancelar_cita(uuid,uuid,text)','public.taller_cancelar_cita(uuid,uuid,text)',
    'public.expirar_apartados()','public.taller_responder_disputa(uuid,uuid,text)','public.resolver_disputa(uuid,uuid,text,numeric,text)','public.tablero_taller(uuid,date,date)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
