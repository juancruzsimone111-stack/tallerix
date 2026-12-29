-- 1) Cuenta bancaria del taller y pagos programados (dispersión SPEI) con IVA y retenciones de plataforma.
-- 2) Garantía legal de 90 días. 3) "El cliente no llegó". 4) Reserva del horario mientras el gestor aprueba.

alter table public.bookings drop constraint if exists bookings_approval_status_check;
alter table public.bookings add constraint bookings_approval_status_check check (approval_status = any (array['no_requiere','pendiente','aprobada','rechazada','vencida']));
alter table public.bookings drop constraint if exists bookings_cancelled_by_check;
alter table public.bookings add constraint bookings_cancelled_by_check check (cancelled_by = any (array['cliente','empresa','taller','sistema','tallerix','no_llego']));

-- ===== Cuenta para recibir pagos =====
create table if not exists public.workshop_bank_accounts (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  holder_name text not null,
  rfc text not null,
  clabe text not null check (clabe ~ '^\d{18}$'),
  bank_name text,
  proof_path text,
  status text not null default 'pendiente' check (status in ('pendiente','verificada','rechazada','reemplazada')),
  review_note text,
  created_by uuid,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  verified_by uuid
);
create index if not exists wba_ws on public.workshop_bank_accounts(workshop_id, status);
alter table public.workshop_bank_accounts enable row level security;

-- Tasas de retención de plataformas digitales (art. 113-A LISR y 18-J LIVA). Editables; "confirmada" = validada por el contador.
create table if not exists public.retention_rates (
  person_type text primary key check (person_type in ('fisica','moral')),
  isr_rate numeric(6,4) not null,
  iva_rate numeric(6,4) not null,
  confirmed boolean not null default false,
  note text,
  updated_at timestamptz not null default now()
);
insert into public.retention_rates (person_type, isr_rate, iva_rate, confirmed, note) values
  ('fisica', 0.025, 0.08, false, 'ISR 2.5% sobre ingresos sin IVA (2026) e IVA 8% (mitad del IVA cobrado). Por confirmar con el contador.'),
  ('moral', 0.0, 0.0, false, 'Desde 2026 también aplica retención a personas morales: tasa por confirmar con el contador.')
on conflict (person_type) do nothing;
alter table public.retention_rates enable row level security;

create table if not exists public.workshop_payouts (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id),
  booking_id uuid not null unique references public.bookings(id),
  gross numeric(12,2) not null,          -- lo que pagó el cliente, IVA incluido
  subtotal numeric(12,2) not null,       -- sin IVA
  iva numeric(12,2) not null,            -- IVA que factura el taller
  commission numeric(12,2) not null,     -- comisión Tallerix (IVA incluido)
  isr_withheld numeric(12,2) not null default 0,
  iva_withheld numeric(12,2) not null default 0,
  deductions numeric(12,2) not null default 0,
  net numeric(12,2) not null,            -- lo que se transfiere
  person_type text,
  scheduled_for date not null,
  status text not null default 'programado' check (status in ('programado','sin_cuenta','en_proceso','pagado','fallido')),
  bank_account_id uuid references public.workshop_bank_accounts(id),
  tracking_key text,                     -- clave de rastreo SPEI
  paid_at timestamptz,
  paid_by uuid,
  batch text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists wp_estado on public.workshop_payouts(status, scheduled_for);
create index if not exists wp_ws on public.workshop_payouts(workshop_id, created_at desc);
alter table public.workshop_payouts enable row level security;

create or replace function privado.dias_habiles(p_desde date, p_n int) returns date language plpgsql immutable set search_path = '' as $$
declare d date := p_desde; k int := 0;
begin
  while k < p_n loop d := d + 1; if extract(isodow from d) < 6 then k := k + 1; end if; end loop;
  return d;
end $$;

create or replace function privado.tipo_persona(p_rfc text) returns text language sql immutable set search_path = '' as $$
  select case when length(btrim(coalesce(p_rfc, ''))) = 12 then 'moral' else 'fisica' end
$$;

-- Programa el pago al taller de una cita aprobada. p_bruto = lo que se libera (IVA incluido).
create or replace function privado.programar_pago(p_booking uuid, p_bruto numeric, p_comision numeric, p_desc numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_w record; v_r record; v_sub numeric; v_iva numeric; v_isr numeric; v_ivr numeric; v_cta uuid; v_id uuid; v_tipo text;
begin
  select * into v_b from public.bookings where id = p_booking;
  select * into v_w from public.workshops where id = v_b.workshop_id;
  v_tipo := privado.tipo_persona(v_w.rfc);
  select * into v_r from public.retention_rates where person_type = v_tipo;
  v_sub := round(p_bruto / 1.16, 2); v_iva := p_bruto - v_sub;
  v_isr := round(v_sub * coalesce(v_r.isr_rate, 0), 2); v_ivr := round(v_sub * coalesce(v_r.iva_rate, 0), 2);
  select id into v_cta from public.workshop_bank_accounts where workshop_id = v_b.workshop_id and status = 'verificada' order by verified_at desc limit 1;
  insert into public.workshop_payouts (workshop_id, booking_id, gross, subtotal, iva, commission, isr_withheld, iva_withheld, deductions, net, person_type, scheduled_for, status, bank_account_id)
  values (v_b.workshop_id, p_booking, p_bruto, v_sub, v_iva, p_comision, v_isr, v_ivr, p_desc, greatest(0, p_bruto - p_comision - v_isr - v_ivr - p_desc), v_tipo,
          privado.dias_habiles((now() at time zone 'America/Mexico_City')::date, 2), case when v_cta is null then 'sin_cuenta' else 'programado' end, v_cta)
  on conflict (booking_id) do nothing returning id into v_id;
  return v_id;
end $$;

-- Al verificar una cuenta, los pagos que esperaban cuenta pasan a programados.
create or replace function public.verificar_cuenta_banco(p_cuenta uuid, p_admin uuid, p_ok boolean, p_nota text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  select * into v from public.workshop_bank_accounts where id = p_cuenta for update;
  if not found or v.status <> 'pendiente' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if not p_ok then
    update public.workshop_bank_accounts set status = 'rechazada', review_note = p_nota, verified_by = p_admin, verified_at = now() where id = p_cuenta; return;
  end if;
  update public.workshop_bank_accounts set status = 'reemplazada' where workshop_id = v.workshop_id and status = 'verificada';
  update public.workshop_bank_accounts set status = 'verificada', review_note = p_nota, verified_by = p_admin, verified_at = now() where id = p_cuenta;
  update public.workshop_payouts set status = 'programado', bank_account_id = p_cuenta,
    scheduled_for = greatest(scheduled_for, privado.dias_habiles((now() at time zone 'America/Mexico_City')::date, 1))
    where workshop_id = v.workshop_id and status in ('sin_cuenta','programado','fallido');
end $$;

-- ===== Aprobación: garantía de 90 días y pago programado =====
create or replace function public.api_aprobar_cita(p_booking uuid, p_actor text default 'cliente') returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_b record; v_p record; v_wallet uuid; v_com numeric; v_neto numeric; v_desc numeric := 0; v_d record; v_toma numeric;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'terminada' then raise exception 'booking_not_completed' using errcode = 'P0001'; end if;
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

-- Disputa: la resolución parcial también programa el pago y da 90 días de garantía.
create or replace function public.resolver_disputa(p_booking uuid, p_admin uuid, p_decision text, p_refund numeric default 0, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_b record; v_p record; v_w uuid; v_d uuid; v_rest numeric; v_com numeric;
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
    update public.bookings set status = 'cancelada', cancelled_by = 'tallerix', cancelled_at = now(), cancel_reason = 'Disputa resuelta a favor del cliente' || coalesce(': ' || nullif(btrim(p_note), ''), '') where id = p_booking;
    update public.payments set status = 'reembolsado' where id = v_p.id;
    insert into public.escrow_events (payment_id, type, amount, actor, detail) values (v_p.id, 'disputa_resuelta', v_p.amount, 'admin:' || p_admin, jsonb_build_object('decision', 'cliente', 'reembolso', v_p.amount, 'motivo', p_note));
    if v_p.method = 'cuenta_corriente' and v_b.company_id is not null then
      select id into v_w from public.wallets where company_id = v_b.company_id for update;
      update public.wallets set frozen = frozen - v_p.amount where id = v_w;
      insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_w, 'devolucion', v_p.amount, p_booking);
    end if;
  else
    if p_refund <= 0 or p_refund >= v_p.amount then raise exception 'monto_invalido' using errcode = 'P0001'; end if;
    v_rest := v_p.amount - p_refund; v_com := v_rest - round(v_rest * (1 - v_b.commission_rate), 2);
    update public.bookings set status = 'aprobada', approved_at = now() where id = p_booking;
    update public.payments set status = 'reembolso_parcial', released_at = now() where id = v_p.id;
    insert into public.escrow_events (payment_id, type, amount, actor, detail) values (v_p.id, 'disputa_resuelta', v_p.amount, 'admin:' || p_admin, jsonb_build_object('decision', 'parcial', 'reembolso', p_refund, 'liberado', v_rest, 'motivo', p_note));
    insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'taller', v_rest - v_com, 1 - v_b.commission_rate), (v_p.id, 'tallerix', v_com, v_b.commission_rate);
    insert into public.warranties (booking_id, expires_at) values (p_booking, now() + interval '90 days') on conflict do nothing;
    perform privado.programar_pago(p_booking, v_rest, v_com, 0);
    if v_p.method = 'cuenta_corriente' and v_b.company_id is not null then
      select id into v_w from public.wallets where company_id = v_b.company_id for update;
      update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_rest where id = v_w;
      insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_w, 'descongelado', v_p.amount, p_booking), (v_w, 'cargo', v_rest, p_booking);
    end if;
  end if;
  update public.disputes set status = case p_decision when 'cliente' then 'resuelta_cliente' when 'taller' then 'resuelta_taller' else 'resuelta_parcial' end::public.estado_disputa,
    resolved_at = now(), resolution = jsonb_build_object('decision', p_decision, 'reembolso', p_refund, 'nota', p_note, 'admin', p_admin) where id = v_d;
  if v_b.company_id is not null then perform privado.encolar_webhook(v_b.company_id, 'dispute.resolved', privado.cita_json(p_booking) || jsonb_build_object('decision', p_decision, 'refund', p_refund, 'reason', p_note)); end if;
  return privado.cita_json(p_booking) || jsonb_build_object('decision', p_decision);
end $function$;

-- Garantías vigentes pasan a 90 días desde la aprobación.
update public.warranties w set expires_at = b.approved_at + interval '90 days'
from public.bookings b where b.id = w.booking_id and w.claimed_at is null and b.approved_at is not null and w.expires_at < b.approved_at + interval '90 days';

-- Pagos de citas ya aprobadas antes de este cambio (para que el taller las vea en Cobros).
do $$ declare r record; begin
  for r in select b.id, p.amount, b.commission_rate from public.bookings b join public.payments p on p.booking_id = b.id
           where b.status = 'aprobada' and p.status in ('liberado','reembolso_parcial') and not exists (select 1 from public.workshop_payouts x where x.booking_id = b.id) loop
    perform privado.programar_pago(r.id, r.amount, round(r.amount * r.commission_rate, 2), 0);
  end loop;
end $$;

-- ===== Precio por auto al crear la cita y reserva mientras el gestor aprueba =====
create or replace function public.crear_cita_particular(p_profile uuid, p_vehicle uuid, p_workshop_service uuid, p_scheduled_at timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_ws record; v_req uuid; v_b uuid; v_rate numeric; v_precio numeric;
begin
  if not exists (select 1 from public.vehicles where id = p_vehicle and owner_profile_id = p_profile and company_id is null and archived_at is null) then raise exception 'vehicle_not_found' using errcode = 'P0002'; end if;
  select ws.*, w.status as w_status into v_ws from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id where ws.id = p_workshop_service and ws.active;
  if not found or v_ws.w_status <> 'activo' then raise exception 'service_unavailable' using errcode = 'P0002'; end if;
  if p_scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_ws.id, p_scheduled_at) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  v_precio := privado.precio_cita(v_ws.id, p_vehicle);
  v_rate := privado.comision_taller(v_ws.workshop_id);
  insert into public.service_requests (requester_profile_id, vehicle_id, input_type, catalog_id, status) values (p_profile, p_vehicle, 'catalogo', v_ws.catalog_id, 'reservada') returning id into v_req;
  insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, requested_by, scheduled_at, slot_hold_until, status, price, commission_rate)
  values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_profile, p_profile, p_scheduled_at, now() + interval '15 minutes', 'pendiente_pago', v_precio, v_rate) returning id into v_b;
  insert into public.payments (booking_id, amount, method, provider, status) values (v_b, v_precio, 'tarjeta', 'stripe', 'pendiente');
  insert into public.checklist_items (booking_id, position, label) values (v_b, 1, 'Recepción del vehículo'), (v_b, 2, 'Diagnóstico confirmado'), (v_b, 3, 'Trabajo realizado'), (v_b, 4, 'Prueba y control de calidad'), (v_b, 5, 'Listo para entrega');
  return privado.cita_json(v_b);
end $function$;

create or replace function public.api_crear_cita(p_company uuid, p_vehicle uuid, p_workshop_service uuid, p_scheduled_at timestamptz, p_external_ref text default null, p_cost_center uuid default null, p_requested_by uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_ws record; v_wallet record; v_req uuid; v_booking uuid; v_payment uuid; v_rate numeric; v_rol text; v_aprobar boolean; v_precio numeric;
begin
  if not exists (select 1 from public.vehicles where id = p_vehicle and company_id = p_company and archived_at is null) then raise exception 'vehicle_not_found' using errcode = 'P0002'; end if;
  select ws.*, w.status as w_status into v_ws from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id where ws.id = p_workshop_service and ws.active;
  if not found or v_ws.w_status <> 'activo' then raise exception 'service_unavailable' using errcode = 'P0002'; end if;
  if p_scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_ws.id, p_scheduled_at) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  v_precio := privado.precio_cita(v_ws.id, p_vehicle);
  select member_role into v_rol from public.company_members where company_id = p_company and profile_id = p_requested_by and active;
  v_aprobar := coalesce(v_rol, 'admin') <> 'admin' and (select requires_approval from public.companies where id = p_company);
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

create or replace function public.empresa_resolver_cita(p_company uuid, p_admin uuid, p_booking uuid, p_aprobar boolean, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_b record; v_wallet record; v_p uuid; v_dur int; v_cupos int;
begin
  if not exists (select 1 from public.company_members where company_id = p_company and profile_id = p_admin and member_role = 'admin' and active) then raise exception 'sin_permiso' using errcode = 'P0001'; end if;
  select * into v_b from public.bookings where id = p_booking and company_id = p_company for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.approval_status <> 'pendiente' or v_b.status <> 'pendiente_pago' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if not p_aprobar then
    update public.bookings set approval_status = 'rechazada', approved_by = p_admin, approval_at = now(), approval_note = p_nota, status = 'cancelada', cancelled_by = 'empresa', cancelled_at = now(), slot_hold_until = null,
      cancel_reason = coalesce('Rechazada por el gestor: ' || nullif(btrim(p_nota), ''), 'Rechazada por el gestor de flota') where id = p_booking;
    update public.payments set status = 'fallido' where booking_id = p_booking;
    return privado.cita_json(p_booking);
  end if;
  if v_b.scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  -- Si el apartado ya venció, se revisa que el horario siga libre (sin contar esta cita).
  if v_b.slot_hold_until is null or v_b.slot_hold_until < now() then
    select duration_min into v_dur from public.workshop_services where id = v_b.workshop_service_id;
    select coalesce(max(parallel_slots), 1) into v_cupos from public.schedules where workshop_id = v_b.workshop_id;
    if privado.ocupados(v_b.workshop_id, v_b.scheduled_at, v_b.scheduled_at + make_interval(mins => v_dur)) >= v_cupos then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  end if;
  select * into v_wallet from public.wallets where company_id = p_company for update;
  if not found or v_wallet.balance - v_wallet.frozen < v_b.price then raise exception 'insufficient_funds' using errcode = 'P0001'; end if;
  update public.bookings set status = 'confirmada', approval_status = 'aprobada', approved_by = p_admin, approval_at = now(), approval_note = p_nota, slot_hold_until = null where id = p_booking;
  update public.payments set status = 'retenido', held_at = now() where booking_id = p_booking returning id into v_p;
  insert into public.escrow_events (payment_id, type, amount, actor) values (v_p, 'retencion', v_b.price, 'empresa:' || p_admin);
  update public.wallets set frozen = frozen + v_b.price where id = v_wallet.id;
  insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet.id, 'congelado', v_b.price, p_booking);
  perform privado.encolar_webhook(p_company, 'booking.confirmed', privado.cita_json(p_booking));
  return privado.cita_json(p_booking);
end $function$;

-- Apartados vencidos: pago no completado o solicitud que el gestor no aprobó a tiempo.
create or replace function public.expirar_apartados() returns integer language plpgsql security definer set search_path = '' as $function$
declare n int;
begin
  with x as (
    update public.bookings set status = 'cancelada', cancelled_by = 'sistema', cancelled_at = now(),
      approval_status = case when approval_status = 'pendiente' then 'vencida' else approval_status end,
      cancel_reason = case when approval_status = 'pendiente' then 'El gestor no aprobó la solicitud a tiempo' else 'No se completó el pago a tiempo' end
    where status = 'pendiente_pago' and slot_hold_until < now() - interval '5 minutes' returning id
  ), y as (update public.payments set status = 'fallido' where booking_id in (select id from x) and status = 'pendiente' returning 1)
  select count(*) into n from x;
  return n;
end $function$;

-- Solicitudes viejas por aprobar que quedaron sin apartado: se apartan hasta 48 h desde hoy.
update public.bookings set slot_hold_until = least(scheduled_at - interval '30 minutes', now() + interval '48 hours')
where status = 'pendiente_pago' and approval_status = 'pendiente' and slot_hold_until is null;

-- ===== El cliente no llegó =====
create or replace function public.taller_no_llego(p_workshop uuid, p_booking uuid, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_b record; v_p record; v_w uuid; v_pen numeric; v_mitad numeric;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if now() < v_b.scheduled_at + interval '30 minutes' then raise exception 'no_show_temprano' using errcode = 'P0001'; end if;
  v_pen := round(v_b.price * 0.10, 2); v_mitad := round(v_pen / 2, 2);
  select * into v_p from public.payments where booking_id = p_booking for update;
  update public.bookings set status = 'no_show', cancelled_by = 'no_llego', cancelled_at = now(),
    cancel_reason = 'El cliente no llegó' || coalesce(': ' || nullif(btrim(p_nota), ''), '') where id = p_booking;
  update public.payments set status = 'reembolso_parcial' where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail) values (v_p.id, 'reembolso_parcial', v_p.amount - v_pen, 'taller:' || p_workshop,
    jsonb_build_object('motivo', 'no_llego', 'nota', p_nota, 'cargo', v_pen));
  insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'taller', v_mitad, 0.05), (v_p.id, 'tallerix', v_pen - v_mitad, 0.05);
  insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, case when v_b.company_id is null then 'cliente' else 'empresa' end::public.objetivo_penal, coalesce(v_b.company_id, v_b.customer_profile_id), 'No llegó a su cita (10%: 5% taller, 5% Tallerix)', v_pen);
  perform privado.programar_pago(p_booking, v_mitad, 0, 0);
  if v_p.method = 'cuenta_corriente' and v_b.company_id is not null then
    select id into v_w from public.wallets where company_id = v_b.company_id for update;
    update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_pen where id = v_w;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_w, 'descongelado', v_p.amount, p_booking), (v_w, 'cargo', v_pen, p_booking);
    perform privado.encolar_webhook(v_b.company_id, 'booking.no_show', privado.cita_json(p_booking) || jsonb_build_object('penalty', v_pen));
  end if;
  return privado.cita_json(p_booking) || jsonb_build_object('penalty', v_pen);
end $function$;

-- El cargo por no llegar no lleva retenciones de servicio (no hubo servicio): se paga completo al taller.
create or replace function privado.ajustar_pago_no_show() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.bookings where id = new.booking_id and status = 'no_show') then
    new.subtotal := new.gross; new.iva := 0; new.isr_withheld := 0; new.iva_withheld := 0; new.net := new.gross - new.commission - new.deductions;
  end if;
  return new;
end $$;
drop trigger if exists pago_no_show on public.workshop_payouts;
create trigger pago_no_show before insert on public.workshop_payouts for each row execute function privado.ajustar_pago_no_show();

-- Citas confirmadas sin llegada registrada 24 h después: no se tocan solas; aparecen en el panel de Tallerix para revisarlas.

update public.help_articles set body = replace(replace(body, '15 días', '90 días'), 'quince días', 'noventa días') where body ilike '%15 días%' or body ilike '%quince días%';
update public.help_articles set title = replace(title, '15 días', '90 días') where title ilike '%15 días%';
