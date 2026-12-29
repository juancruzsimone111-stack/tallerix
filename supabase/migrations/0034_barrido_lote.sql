-- Barrido de flujos: el resto de la lista (X8–R5).

-- P1 · Autos desde 1900 y autos de colección
alter table public.vehicles drop constraint if exists vehicles_year_check;
alter table public.vehicles add constraint vehicles_year_check check (year between 1900 and 2100);
alter table public.vehicles add column if not exists is_classic boolean not null default false;

-- X9 · Versión de términos aceptada
alter table public.profiles add column if not exists terms_version text;

-- X10 · Verificación a nivel nacional (cada estado tiene su programa; la ofrecen los talleres donde aplica)
update public.service_catalog set name = 'Verificación vehicular', description = coalesce(description, '') where code = 'VER-CDMX';

-- P4/T7 · Puntualidad del taller por entrega: terminó dentro del tiempo prometido (+15 min) desde que recibió el auto.
-- Que el cliente llegue tarde ya no le baja la puntuación al taller.
create or replace function privado.calcular_score(p_workshop uuid) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  v_n int; v_punt numeric; v_evid numeric; v_cal numeric; v_disp numeric; v_gar numeric; v_resp numeric; v_vol numeric; v_crudo numeric; v_final numeric;
  v_tope int; v_canc int; v_exceso int; v_pen numeric;
begin
  select count(*) into v_n from public.bookings where workshop_id = p_workshop and status in ('aprobada', 'en_disputa', 'terminada');
  select coalesce(avg(case when b.completed_at <= b.checkin_at + make_interval(mins => coalesce(ws.duration_min, 60) + 15) then 1 else 0 end), 1) into v_punt
    from public.bookings b left join public.workshop_services ws on ws.id = b.workshop_service_id
    where b.workshop_id = p_workshop and b.checkin_at is not null and b.completed_at is not null;
  select coalesce(avg(case when coalesce(ai_validated, true) then 1 else 0 end), 1) into v_evid
    from public.evidence where workshop_id = p_workshop and kind = 'despues';
  select coalesce(avg(r.rating) / 5, 0.8) into v_cal from public.reviews r join public.bookings b on b.id = r.booking_id where b.workshop_id = p_workshop;
  select case when v_n = 0 then 1 else 1 - least(1, (select count(*) from public.disputes d join public.bookings b on b.id = d.booking_id where b.workshop_id = p_workshop)::numeric / v_n) end into v_disp;
  select coalesce(1 - avg(case when w.claimed_at is not null then 1 else 0 end), 1) into v_gar
    from public.warranties w join public.bookings b on b.id = w.booking_id where b.workshop_id = p_workshop;
  select coalesce(avg(case when r.workshop_reply is not null then 1 else 0 end), 1) into v_resp
    from public.reviews r join public.bookings b on b.id = r.booking_id where b.workshop_id = p_workshop and r.rating <= 3;
  v_vol := least(1, v_n / 50.0);
  v_crudo := 100 * (0.25 * v_punt + 0.20 * v_evid + 0.20 * v_cal + 0.15 * v_disp + 0.10 * v_gar + 0.05 * v_resp + 0.05 * v_vol);
  v_final := round((v_crudo * v_n + 80 * 10) / (v_n + 10), 1);
  select coalesce(max_cancellations_quarter, 3) into v_tope from public.workshops where id = p_workshop;
  select count(*) into v_canc from public.bookings
    where workshop_id = p_workshop and cancelled_by = 'taller'
      and cancelled_at >= date_trunc('quarter', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
  v_exceso := greatest(0, v_canc - coalesce(v_tope, 3));
  v_pen := least(40, v_exceso * 5);
  v_final := greatest(0, v_final - v_pen);
  return jsonb_build_object('score', v_final, 'crudo', round(v_crudo, 1), 'servicios', v_n,
    'puntualidad', round(v_punt, 3), 'evidencia', round(v_evid, 3), 'calificacion', round(v_cal, 3), 'sin_disputas', round(v_disp, 3),
    'garantias', round(v_gar, 3), 'respuesta_resenas', round(v_resp, 3), 'volumen', round(v_vol, 3),
    'cancelaciones_trimestre', v_canc, 'tope_trimestre', v_tope, 'penalizacion_cancelaciones', v_pen);
end $function$;

-- El recálculo de cada hora respetaba el score pero pisaba el nivel fijado a mano por Tallerix (tier_locked).
create or replace function public.recalcular_scores() returns integer
language plpgsql security definer set search_path = '' as $function$
declare v_w record; v_c jsonb; v_s numeric; v_ant numeric; v_n int := 0;
begin
  for v_w in select id, score from public.workshops where status in ('activo', 'pendiente') loop
    v_c := privado.calcular_score(v_w.id);
    v_s := (v_c->>'score')::numeric;
    v_ant := v_w.score;
    insert into public.workshop_scores (workshop_id, score, components) values (v_w.id, v_s, v_c);
    update public.workshops set score = v_s,
      tier = case when tier_locked then tier when v_s >= 90 then 'elite'::public.tier_taller when v_s >= 70 then 'premium'::public.tier_taller else 'estandar'::public.tier_taller end
     where id = v_w.id;
    if v_ant is distinct from v_s then
      insert into public.ai_decisions (agent, subject_type, subject_id, model, confidence, outcome, input, output)
      values ('scoring', 'workshop', v_w.id, 'reglas-v2', 1, 'score ' || v_s, jsonb_build_object('anterior', v_ant), v_c);
    end if;
    v_n := v_n + 1;
  end loop;
  delete from public.workshop_scores where calculated_at < now() - interval '365 days';
  return v_n;
end $function$;

-- P6 · Adicional sin respuesta en 2 h: cuenta como rechazado (el taller puede terminar el servicio original).
create or replace function public.vencer_adicionales() returns integer language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with x as (update public.booking_extras set status = 'rechazado', decided_at = now()
             where status = 'propuesto' and created_at < now() - interval '2 hours' returning booking_id)
  select count(*) into n from x;
  return n;
end $$;
select cron.schedule('vencer-adicionales', '*/10 * * * *', $$select public.vencer_adicionales()$$);

-- T8 · El taller propone otro horario en vez de cancelar. Si el cliente acepta, no hay penalización.
alter table public.bookings add column if not exists proposed_at timestamptz, add column if not exists proposed_note text, add column if not exists proposed_on timestamptz;

create or replace function public.taller_proponer_horario(p_workshop uuid, p_booking uuid, p_nueva timestamptz, p_nota text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_nueva < now() + interval '2 hours' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_b.workshop_service_id, p_nueva) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  update public.bookings set proposed_at = p_nueva, proposed_note = nullif(btrim(p_nota), ''), proposed_on = now() where id = p_booking;
  perform privado.avisar_cliente(p_booking, 'horario_propuesto', 'El taller te propone otro horario',
    'Propone el ' || privado.fecha_mx(p_nueva) || coalesce('. Motivo: ' || nullif(btrim(p_nota), ''), '') || '. Acéptalo o mantén tu horario desde la cita.');
  return privado.cita_json(p_booking);
end $$;

create or replace function public.responder_propuesta(p_booking uuid, p_actor uuid, p_acepta boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found or not (v_b.customer_profile_id = p_actor or v_b.requested_by = p_actor
          or exists (select 1 from public.company_members m where m.company_id = v_b.company_id and m.profile_id = p_actor and m.active)) then
    raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' or v_b.proposed_at is null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_acepta then
    if not privado.horario_valido(v_b.workshop_service_id, v_b.proposed_at) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
    update public.bookings set rescheduled_from = scheduled_at, scheduled_at = proposed_at, proposed_at = null, proposed_note = null, proposed_on = null where id = p_booking;
    if v_b.company_id is not null then perform privado.encolar_webhook(v_b.company_id, 'booking.rescheduled', privado.cita_json(p_booking)); end if;
  else
    update public.bookings set proposed_at = null, proposed_note = null, proposed_on = null where id = p_booking;
    perform privado.avisar_taller(v_b.workshop_id, 'propuesta_rechazada', p_booking, 'El cliente mantiene su horario',
      'Prefiere el ' || privado.fecha_mx(v_b.scheduled_at) || '. Si no puedes atenderlo, cancela desde la cita.', '/taller/citas/' || p_booking, '{}'::jsonb);
  end if;
  return privado.cita_json(p_booking);
end $$;

-- P7 · Garantía: el taller da una cita a $0; se puede reclamar más de una vez mientras esté vigente.
alter table public.bookings add column if not exists warranty_of uuid references public.bookings(id);
alter table public.warranties add column if not exists claims int not null default 0;

create or replace function public.garantia_particular(p_profile uuid, p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $function$
declare v_w record;
begin
  if not exists (select 1 from public.bookings where id = p_booking and customer_profile_id = p_profile and company_id is null) then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  select * into v_w from public.warranties where booking_id = p_booking for update;
  if not found or v_w.status = 'reclamada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_w.expires_at < now() then raise exception 'garantia_vencida' using errcode = 'P0001'; end if;
  update public.warranties set claimed_at = now(), status = 'reclamada', claims = claims + 1, claim_reason = left(trim(p_reason), 1000) where id = v_w.id;
end $function$;

create or replace function public.reclamar_garantia(p_company uuid, p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $function$
declare v_w record;
begin
  if not exists (select 1 from public.bookings where id = p_booking and company_id = p_company) then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  select * into v_w from public.warranties where booking_id = p_booking for update;
  if not found or v_w.status = 'reclamada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_w.expires_at < now() then raise exception 'garantia_vencida' using errcode = 'P0001'; end if;
  update public.warranties set claimed_at = now(), status = 'reclamada', claims = claims + 1, claim_reason = left(trim(p_reason), 1000) where id = v_w.id;
  perform privado.encolar_webhook(p_company, 'warranty.claimed', privado.cita_json(p_booking) || jsonb_build_object('reason', p_reason));
end $function$;

-- El aviso al taller sale en cada reclamo, no solo en el primero.
create or replace function privado.avisos_garantia() returns trigger language plpgsql security definer set search_path = '' as $$
declare b record;
begin
  if new.status = 'reclamada' and old.status is distinct from 'reclamada' then
    select * into b from public.bookings where id = new.booking_id;
    perform privado.avisar_taller(b.workshop_id, 'garantia_reclamada', b.id, 'Reclamo de garantía · ' || b.work_order,
      'El cliente reporta: ' || left(coalesce(new.claim_reason, ''), 200) || '. Dale una cita de garantía en menos de 72 h desde la orden.', '/taller/citas/' || b.id, '{}'::jsonb);
  end if;
  return new;
end $$;
drop trigger if exists avisos_garantia on public.warranties;
create trigger avisos_garantia after update of status on public.warranties for each row execute function privado.avisos_garantia();

create or replace function public.taller_cita_garantia(p_workshop uuid, p_booking uuid, p_inicio timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_w record; v_id uuid;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  select * into v_w from public.warranties where booking_id = p_booking for update;
  if not found or v_w.status <> 'reclamada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_inicio < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_b.workshop_service_id, p_inicio) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, company_id, requested_by, cost_center_id, scheduled_at, status, approval_status, price, commission_rate, warranty_of, workshop_notes)
  values (v_b.request_id, v_b.workshop_id, v_b.workshop_service_id, v_b.vehicle_id, v_b.customer_profile_id, v_b.company_id, v_b.requested_by, v_b.cost_center_id, p_inicio, 'confirmada', 'no_requiere', 0, 0, p_booking,
          'Cita de garantía de ' || coalesce(v_b.work_order, '') || ': ' || left(coalesce(v_w.claim_reason, ''), 300)) returning id into v_id;
  insert into public.checklist_items (booking_id, position, label) values (v_id, 1, 'Recepción del vehículo'), (v_id, 2, 'Revisión del reclamo'), (v_id, 3, 'Corrección realizada'), (v_id, 4, 'Prueba y control de calidad'), (v_id, 5, 'Listo para entrega');
  update public.warranties set resolution_note = 'Cita de garantía agendada para el ' || privado.fecha_mx(p_inicio) where id = v_w.id;
  perform privado.avisar_cliente(p_booking, 'garantia_cita', 'Tu cita de garantía está lista', 'El taller te espera el ' || privado.fecha_mx(p_inicio) || '. No tiene costo.');
  return v_id;
end $$;

-- Aprobar una cita de garantía no mueve dinero: cierra el reclamo como honrado.
create or replace function public.api_aprobar_cita(p_booking uuid, p_actor text default 'cliente') returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_b record; v_p record; v_wallet uuid; v_com numeric; v_neto numeric; v_desc numeric := 0; v_d record; v_toma numeric;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'terminada' then raise exception 'booking_not_completed' using errcode = 'P0001'; end if;
  if v_b.warranty_of is not null then
    update public.bookings set status = 'aprobada', approved_at = now() where id = p_booking;
    update public.warranties set status = 'honrada', resolution_note = 'Corregido en cita de garantía ' || coalesce(v_b.work_order, '') where booking_id = v_b.warranty_of;
    if v_b.company_id is not null then perform privado.encolar_webhook(v_b.company_id, 'booking.approved', privado.cita_json(p_booking)); end if;
    return privado.cita_json(p_booking);
  end if;
  select * into v_p from public.payments where booking_id = p_booking for update;
  v_com := round(v_p.amount * v_b.commission_rate, 2); v_neto := v_p.amount - v_com;
  for v_d in select * from public.workshop_deductions where workshop_id = v_b.workshop_id and remaining > 0 order by created_at for update loop
    exit when v_neto - v_desc <= 0;
    v_toma := least(v_d.remaining, v_neto - v_desc);
    update public.workshop_deductions set remaining = remaining - v_toma, settled_at = case when remaining - v_toma = 0 then now() end where id = v_d.id;
    v_desc := v_desc + v_toma;
  end loop;
  update public.bookings set status = 'aprobada', approved_at = now() where id = p_booking;
  update public.payments set status = 'liberado', released_at = now() where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail) values (v_p.id, 'liberacion', v_p.amount, p_actor, jsonb_build_object('descuento_penalizaciones', v_desc));
  insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'taller', v_neto - v_desc, 1 - v_b.commission_rate), (v_p.id, 'tallerix', v_com, v_b.commission_rate);
  if v_desc > 0 then insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'tallerix', v_desc, 0); end if;
  insert into public.warranties (booking_id, expires_at) values (p_booking, now() + interval '90 days') on conflict do nothing;
  perform privado.programar_pago(p_booking, v_p.amount, v_com, v_desc);
  if v_p.method = 'cuenta_corriente' then
    select id into v_wallet from public.wallets where company_id = v_b.company_id;
    update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_p.amount where id = v_wallet;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'cargo', v_p.amount, p_booking);
  end if;
  if v_b.company_id is not null then perform privado.encolar_webhook(v_b.company_id, 'booking.approved', privado.cita_json(p_booking)); end if;
  return privado.cita_json(p_booking);
end $function$;

-- P5 · Si el taller cancela con menos de 24 h, el particular recibe 5% de crédito para su próxima cita.
-- Lo paga el taller: taller_cancelar_cita ya le descuenta 10% de su siguiente pago (5% para este crédito, 5% Tallerix).
create table if not exists public.customer_credits (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  source_booking uuid references public.bookings(id),
  used_booking uuid references public.bookings(id),
  reason text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 year'
);
create unique index if not exists credito_origen on public.customer_credits(source_booking) where source_booking is not null;
alter table public.customer_credits enable row level security;
alter table public.payments add column if not exists credit_applied numeric(12,2) not null default 0;

create or replace function privado.credito_por_cancelacion() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancelada' and old.status = 'confirmada' and new.cancelled_by = 'taller' and new.company_id is null
     and new.cancelled_at > new.scheduled_at - interval '24 hours' and new.price > 0 then
    insert into public.customer_credits (profile_id, amount, source_booking, reason)
    values (new.customer_profile_id, round(new.price * 0.05, 2), new.id, 'Descontado al taller por cancelar con menos de 24 h') on conflict do nothing;
    perform privado.avisar_cliente(new.id, 'credito', 'Tienes un crédito de ' || to_char(round(new.price * 0.05, 2), 'FM$999,990.00'),
      'El taller canceló tarde y te compensa. Se descuenta solo en tu próxima cita.');
  end if;
  -- Cita que no se pagó o que se canceló antes de atenderse: el crédito vuelve a estar disponible.
  if new.status = 'cancelada' and old.status is distinct from 'cancelada' then
    update public.customer_credits set used_booking = null where used_booking = new.id;
  end if;
  return new;
end $$;
drop trigger if exists credito_cancelacion on public.bookings;
create trigger credito_cancelacion after update of status on public.bookings for each row execute function privado.credito_por_cancelacion();

-- Aparta el crédito disponible para pagar una cita (deja al menos $10 por cobrar).
create or replace function public.aplicar_credito(p_booking uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_c record; v_total numeric := 0; v_max numeric;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found or v_b.company_id is not null or v_b.status <> 'pendiente_pago' then return 0; end if;
  update public.customer_credits set used_booking = null where used_booking = p_booking;
  v_max := greatest(0, v_b.price - 10);
  for v_c in select * from public.customer_credits where profile_id = v_b.customer_profile_id and used_booking is null and expires_at > now() order by created_at for update loop
    exit when v_total + v_c.amount > v_max;
    update public.customer_credits set used_booking = p_booking where id = v_c.id;
    v_total := v_total + v_c.amount;
  end loop;
  update public.payments set credit_applied = v_total where booking_id = p_booking;
  return v_total;
end $$;

-- La mitad del cargo por cancelación tardía (5%) es del taller: ahora también se programa su transferencia.
create or replace function privado.pago_por_penalizacion() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.target in ('cliente','empresa') and new.status = 'aplicada' and new.amount > 0 then
    perform privado.programar_pago(new.booking_id, round(new.amount / 2, 2), 0, 0);
  end if;
  return new;
end $$;
drop trigger if exists pago_penalizacion on public.penalties;
create trigger pago_penalizacion after insert on public.penalties for each row execute function privado.pago_por_penalizacion();

create or replace function privado.ajustar_pago_no_show() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.bookings where id = new.booking_id and status in ('no_show','cancelada')) then
    new.subtotal := new.gross; new.iva := 0; new.isr_withheld := 0; new.iva_withheld := 0; new.net := new.gross - new.commission - new.deductions;
  end if;
  return new;
end $$;

-- Cancelaciones tardías ya registradas: su 5% al taller.
do $$ declare r record; begin
  for r in select pe.booking_id, pe.amount from public.penalties pe join public.bookings b on b.id = pe.booking_id
           where pe.target in ('cliente','empresa') and pe.status = 'aplicada' and b.status in ('cancelada','no_show')
             and not exists (select 1 from public.workshop_payouts x where x.booking_id = pe.booking_id) loop
    perform privado.programar_pago(r.booking_id, round(r.amount / 2, 2), 0, 0);
  end loop;
end $$;

-- P10 · El taller puede perdonar el cargo por cancelación tardía o por no llegar (emergencias).
create or replace function public.taller_perdonar_cargo(p_workshop uuid, p_booking uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_pe record; v_p record; v_w uuid;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  select * into v_pe from public.penalties where booking_id = p_booking and target in ('cliente','empresa') and status = 'aplicada' for update;
  if not found then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if exists (select 1 from public.workshop_payouts where booking_id = p_booking and status = 'pagado') then raise exception 'ya_pagado' using errcode = 'P0001'; end if;
  update public.penalties set status = 'anulada' where id = v_pe.id;
  delete from public.workshop_payouts where booking_id = p_booking and status <> 'pagado';
  select * into v_p from public.payments where booking_id = p_booking;
  update public.payments set status = 'reembolsado' where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail) values (v_p.id, 'reembolso', v_pe.amount, 'taller:' || p_workshop, jsonb_build_object('motivo', 'cargo_perdonado'));
  if v_b.company_id is not null and v_p.method = 'cuenta_corriente' then
    select id into v_w from public.wallets where company_id = v_b.company_id for update;
    update public.wallets set balance = balance + v_pe.amount where id = v_w;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_w, 'devolucion', v_pe.amount, p_booking);
  end if;
  perform privado.avisar_cliente(p_booking, 'cargo_perdonado', 'El taller perdonó tu cargo', 'Te devolvemos ' || to_char(v_pe.amount, 'FM$999,990.00') || '. Llega en unos días a tu forma de pago.');
  return v_pe.amount;
end $$;

-- E5 · Invitación del conductor: 7 días en vez de 24 h (y las que siguen pendientes se extienden).
create or replace function public.crear_invitacion(p_company uuid, p_admin uuid, p_email text, p_nombre text, p_rol text)
returns text language plpgsql security definer set search_path to '' as $function$
declare v_token text;
begin
  if not exists (select 1 from public.company_members where company_id = p_company and profile_id = p_admin and member_role = 'admin' and active) then
    raise exception 'sin_permiso' using errcode = 'P0001';
  end if;
  if p_rol not in ('admin','conductor') then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  v_token := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.company_invites (company_id, email, member_role, invited_by, token, expires_at, full_name)
  values (p_company, lower(btrim(p_email)), p_rol, p_admin, v_token, now() + interval '7 days', nullif(btrim(p_nombre), ''));
  return v_token;
end $function$;
update public.company_invites set expires_at = created_at + interval '7 days' where accepted_at is null and revoked_at is null and expires_at < created_at + interval '7 days';

-- E4 · Factura del taller (XML y PDF) en cada orden de empresa. El pago al taller se programa al subirla.
create table if not exists public.booking_invoices (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id),
  workshop_id uuid not null references public.workshops(id),
  xml_path text not null,
  pdf_path text,
  cfdi_uuid text,
  total numeric(12,2),
  receptor_rfc text,
  uploaded_by uuid,
  uploaded_at timestamptz not null default now()
);
alter table public.booking_invoices enable row level security;
alter table public.workshop_payouts drop constraint if exists workshop_payouts_status_check;
alter table public.workshop_payouts add constraint workshop_payouts_status_check check (status in ('programado','sin_cuenta','sin_factura','en_proceso','pagado','fallido'));

create or replace function privado.programar_pago(p_booking uuid, p_bruto numeric, p_comision numeric, p_desc numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_w record; v_r record; v_sub numeric; v_iva numeric; v_isr numeric; v_ivr numeric; v_cta uuid; v_id uuid; v_tipo text; v_estado text;
begin
  select * into v_b from public.bookings where id = p_booking;
  select * into v_w from public.workshops where id = v_b.workshop_id;
  v_tipo := privado.tipo_persona(v_w.rfc);
  select * into v_r from public.retention_rates where person_type = v_tipo;
  v_sub := round(p_bruto / 1.16, 2); v_iva := p_bruto - v_sub;
  v_isr := round(v_sub * coalesce(v_r.isr_rate, 0), 2); v_ivr := round(v_sub * coalesce(v_r.iva_rate, 0), 2);
  select id into v_cta from public.workshop_bank_accounts where workshop_id = v_b.workshop_id and status = 'verificada' order by verified_at desc limit 1;
  v_estado := case
    when v_b.company_id is not null and v_b.status = 'aprobada' and not exists (select 1 from public.booking_invoices where booking_id = p_booking) then 'sin_factura'
    when v_cta is null then 'sin_cuenta' else 'programado' end;
  insert into public.workshop_payouts (workshop_id, booking_id, gross, subtotal, iva, commission, isr_withheld, iva_withheld, deductions, net, person_type, scheduled_for, status, bank_account_id)
  values (v_b.workshop_id, p_booking, p_bruto, v_sub, v_iva, p_comision, v_isr, v_ivr, p_desc, greatest(0, p_bruto - p_comision - v_isr - v_ivr - p_desc), v_tipo,
          privado.dias_habiles((now() at time zone 'America/Mexico_City')::date, 2), v_estado, v_cta)
  on conflict (booking_id) do nothing returning id into v_id;
  return v_id;
end $$;

create or replace function privado.factura_subida() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_cta uuid;
begin
  select id into v_cta from public.workshop_bank_accounts where workshop_id = new.workshop_id and status = 'verificada' order by verified_at desc limit 1;
  update public.workshop_payouts set status = case when v_cta is null then 'sin_cuenta' else 'programado' end, bank_account_id = v_cta,
    scheduled_for = greatest(scheduled_for, privado.dias_habiles((now() at time zone 'America/Mexico_City')::date, 1))
    where booking_id = new.booking_id and status = 'sin_factura';
  return new;
end $$;
drop trigger if exists factura_subida on public.booking_invoices;
create trigger factura_subida after insert on public.booking_invoices for each row execute function privado.factura_subida();

-- Aviso al taller: falta la factura de una orden de empresa aprobada.
create or replace function privado.aviso_factura() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'sin_factura' then
    perform privado.avisar_taller(new.workshop_id, 'factura_pendiente', new.booking_id, 'Sube la factura para cobrar',
      'La empresa necesita tu CFDI (XML y PDF) de esta orden. En cuanto lo subas, programamos tu transferencia.', '/taller/citas/' || new.booking_id, '{}'::jsonb);
  end if;
  return new;
end $$;
drop trigger if exists aviso_factura on public.workshop_payouts;
create trigger aviso_factura after insert on public.workshop_payouts for each row execute function privado.aviso_factura();

-- E10 · Saldo bajo: cuando lo disponible no alcanza para un servicio promedio de la flota (un aviso cada 3 días).
create or replace function privado.aviso_saldo_bajo() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_prom numeric; v_disp numeric;
begin
  v_disp := new.balance - new.frozen;
  select coalesce(avg(price), 1500) into v_prom from public.bookings where company_id = new.company_id and price > 0 and created_at > now() - interval '90 days';
  if v_disp < v_prom and (old.balance - old.frozen) >= v_prom
     and not exists (select 1 from public.avisos a join public.company_members m on m.profile_id = a.profile_id and m.company_id = new.company_id
                     where a.evento = 'saldo_bajo' and a.created_at > now() - interval '3 days') then
    insert into public.avisos (profile_id, rol, evento, titulo, cuerpo, link, params)
    select m.profile_id, 'empresa', 'saldo_bajo', 'Tu saldo está bajo',
      'Te quedan ' || to_char(v_disp, 'FM$999,999,990.00') || ' disponibles; un servicio promedio de tu flota cuesta ' || to_char(v_prom, 'FM$999,999,990.00') || '. Recarga para que tus conductores puedan agendar.',
      '/flota/cuenta', jsonb_build_object('disponible', v_disp)
    from public.company_members m where m.company_id = new.company_id and m.member_role = 'admin' and m.active;
  end if;
  return new;
end $$;
drop trigger if exists aviso_saldo_bajo on public.wallets;
create trigger aviso_saldo_bajo after update of balance, frozen on public.wallets for each row execute function privado.aviso_saldo_bajo();

-- P8 · Recepción obligatoria (2 fotos "antes", kilometraje y gasolina) antes de terminar.
alter table public.bookings add column if not exists reception_km int, add column if not exists reception_fuel text;
create or replace function public.taller_terminar(p_workshop uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_b record; v_fotos int;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'en_proceso' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if exists (select 1 from public.booking_extras where booking_id = p_booking and status in ('propuesto', 'por_pagar')) then
    raise exception 'extra_pendiente' using errcode = 'P0001';
  end if;
  if v_b.reception_km is null or v_b.reception_fuel is null or (select count(*) from public.evidence where booking_id = p_booking and kind = 'antes') < 2 then
    raise exception 'recepcion_requerida' using errcode = 'P0001';
  end if;
  select count(*) into v_fotos from public.evidence where booking_id = p_booking and kind = 'despues' and coalesce(ai_validated, true);
  if v_fotos < 2 then raise exception 'evidence_required' using errcode = 'P0001'; end if;
  update public.bookings set status = 'terminada', completed_at = now(), approval_deadline = now() + interval '24 hours' where id = p_booking;
  update public.checklist_items set done_at = coalesce(done_at, now()) where booking_id = p_booking;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.completed', privado.cita_json(p_booking));
  end if;
  return privado.cita_json(p_booking);
end $function$;


-- E7 · Aprobación por monto y límites por cita y por conductor.
create or replace function public.api_crear_cita(p_company uuid, p_vehicle uuid, p_workshop_service uuid, p_scheduled_at timestamptz, p_external_ref text default null, p_cost_center uuid default null, p_requested_by uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_ws record; v_wallet record; v_req uuid; v_booking uuid; v_payment uuid; v_rate numeric; v_rol text; v_aprobar boolean; v_precio numeric; v_reglas jsonb; v_req_ap boolean; v_mes numeric;
begin
  if not exists (select 1 from public.vehicles where id = p_vehicle and company_id = p_company and archived_at is null) then raise exception 'vehicle_not_found' using errcode = 'P0002'; end if;
  select ws.*, w.status as w_status into v_ws from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id where ws.id = p_workshop_service and ws.active;
  if not found or v_ws.w_status <> 'activo' then raise exception 'service_unavailable' using errcode = 'P0002'; end if;
  if p_scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_ws.id, p_scheduled_at) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  v_precio := privado.precio_cita(v_ws.id, p_vehicle);
  select member_role into v_rol from public.company_members where company_id = p_company and profile_id = p_requested_by and active;
  select requires_approval, coalesce(business_rules, '{}'::jsonb) into v_req_ap, v_reglas from public.companies where id = p_company;
  select coalesce(sum(price), 0) into v_mes from public.bookings where company_id = p_company and requested_by = p_requested_by and status <> 'cancelada'
    and scheduled_at >= date_trunc('month', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
  -- E7 · Solo se pide aprobación arriba del monto que fijó la empresa, o si rebasa el límite por cita o el mensual del conductor.
  v_aprobar := coalesce(v_rol, 'admin') <> 'admin' and (
       (v_req_ap and (nullif(v_reglas->>'aprobar_desde', '') is null or v_precio >= (v_reglas->>'aprobar_desde')::numeric))
    or (nullif(v_reglas->>'limite_por_cita', '') is not null and v_precio > (v_reglas->>'limite_por_cita')::numeric)
    or (nullif(v_reglas->>'limite_mensual_conductor', '') is not null and v_mes + v_precio > (v_reglas->>'limite_mensual_conductor')::numeric));
  v_rate := privado.comision_taller(v_ws.workshop_id);
  insert into public.service_requests (requester_profile_id, company_id, vehicle_id, input_type, catalog_id, status) values (p_requested_by, p_company, p_vehicle, 'catalogo', v_ws.catalog_id, 'reservada') returning id into v_req;
  if v_aprobar then
    -- El horario queda apartado mientras el gestor decide (hasta 48 h o 30 min antes de la cita).
    insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, company_id, requested_by, cost_center_id, scheduled_at, slot_hold_until, status, approval_status, price, commission_rate, external_ref)
    values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_requested_by, p_company, p_requested_by, p_cost_center, p_scheduled_at,
            least(p_scheduled_at - interval '30 minutes', now() + interval '48 hours'), 'pendiente_pago', 'pendiente', v_precio, v_rate, p_external_ref) returning id into v_booking;
    insert into public.payments (booking_id, amount, method, provider, status) values (v_booking, v_precio, 'cuenta_corriente', 'tallerix_cce', 'pendiente');
  else
    select * into v_wallet from public.wallets where company_id = p_company for update;
    if not found or v_wallet.balance - v_wallet.frozen < v_precio then raise exception 'insufficient_funds' using errcode = 'P0001'; end if;
    insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, company_id, requested_by, cost_center_id, scheduled_at, status, approval_status, approved_by, approval_at, price, commission_rate, external_ref)
    values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_requested_by, p_company, p_requested_by, p_cost_center, p_scheduled_at, 'confirmada', case when v_rol is null then 'no_requiere' else 'aprobada' end, p_requested_by, now(), v_precio, v_rate, p_external_ref) returning id into v_booking;
    insert into public.payments (booking_id, amount, method, provider, status, held_at) values (v_booking, v_precio, 'cuenta_corriente', 'tallerix_cce', 'retenido', now()) returning id into v_payment;
    insert into public.escrow_events (payment_id, type, amount, actor) values (v_payment, 'retencion', v_precio, 'sistema');
    update public.wallets set frozen = frozen + v_precio where id = v_wallet.id;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet.id, 'congelado', v_precio, v_booking);
    perform privado.encolar_webhook(p_company, 'booking.confirmed', privado.cita_json(v_booking));
  end if;
  insert into public.checklist_items (booking_id, position, label) values (v_booking, 1, 'Recepción del vehículo'), (v_booking, 2, 'Diagnóstico confirmado'), (v_booking, 3, 'Trabajo realizado'), (v_booking, 4, 'Prueba y control de calidad'), (v_booking, 5, 'Listo para entrega');
  return privado.cita_json(v_booking);
end $function$;

-- P2 · Link de pago para que pague otra persona (sin cuenta) y copia de avisos a otro correo.
alter table public.bookings add column if not exists pay_token text;
create unique index if not exists bookings_pay_token on public.bookings(pay_token) where pay_token is not null;
alter table public.profiles add column if not exists notify_cc text;

-- R1 · PIN e identificación del trasladista externo.
alter table public.vehicle_transfers add column if not exists pin text, add column if not exists id_photo text;
update public.vehicle_transfers set pin = lpad((floor(random() * 9000) + 1000)::int::text, 4, '0') where mode = 'externo' and pin is null and status not in ('entregado','cancelado');

-- Validación de facturas contra el SAT (consulta pública de CFDI).
alter table public.booking_invoices add column if not exists emisor_rfc text, add column if not exists sat_status text, add column if not exists sat_checked_at timestamptz;
