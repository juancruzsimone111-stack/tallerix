-- Back office: recargas de cuenta corriente, invitaciones, conductores, reseñas, garantías,
-- resolución de disputas e indicadores para los tableros de flota y taller.

-- 1) Recargas de saldo (transferencia SPEI con referencia; Tallerix confirma la recepción)
create table if not exists public.wallet_topups (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies(id),
  amount        numeric(14,2) not null check (amount >= 500 and amount <= 5000000),
  method        text not null default 'spei' check (method in ('spei')),
  reference     text not null unique,
  status        text not null default 'pendiente' check (status in ('pendiente','acreditada','rechazada','cancelada')),
  requested_by  uuid references public.profiles(id),
  resolved_by   uuid references public.profiles(id),
  resolved_at   timestamptz,
  note          text,
  created_at    timestamptz not null default now()
);
create index if not exists wallet_topups_empresa on public.wallet_topups (company_id, created_at desc);
alter table public.wallet_topups enable row level security;

create or replace function public.solicitar_recarga(p_company uuid, p_amount numeric, p_profile uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ref text; v_id uuid;
begin
  if p_amount < 500 or p_amount > 5000000 then raise exception 'monto_invalido' using errcode = 'P0001'; end if;
  if (select count(*) from public.wallet_topups where company_id = p_company and status = 'pendiente') >= 5 then
    raise exception 'demasiadas_pendientes' using errcode = 'P0001';
  end if;
  loop
    v_ref := 'TLX' || upper(substr(md5(gen_random_uuid()::text), 1, 7));
    exit when not exists (select 1 from public.wallet_topups where reference = v_ref);
  end loop;
  insert into public.wallet_topups (company_id, amount, reference, requested_by)
  values (p_company, round(p_amount, 2), v_ref, p_profile) returning id into v_id;
  return jsonb_build_object('id', v_id, 'reference', v_ref, 'amount', round(p_amount, 2));
end $$;

create or replace function public.resolver_recarga(p_topup uuid, p_admin uuid, p_aprobar boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_t record; v_w uuid;
begin
  select * into v_t from public.wallet_topups where id = p_topup for update;
  if not found then raise exception 'recarga_no_encontrada' using errcode = 'P0002'; end if;
  if v_t.status <> 'pendiente' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  update public.wallet_topups set status = case when p_aprobar then 'acreditada' else 'rechazada' end,
    resolved_by = p_admin, resolved_at = now(), note = p_note where id = p_topup;
  if p_aprobar then
    select id into v_w from public.wallets where company_id = v_t.company_id for update;
    if v_w is null then
      insert into public.wallets (company_id, balance, frozen) values (v_t.company_id, 0, 0) returning id into v_w;
    end if;
    update public.wallets set balance = balance + v_t.amount where id = v_w;
    insert into public.wallet_movements (wallet_id, type, amount) values (v_w, 'fondeo', v_t.amount);
    perform privado.encolar_webhook(v_t.company_id, 'wallet.funded', jsonb_build_object('amount', v_t.amount, 'reference', v_t.reference));
  end if;
  return jsonb_build_object('id', p_topup, 'status', case when p_aprobar then 'acreditada' else 'rechazada' end);
end $$;

create or replace function public.cancelar_recarga(p_company uuid, p_topup uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.wallet_topups set status = 'cancelada', resolved_at = now()
  where id = p_topup and company_id = p_company and status = 'pendiente';
  if not found then raise exception 'invalid_state' using errcode = 'P0001'; end if;
end $$;

-- 2) Invitaciones a la empresa (se aceptan solas al entrar con ese correo)
create table if not exists public.company_invites (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id),
  email       text not null check (email = lower(email)),
  member_role text not null check (member_role in ('admin','conductor')),
  invited_by  uuid references public.profiles(id),
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  unique (company_id, email)
);
alter table public.company_invites enable row level security;

create or replace function public.aceptar_invitaciones(p_profile uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v_email text; n int := 0; v_i record;
begin
  select lower(email) into v_email from public.profiles where id = p_profile;
  for v_i in select * from public.company_invites where email = v_email and accepted_at is null for update loop
    insert into public.company_members (company_id, profile_id, member_role) values (v_i.company_id, p_profile, v_i.member_role)
    on conflict (company_id, profile_id) do update set member_role = excluded.member_role;
    update public.company_invites set accepted_at = now() where id = v_i.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 3) Conductor asignado a cada vehículo
alter table public.vehicles add column if not exists driver_profile_id uuid references public.profiles(id);
alter table public.vehicles add column if not exists archived_at timestamptz;

-- 4) Reseñas: una por cita aprobada; el taller puede responder una vez
create unique index if not exists reviews_una_por_cita on public.reviews (booking_id);

create or replace function public.calificar_cita(p_company uuid, p_booking uuid, p_author uuid, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_b record;
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'aprobada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_rating < 1 or p_rating > 5 then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  insert into public.reviews (booking_id, author_profile_id, rating, comment) values (p_booking, p_author, p_rating, nullif(trim(p_comment), ''));
  update public.workshops w set score = (select round(avg(r.rating)::numeric, 2) from public.reviews r join public.bookings b on b.id = r.booking_id where b.workshop_id = w.id)
  where w.id = v_b.workshop_id;
exception when unique_violation then raise exception 'ya_calificada' using errcode = 'P0001';
end $$;

create or replace function public.responder_resena(p_workshop uuid, p_review uuid, p_reply text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.reviews r set workshop_reply = trim(p_reply)
  from public.bookings b where b.id = r.booking_id and b.workshop_id = p_workshop and r.id = p_review and r.workshop_reply is null;
  if not found then raise exception 'invalid_state' using errcode = 'P0001'; end if;
end $$;

-- 5) Garantía de 15 días: reclamo del cliente
create or replace function public.reclamar_garantia(p_company uuid, p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_w record; v_b record;
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  select * into v_w from public.warranties where booking_id = p_booking for update;
  if not found or v_w.claimed_at is not null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_w.expires_at < now() then raise exception 'garantia_vencida' using errcode = 'P0001'; end if;
  update public.warranties set claimed_at = now(), status = 'reclamada' where id = v_w.id;
  insert into public.penalties (booking_id, target, target_id, reason, amount, status)
  values (p_booking, 'taller', v_b.workshop_id, 'Reclamo de garantía: ' || left(p_reason, 400), 0, 'en_revision');
  perform privado.encolar_webhook(p_company, 'warranty.claimed', privado.cita_json(p_booking) || jsonb_build_object('reason', p_reason));
end $$;

-- 6) Resolución de disputas por Tallerix
--    cliente: se devuelve todo · taller: se libera como aprobada · parcial: se devuelve p_refund y el resto se libera
create or replace function public.resolver_disputa(p_booking uuid, p_admin uuid, p_decision text, p_refund numeric default 0, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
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
    update public.bookings set status = 'cancelada' where id = p_booking;
    update public.payments set status = 'reembolsado' where id = v_p.id;
    insert into public.escrow_events (payment_id, type, amount, actor, detail)
    values (v_p.id, 'disputa_resuelta', v_p.amount, 'admin:' || p_admin, jsonb_build_object('decision', 'cliente', 'reembolso', v_p.amount));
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
    values (v_p.id, 'disputa_resuelta', v_p.amount, 'admin:' || p_admin, jsonb_build_object('decision', 'parcial', 'reembolso', p_refund, 'liberado', v_rest));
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
    perform privado.encolar_webhook(v_b.company_id, 'dispute.resolved', privado.cita_json(p_booking) || jsonb_build_object('decision', p_decision, 'refund', p_refund));
  end if;
  return privado.cita_json(p_booking) || jsonb_build_object('decision', p_decision);
end $$;

-- 7) Indicadores
create or replace function public.tablero_empresa(p_company uuid, p_desde date, p_hasta date) returns jsonb
language sql stable security definer set search_path = '' as $$
  with b as (
    select b.*, sc.category, sc.name as servicio, sc.price_max, cc.name as centro
    from public.bookings b
    join public.workshop_services ws on ws.id = b.workshop_service_id
    join public.service_catalog sc on sc.id = ws.catalog_id
    left join public.vehicles v on v.id = b.vehicle_id
    left join public.cost_centers cc on cc.id = coalesce(b.cost_center_id, v.cost_center_id)
    where b.company_id = p_company
      and (b.scheduled_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
  ), ok as (select * from b where status = 'aprobada')
  select jsonb_build_object(
    'gasto', coalesce((select sum(price) from ok), 0),
    'servicios', (select count(*) from ok),
    'ticket_promedio', coalesce((select round(avg(price), 2) from ok), 0),
    'ahorro_vs_mercado', coalesce((select sum(price_max - price) from ok), 0),
    'vehiculos_atendidos', (select count(distinct vehicle_id) from ok),
    'citas_activas', (select count(*) from b where status in ('confirmada','en_taller','en_proceso','terminada')),
    'por_aprobar', (select count(*) from b where status = 'terminada'),
    'disputas', (select count(*) from b where status = 'en_disputa'),
    'canceladas', (select count(*) from b where status = 'cancelada'),
    'penalizaciones', coalesce((select sum(p.amount) from public.penalties p join b on b.id = p.booking_id where p.target = 'empresa'), 0),
    'por_categoria', coalesce((select jsonb_agg(jsonb_build_object('nombre', category, 'monto', m) order by m desc) from (select category, sum(price) m from ok group by category) x), '[]'),
    'por_centro', coalesce((select jsonb_agg(jsonb_build_object('nombre', coalesce(centro, 'Sin centro'), 'monto', m) order by m desc) from (select centro, sum(price) m from ok group by centro) x), '[]'),
    'por_mes', coalesce((select jsonb_agg(jsonb_build_object('mes', mes, 'monto', m) order by mes) from (select to_char(scheduled_at at time zone 'America/Mexico_City', 'YYYY-MM') mes, sum(price) m from ok group by 1) x), '[]'),
    'top_vehiculos', coalesce((select jsonb_agg(jsonb_build_object('vehiculo', nombre, 'monto', m, 'servicios', n) order by m desc) from (
      select coalesce('Unidad ' || v.fleet_code, v.brand || ' ' || v.model) nombre, sum(ok.price) m, count(*) n
      from ok join public.vehicles v on v.id = ok.vehicle_id group by 1 order by 2 desc limit 5) x), '[]')
  );
$$;

create or replace function public.tablero_taller(p_workshop uuid, p_desde date, p_hasta date) returns jsonb
language sql stable security definer set search_path = '' as $$
  with b as (
    select b.*, sc.name as servicio from public.bookings b
    join public.workshop_services ws on ws.id = b.workshop_service_id
    join public.service_catalog sc on sc.id = ws.catalog_id
    where b.workshop_id = p_workshop and (b.scheduled_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
  ), ok as (select * from b where status = 'aprobada')
  select jsonb_build_object(
    'ventas', coalesce((select sum(price) from ok), 0),
    'neto', coalesce((select sum(s.amount) from public.payment_splits s join public.payments p on p.id = s.payment_id join ok on ok.id = p.booking_id where s.recipient = 'taller'), 0),
    'comision', coalesce((select sum(s.amount) from public.payment_splits s join public.payments p on p.id = s.payment_id join ok on ok.id = p.booking_id where s.recipient = 'tallerix' and s.rate > 0), 0),
    'servicios', (select count(*) from ok),
    'ticket_promedio', coalesce((select round(avg(price), 2) from ok), 0),
    'citas', (select count(*) from b),
    'canceladas_taller', (select count(*) from public.penalties p join b on b.id = p.booking_id where p.target = 'taller' and p.reason like 'Cancelación del taller%'),
    'canceladas', (select count(*) from b where status = 'cancelada'),
    'disputas', (select count(*) from b where status = 'en_disputa'),
    'calificacion', (select round(avg(r.rating)::numeric, 2) from public.reviews r join b on b.id = r.booking_id),
    'resenas', (select count(*) from public.reviews r join b on b.id = r.booking_id),
    'retenido', coalesce((select sum(p.amount) from public.payments p join public.bookings bb on bb.id = p.booking_id where bb.workshop_id = p_workshop and p.status = 'retenido'), 0),
    'deuda', coalesce((select sum(remaining) from public.workshop_deductions where workshop_id = p_workshop), 0),
    'top_servicios', coalesce((select jsonb_agg(jsonb_build_object('nombre', servicio, 'n', n, 'monto', m) order by n desc) from (select servicio, count(*) n, sum(price) m from ok group by 1 order by 2 desc limit 5) x), '[]'),
    'por_dia', coalesce((select jsonb_agg(jsonb_build_object('dia', d, 'monto', m) order by d) from (select (scheduled_at at time zone 'America/Mexico_City')::date d, sum(price) m from ok group by 1) x), '[]')
  );
$$;

-- Solo el servidor ejecuta estas funciones
do $$
declare f text;
begin
  foreach f in array array[
    'public.solicitar_recarga(uuid,numeric,uuid)', 'public.resolver_recarga(uuid,uuid,boolean,text)', 'public.cancelar_recarga(uuid,uuid)',
    'public.aceptar_invitaciones(uuid)', 'public.calificar_cita(uuid,uuid,uuid,int,text)', 'public.responder_resena(uuid,uuid,text)',
    'public.reclamar_garantia(uuid,uuid,text)', 'public.resolver_disputa(uuid,uuid,text,numeric,text)',
    'public.tablero_empresa(uuid,date,date)', 'public.tablero_taller(uuid,date,date)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
