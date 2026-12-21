-- 0021: base para la revisión de comentarios del 21-dic-2026

-- Perfiles: términos, avisos, baja
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists notify_email boolean not null default true,
  add column if not exists notify_whatsapp boolean not null default false,
  add column if not exists deleted_at timestamptz;

-- Equipo Tallerix (portal de la compañía)
create table if not exists public.tallerix_staff (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  staff_role text not null check (staff_role in ('superadmin','operaciones','soporte','finanzas','comercial')),
  active boolean not null default true,
  invited_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create table if not exists public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  staff_role text not null check (staff_role in ('superadmin','operaciones','soporte','finanzas','comercial')),
  invited_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
insert into public.tallerix_staff (profile_id, staff_role)
select id, 'superadmin' from public.profiles where role = 'admin' on conflict do nothing;

-- Talleres
alter table public.workshops
  add column if not exists legal_name text,
  add column if not exists csf_path text,
  add column if not exists contact_name text,
  add column if not exists description text,
  add column if not exists parent_workshop_id uuid references public.workshops(id),
  add column if not exists location_confirmed_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references public.profiles(id),
  add column if not exists review_note text,
  add column if not exists max_cancellations_month int not null default 3;

create table if not exists public.workshop_photos (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  kind text not null check (kind in ('exterior','interior','equipo','otro')),
  path text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.workshop_members (
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null check (member_role in ('dueno','administrador','operador','disputas','finanzas')),
  invited_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (workshop_id, profile_id)
);
create table if not exists public.workshop_invites (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  email text not null,
  member_role text not null check (member_role in ('administrador','operador','disputas','finanzas')),
  invited_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
insert into public.workshop_members (workshop_id, profile_id, member_role)
select id, owner_profile_id, 'dueno' from public.workshops where owner_profile_id is not null on conflict do nothing;

create table if not exists public.workshop_closures (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  fecha date not null,
  motivo text,
  unique (workshop_id, fecha)
);
alter table public.schedules
  add column if not exists lunch_start time,
  add column if not exists lunch_end time;

alter table public.workshop_services
  add column if not exists photo_path text,
  add column if not exists max_per_day int,
  add column if not exists kind text not null default 'servicio' check (kind in ('servicio','repuesto')),
  add column if not exists stock int,
  add column if not exists notes text;
alter table public.service_catalog
  add column if not exists workshop_id uuid references public.workshops(id) on delete cascade;

-- Empresas
alter table public.companies
  add column if not exists csf_path text,
  add column if not exists tax_regime text,
  add column if not exists tax_zip text,
  add column if not exists cfdi_use text,
  add column if not exists requires_approval boolean not null default true,
  add column if not exists card_allowed boolean not null default false,
  add column if not exists business_rules jsonb not null default '{}'::jsonb;
alter table public.company_invites
  add column if not exists token text,
  add column if not exists expires_at timestamptz,
  add column if not exists full_name text,
  add column if not exists revoked_at timestamptz;
create unique index if not exists company_invites_token_idx on public.company_invites(token) where token is not null;
alter table public.company_members
  add column if not exists active boolean not null default true,
  add column if not exists removed_at timestamptz;
alter table public.cost_centers
  add column if not exists monthly_budget numeric,
  add column if not exists description text;

-- Citas: orden de trabajo, aprobación del gestor, reprogramación
create sequence if not exists public.work_order_seq start 1001;
alter table public.bookings
  add column if not exists work_order text,
  add column if not exists requested_by uuid references public.profiles(id),
  add column if not exists approval_status text not null default 'no_requiere'
    check (approval_status in ('no_requiere','pendiente','aprobada','rechazada')),
  add column if not exists approved_by uuid references public.profiles(id),
  add column if not exists approval_at timestamptz,
  add column if not exists approval_note text,
  add column if not exists rescheduled_from timestamptz,
  add column if not exists reschedule_count int not null default 0;
update public.bookings set work_order = 'OT-' || nextval('public.work_order_seq') where work_order is null;
update public.bookings set requested_by = customer_profile_id where requested_by is null;
create unique index if not exists bookings_work_order_idx on public.bookings(work_order);

create or replace function privado.poner_orden_trabajo() returns trigger language plpgsql set search_path to '' as $$
begin
  if new.work_order is null then new.work_order := 'OT-' || nextval('public.work_order_seq'); end if;
  if new.requested_by is null then new.requested_by := new.customer_profile_id; end if;
  return new;
end $$;
drop trigger if exists bookings_orden_trabajo on public.bookings;
create trigger bookings_orden_trabajo before insert on public.bookings for each row execute function privado.poner_orden_trabajo();

-- Disputas: plazos (72 h taller, 72 h Tallerix)
alter table public.disputes
  add column if not exists respond_by timestamptz,
  add column if not exists decide_by timestamptz;
update public.disputes set respond_by = created_at + interval '72 hours', decide_by = created_at + interval '144 hours' where respond_by is null;
create or replace function privado.plazos_disputa() returns trigger language plpgsql set search_path to '' as $$
begin
  new.respond_by := coalesce(new.respond_by, now() + interval '72 hours');
  new.decide_by := coalesce(new.decide_by, now() + interval '144 hours');
  return new;
end $$;
drop trigger if exists disputes_plazos on public.disputes;
create trigger disputes_plazos before insert on public.disputes for each row execute function privado.plazos_disputa();

-- Fotos y videos de reportes, disputas, garantías y adicionales
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  subject text not null check (subject in ('reporte','disputa','garantia','adicional','respuesta_taller','resena')),
  subject_id uuid,
  uploaded_by uuid references public.profiles(id),
  author_role text check (author_role in ('cliente','empresa','taller','tallerix')),
  kind text not null check (kind in ('foto','video')),
  path text not null,
  created_at timestamptz not null default now()
);
create index if not exists media_booking_idx on public.media(booking_id);

-- Contactos web
alter table public.contact_leads
  add column if not exists assigned_to uuid references public.profiles(id),
  add column if not exists notes text,
  add column if not exists resolved_at timestamptz;

-- Instructivos y preguntas por rol
create table if not exists public.help_articles (
  id uuid primary key default gen_random_uuid(),
  audience text not null check (audience in ('cliente','empresa','conductor','taller','tallerix','todos')),
  kind text not null check (kind in ('guia','faq')),
  title text not null,
  body text not null,
  position int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- RLS: todo pasa por el servidor
alter table public.tallerix_staff enable row level security;
alter table public.staff_invites enable row level security;
alter table public.workshop_photos enable row level security;
alter table public.workshop_members enable row level security;
alter table public.workshop_invites enable row level security;
alter table public.workshop_closures enable row level security;
alter table public.media enable row level security;
alter table public.help_articles enable row level security;

-- Buckets: medios (fotos y videos) y documentos (CSF)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medios', 'medios', false, 52428800, array['image/jpeg','image/png','image/webp','image/heic','video/mp4','video/quicktime','video/webm']),
       ('documentos', 'documentos', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

-- Comisión de bienvenida: 30 días desde la aprobación
update public.workshops set intro_zero_fee_until = least(intro_zero_fee_until, created_at::date + 30) where intro_zero_fee_until is not null;

-- Horarios: turnos alineados a la duración del servicio, comida, días cerrados y cupo diario
drop function if exists public.horarios_disponibles(uuid, date);
create function public.horarios_disponibles(p_workshop_service uuid, p_fecha date)
returns table(inicio timestamptz, libres integer)
language sql stable security definer set search_path to '' as $function$
  with ws as (
    select ws.id, ws.workshop_id, ws.duration_min, ws.max_per_day from public.workshop_services ws
    join public.workshops w on w.id = ws.workshop_id
    where ws.id = p_workshop_service and ws.active and w.status = 'activo'
      and not exists (select 1 from public.workshop_closures c where c.workshop_id = ws.workshop_id and c.fecha = p_fecha)
  ), dia as (
    select count(*) as n from public.bookings b, ws
    where b.workshop_service_id = ws.id and (b.scheduled_at at time zone 'America/Mexico_City')::date = p_fecha
      and b.status not in ('cancelada','no_show')
  ), franjas as (
    select s.parallel_slots, s.closes, s.lunch_start, s.lunch_end, gs as inicio,
           least(gs + make_interval(mins => ws.duration_min), (p_fecha + s.closes) at time zone 'America/Mexico_City') as fin
    from ws
    join public.schedules s on s.workshop_id = ws.workshop_id and s.weekday = extract(dow from p_fecha)
    cross join lateral generate_series(
      (p_fecha + s.opens) at time zone 'America/Mexico_City',
      ((p_fecha + s.closes) at time zone 'America/Mexico_City') - interval '1 minute',
      make_interval(mins => greatest(30, ws.duration_min))) gs
  )
  select f.inicio, (f.parallel_slots - privado.ocupados((select workshop_id from ws), f.inicio, f.fin))::int as libres
  from franjas f, ws, dia
  where f.inicio >= now() + interval '30 minutes'
    and not (f.lunch_start is not null and (f.inicio at time zone 'America/Mexico_City')::time >= f.lunch_start
             and (f.inicio at time zone 'America/Mexico_City')::time < f.lunch_end)
    and (ws.max_per_day is null or dia.n < ws.max_per_day)
  order by f.inicio;
$function$;

-- Validación única del horario al crear o mover una cita
create or replace function privado.horario_valido(p_ws uuid, p_inicio timestamptz) returns boolean
language sql stable set search_path to '' as $$
  select exists (select 1 from public.horarios_disponibles(p_ws, (p_inicio at time zone 'America/Mexico_City')::date) h
                 where h.inicio = p_inicio and h.libres > 0);
$$;

create or replace function public.crear_cita_particular(p_profile uuid, p_vehicle uuid, p_workshop_service uuid, p_scheduled_at timestamptz)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_ws record; v_req uuid; v_b uuid; v_rate numeric;
begin
  if not exists (select 1 from public.vehicles where id = p_vehicle and owner_profile_id = p_profile and company_id is null and archived_at is null) then
    raise exception 'vehicle_not_found' using errcode = 'P0002';
  end if;
  select ws.*, w.status as w_status into v_ws from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id
  where ws.id = p_workshop_service and ws.active;
  if not found or v_ws.w_status <> 'activo' then raise exception 'service_unavailable' using errcode = 'P0002'; end if;
  if p_scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_ws.id, p_scheduled_at) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  v_rate := privado.comision_taller(v_ws.workshop_id);
  insert into public.service_requests (requester_profile_id, vehicle_id, input_type, catalog_id, status)
  values (p_profile, p_vehicle, 'catalogo', v_ws.catalog_id, 'reservada') returning id into v_req;
  insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, requested_by, scheduled_at, slot_hold_until, status, price, commission_rate)
  values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_profile, p_profile, p_scheduled_at, now() + interval '15 minutes', 'pendiente_pago', v_ws.price, v_rate)
  returning id into v_b;
  insert into public.payments (booking_id, amount, method, provider, status) values (v_b, v_ws.price, 'tarjeta', 'stripe', 'pendiente');
  insert into public.checklist_items (booking_id, position, label) values
    (v_b, 1, 'Recepción del vehículo'), (v_b, 2, 'Diagnóstico confirmado'), (v_b, 3, 'Trabajo realizado'),
    (v_b, 4, 'Prueba y control de calidad'), (v_b, 5, 'Listo para entrega');
  return privado.cita_json(v_b);
end $function$;

-- Empresa: el conductor pide, el gestor aprueba; el saldo solo se aparta al aprobar
create or replace function public.api_crear_cita(p_company uuid, p_vehicle uuid, p_workshop_service uuid, p_scheduled_at timestamptz,
  p_external_ref text default null, p_cost_center uuid default null, p_requested_by uuid default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_ws record; v_wallet record; v_req uuid; v_booking uuid; v_payment uuid; v_rate numeric; v_rol text; v_aprobar boolean;
begin
  if not exists (select 1 from public.vehicles where id = p_vehicle and company_id = p_company and archived_at is null) then
    raise exception 'vehicle_not_found' using errcode = 'P0002';
  end if;
  select ws.*, w.status as w_status into v_ws from public.workshop_services ws join public.workshops w on w.id = ws.workshop_id
  where ws.id = p_workshop_service and ws.active;
  if not found or v_ws.w_status <> 'activo' then raise exception 'service_unavailable' using errcode = 'P0002'; end if;
  if p_scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_ws.id, p_scheduled_at) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  select member_role into v_rol from public.company_members where company_id = p_company and profile_id = p_requested_by and active;
  v_aprobar := coalesce(v_rol, 'admin') <> 'admin' and (select requires_approval from public.companies where id = p_company);
  v_rate := privado.comision_taller(v_ws.workshop_id);
  insert into public.service_requests (requester_profile_id, company_id, vehicle_id, input_type, catalog_id, status)
  values (p_requested_by, p_company, p_vehicle, 'catalogo', v_ws.catalog_id, 'reservada') returning id into v_req;
  if v_aprobar then
    insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, company_id, requested_by,
      cost_center_id, scheduled_at, status, approval_status, price, commission_rate, external_ref)
    values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_requested_by, p_company, p_requested_by, p_cost_center, p_scheduled_at,
      'pendiente_pago', 'pendiente', v_ws.price, v_rate, p_external_ref) returning id into v_booking;
    insert into public.payments (booking_id, amount, method, provider, status) values (v_booking, v_ws.price, 'cuenta_corriente', 'tallerix_cce', 'pendiente');
  else
    select * into v_wallet from public.wallets where company_id = p_company for update;
    if not found or v_wallet.balance - v_wallet.frozen < v_ws.price then raise exception 'insufficient_funds' using errcode = 'P0001'; end if;
    insert into public.bookings (request_id, workshop_id, workshop_service_id, vehicle_id, customer_profile_id, company_id, requested_by,
      cost_center_id, scheduled_at, status, approval_status, approved_by, approval_at, price, commission_rate, external_ref)
    values (v_req, v_ws.workshop_id, v_ws.id, p_vehicle, p_requested_by, p_company, p_requested_by, p_cost_center, p_scheduled_at,
      'confirmada', case when v_rol is null then 'no_requiere' else 'aprobada' end, p_requested_by, now(), v_ws.price, v_rate, p_external_ref) returning id into v_booking;
    insert into public.payments (booking_id, amount, method, provider, status, held_at)
    values (v_booking, v_ws.price, 'cuenta_corriente', 'tallerix_cce', 'retenido', now()) returning id into v_payment;
    insert into public.escrow_events (payment_id, type, amount, actor) values (v_payment, 'retencion', v_ws.price, 'sistema');
    update public.wallets set frozen = frozen + v_ws.price where id = v_wallet.id;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet.id, 'congelado', v_ws.price, v_booking);
    perform privado.encolar_webhook(p_company, 'booking.confirmed', privado.cita_json(v_booking));
  end if;
  insert into public.checklist_items (booking_id, position, label) values
    (v_booking, 1, 'Recepción del vehículo'), (v_booking, 2, 'Diagnóstico confirmado'),
    (v_booking, 3, 'Trabajo realizado'), (v_booking, 4, 'Prueba y control de calidad'), (v_booking, 5, 'Listo para entrega');
  return privado.cita_json(v_booking);
end $function$;

create or replace function public.empresa_resolver_cita(p_company uuid, p_admin uuid, p_booking uuid, p_aprobar boolean, p_nota text default null)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_b record; v_wallet record; v_p uuid;
begin
  if not exists (select 1 from public.company_members where company_id = p_company and profile_id = p_admin and member_role = 'admin' and active) then
    raise exception 'sin_permiso' using errcode = 'P0001';
  end if;
  select * into v_b from public.bookings where id = p_booking and company_id = p_company for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.approval_status <> 'pendiente' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if not p_aprobar then
    update public.bookings set approval_status = 'rechazada', approved_by = p_admin, approval_at = now(), approval_note = p_nota,
      status = 'cancelada', cancelled_by = 'empresa', cancelled_at = now(), cancel_reason = coalesce('Rechazada por el gestor: ' || nullif(btrim(p_nota), ''), 'Rechazada por el gestor de flota')
    where id = p_booking;
    update public.payments set status = 'fallido' where booking_id = p_booking;
    return privado.cita_json(p_booking);
  end if;
  if v_b.scheduled_at < now() + interval '30 minutes' then raise exception 'slot_too_soon' using errcode = 'P0001'; end if;
  select * into v_wallet from public.wallets where company_id = p_company for update;
  if not found or v_wallet.balance - v_wallet.frozen < v_b.price then raise exception 'insufficient_funds' using errcode = 'P0001'; end if;
  update public.bookings set status = 'confirmada', approval_status = 'aprobada', approved_by = p_admin, approval_at = now(), approval_note = p_nota where id = p_booking;
  update public.payments set status = 'retenido', held_at = now() where booking_id = p_booking returning id into v_p;
  insert into public.escrow_events (payment_id, type, amount, actor) values (v_p, 'retencion', v_b.price, 'empresa:' || p_admin);
  update public.wallets set frozen = frozen + v_b.price where id = v_wallet.id;
  insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet.id, 'congelado', v_b.price, p_booking);
  perform privado.encolar_webhook(p_company, 'booking.confirmed', privado.cita_json(p_booking));
  return privado.cita_json(p_booking);
end $function$;

-- Reprogramar: solo con más de 24 h
create or replace function public.reprogramar_cita(p_booking uuid, p_actor uuid, p_nueva timestamptz)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_b record;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if not (v_b.customer_profile_id = p_actor or v_b.requested_by = p_actor
          or exists (select 1 from public.company_members m where m.company_id = v_b.company_id and m.profile_id = p_actor and m.active)) then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  if v_b.status not in ('confirmada','pendiente_pago') then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_b.scheduled_at - now() < interval '24 hours' then raise exception 'reprogramar_tarde' using errcode = 'P0001'; end if;
  if not privado.horario_valido(v_b.workshop_service_id, p_nueva) then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  update public.bookings set rescheduled_from = scheduled_at, scheduled_at = p_nueva, reschedule_count = reschedule_count + 1 where id = p_booking;
  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.rescheduled', privado.cita_json(p_booking));
  end if;
  return privado.cita_json(p_booking);
end $function$;

-- Conductor: invitación con código que vence en 24 h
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
  values (p_company, lower(btrim(p_email)), p_rol, p_admin, v_token, now() + interval '24 hours', nullif(btrim(p_nombre), ''));
  return v_token;
end $function$;

create or replace function public.canjear_invitacion(p_profile uuid, p_token text)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_i record;
begin
  select * into v_i from public.company_invites where token = upper(btrim(p_token)) for update;
  if not found or v_i.revoked_at is not null then raise exception 'codigo_invalido' using errcode = 'P0001'; end if;
  if v_i.accepted_at is not null then raise exception 'codigo_usado' using errcode = 'P0001'; end if;
  if v_i.expires_at < now() then raise exception 'codigo_vencido' using errcode = 'P0001'; end if;
  insert into public.company_members (company_id, profile_id, member_role, active) values (v_i.company_id, p_profile, v_i.member_role, true)
  on conflict (company_id, profile_id) do update set member_role = excluded.member_role, active = true, removed_at = null;
  update public.company_invites set accepted_at = now() where id = v_i.id;
  update public.profiles set role = case when role in ('admin','empresa_admin') then role when v_i.member_role = 'admin' then 'empresa_admin' else 'conductor' end,
    full_name = coalesce(full_name, v_i.full_name) where id = p_profile;
  return v_i.company_id;
end $function$;

-- Taller: alta sin servicios (los carga ya aprobado), con ubicación confirmada
drop function if exists public.registrar_taller(uuid, text, text, text, text, jsonb);
create or replace function public.registrar_taller(p_profile uuid, p_nombre text, p_razon text, p_direccion text, p_lat double precision,
  p_lng double precision, p_rfc text, p_telefono text, p_contacto text)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_t uuid; d int;
begin
  if exists (select 1 from public.workshops where owner_profile_id = p_profile) then raise exception 'ya_tienes_taller' using errcode = 'P0001'; end if;
  if nullif(btrim(p_rfc), '') is null then raise exception 'rfc_requerido' using errcode = 'P0001'; end if;
  if p_lat is null or p_lng is null then raise exception 'ubicacion_requerida' using errcode = 'P0001'; end if;
  insert into public.workshops (owner_profile_id, name, legal_name, address, lat, lng, location_confirmed_at, rfc, phone, contact_name, status, tier, is_demo)
  values (p_profile, btrim(p_nombre), nullif(btrim(p_razon), ''), btrim(p_direccion), p_lat, p_lng, now(), upper(btrim(p_rfc)), p_telefono, nullif(btrim(p_contacto), ''), 'pendiente', 'estandar', false)
  returning id into v_t;
  insert into public.workshop_members (workshop_id, profile_id, member_role) values (v_t, p_profile, 'dueno');
  for d in 1..6 loop
    insert into public.schedules (workshop_id, weekday, opens, closes, parallel_slots, buffer_min) values (v_t, d, '09:00', '18:00', 1, 0);
  end loop;
  update public.profiles set role = case when role = 'admin' then role else 'taller' end, phone = coalesce(phone, p_telefono) where id = p_profile;
  return v_t;
end $function$;

-- Empresa: RFC obligatorio y datos fiscales
drop function if exists public.registrar_empresa(uuid, text, text, text, text);
create or replace function public.registrar_empresa(p_profile uuid, p_razon text, p_rfc text, p_telefono text, p_flota text,
  p_regimen text default null, p_cp text default null)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_c uuid;
begin
  if exists (select 1 from public.company_members where profile_id = p_profile and member_role = 'admin' and active) then
    raise exception 'ya_tienes_empresa' using errcode = 'P0001';
  end if;
  if nullif(btrim(p_rfc), '') is null then raise exception 'rfc_requerido' using errcode = 'P0001'; end if;
  insert into public.companies (legal_name, rfc, billing_mode, credit_limit, phone, fleet_size, tax_regime, tax_zip)
  values (btrim(p_razon), upper(btrim(p_rfc)), 'prepago', 0, p_telefono, p_flota, nullif(btrim(p_regimen), ''), nullif(btrim(p_cp), '')) returning id into v_c;
  insert into public.wallets (company_id, balance, frozen) values (v_c, 0, 0);
  insert into public.company_members (company_id, profile_id, member_role) values (v_c, p_profile, 'admin');
  update public.profiles set role = case when role = 'admin' then role else 'empresa_admin' end, phone = coalesce(phone, p_telefono) where id = p_profile;
  return v_c;
end $function$;

-- Aprobación del taller por Tallerix: arranca la comisión 0% por 30 días
create or replace function public.aprobar_taller(p_workshop uuid, p_admin uuid, p_nota text default null)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  update public.workshops set status = 'activo', approved_at = now(), approved_by = p_admin, review_note = p_nota,
    intro_zero_fee_until = coalesce(intro_zero_fee_until, current_date + 30)
  where id = p_workshop;
end $function$;

do $$ declare f text; begin
  foreach f in array array['public.horarios_disponibles(uuid,date)','public.crear_cita_particular(uuid,uuid,uuid,timestamptz)',
    'public.api_crear_cita(uuid,uuid,uuid,timestamptz,text,uuid,uuid)','public.empresa_resolver_cita(uuid,uuid,uuid,boolean,text)',
    'public.reprogramar_cita(uuid,uuid,timestamptz)','public.crear_invitacion(uuid,uuid,text,text,text)','public.canjear_invitacion(uuid,text)',
    'public.registrar_taller(uuid,text,text,text,double precision,double precision,text,text,text)',
    'public.registrar_empresa(uuid,text,text,text,text,text,text)','public.aprobar_taller(uuid,uuid,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
