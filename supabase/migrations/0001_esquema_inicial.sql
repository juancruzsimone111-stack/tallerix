-- Tallerix · esquema inicial v2
-- Fuente: modelo de datos aprobado (docs/documento-producto-v1.md) + cuenta corriente de empresas,
-- garantías, adicionales, checklist, conductores, centros de costo, facturas e integraciones (API y webhooks).
-- Convención: montos en MXN con 2 decimales, sin IVA. Todas las tablas con RLS.

create extension if not exists pgcrypto;

-- ───────────── Tipos ─────────────
create type rol_usuario      as enum ('cliente','taller','empresa_admin','conductor','admin');
create type modo_cobro       as enum ('prepago','limite','mixto');
create type estado_taller    as enum ('pendiente','activo','suspendido');
create type tier_taller      as enum ('estandar','premium','elite');
create type tipo_entrada     as enum ('texto','foto','catalogo');
create type estado_solicitud as enum ('abierta','clasificada','reservada','cancelada');
create type estado_cita      as enum ('pendiente_pago','confirmada','en_taller','en_proceso','terminada','aprobada','en_disputa','cancelada','no_show');
create type metodo_pago      as enum ('tarjeta','oxxo','spei','cuenta_corriente');
create type estado_pago      as enum ('pendiente','retenido','liberado','reembolsado','reembolso_parcial','fallido');
create type evento_escrow    as enum ('cobro','retencion','liberacion','reembolso','reembolso_parcial','disputa_abierta','disputa_resuelta');
create type tipo_evidencia   as enum ('antes','despues','video','adicional','disputa','local');
create type agente_ia        as enum ('clasificador','vision','arbitro','scoring','predictivo');
create type estado_disputa   as enum ('abierta','resuelta_cliente','resuelta_taller','resuelta_parcial','escalada');
create type objetivo_penal   as enum ('cliente','taller','empresa');
create type canal_aviso      as enum ('whatsapp','email');
create type mov_cartera      as enum ('fondeo','congelado','descongelado','cargo','devolucion');

-- ───────────── Personas y empresas ─────────────
create table companies (
  id            uuid primary key default gen_random_uuid(),
  legal_name    text not null,
  rfc           text not null unique,
  billing_mode  modo_cobro not null default 'prepago',
  credit_limit  numeric(14,2) not null default 0,
  created_at    timestamptz not null default now()
);

create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        rol_usuario not null default 'cliente',
  full_name   text,
  phone       text,
  email       text,
  whatsapp_opt_in boolean not null default false,
  theme       text not null default 'auto' check (theme in ('auto','claro','oscuro')),
  created_at  timestamptz not null default now()
);

create table company_members (
  company_id   uuid not null references companies(id) on delete cascade,
  profile_id   uuid not null references profiles(id) on delete cascade,
  member_role  text not null check (member_role in ('admin','conductor')),
  spend_limit  numeric(14,2),            -- tope por servicio para conductores
  primary key (company_id, profile_id)
);

create table cost_centers (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id) on delete cascade,
  name        text not null
);

-- Cuenta corriente empresarial (CCE)
create table wallets (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null unique references companies(id) on delete cascade,
  balance     numeric(14,2) not null default 0 check (balance >= 0),
  frozen      numeric(14,2) not null default 0 check (frozen >= 0),
  currency    char(3) not null default 'MXN'
);

create table vehicles (
  id               uuid primary key default gen_random_uuid(),
  owner_profile_id uuid references profiles(id) on delete set null,
  company_id       uuid references companies(id) on delete cascade,
  cost_center_id   uuid references cost_centers(id) on delete set null,
  fleet_code       text,                 -- número interno de unidad (ej. 0412)
  brand            text not null,
  model            text not null,
  year             int  not null check (year between 1980 and 2100),
  version          text,
  plate            text,
  vin              text,
  mileage_km       int,
  created_at       timestamptz not null default now(),
  check (owner_profile_id is not null or company_id is not null)
);

-- ───────────── Talleres y catálogo ─────────────
create table workshops (
  id                 uuid primary key default gen_random_uuid(),
  owner_profile_id   uuid references profiles(id) on delete set null,
  name               text not null,
  rfc                text not null unique,
  address            text not null,
  lat                double precision,
  lng                double precision,
  status             estado_taller not null default 'pendiente',
  tier               tier_taller not null default 'estandar',
  score              numeric(5,2) not null default 70,
  stripe_account_id  text,
  max_ticket_new     numeric(14,2) not null default 5000,  -- tope por servicio hasta tener historial
  intro_zero_fee_until date,                                 -- 0% de comisión inicial
  is_demo            boolean not null default false,
  created_at         timestamptz not null default now()
);

create table service_catalog (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique,
  name                 text not null,
  category             text not null,
  description          text,
  base_duration_min    int not null,
  price_min            numeric(14,2) not null,
  price_max            numeric(14,2) not null,
  fixed_price_eligible boolean not null default true,  -- false = diagnóstico + presupuesto
  check (price_min <= price_max)
);

create table workshop_services (
  id             uuid primary key default gen_random_uuid(),
  workshop_id    uuid not null references workshops(id) on delete cascade,
  catalog_id     uuid not null references service_catalog(id),
  price          numeric(14,2) not null check (price > 0),
  duration_min   int not null check (duration_min > 0),
  parts_included jsonb not null default '[]',
  active         boolean not null default true,
  unique (workshop_id, catalog_id)
);

create table schedules (
  id             uuid primary key default gen_random_uuid(),
  workshop_id    uuid not null references workshops(id) on delete cascade,
  weekday        int not null check (weekday between 0 and 6),   -- 0 = domingo
  opens          time not null,
  closes         time not null,
  parallel_slots int not null default 1 check (parallel_slots > 0),
  buffer_min     int not null default 10,
  check (opens < closes)
);

-- ───────────── Flujo del servicio ─────────────
create table service_requests (
  id                   uuid primary key default gen_random_uuid(),
  requester_profile_id uuid references profiles(id) on delete set null,
  company_id           uuid references companies(id) on delete cascade,
  vehicle_id           uuid not null references vehicles(id) on delete cascade,
  input_type           tipo_entrada not null,
  description          text,
  image_urls           text[] not null default '{}',
  catalog_id           uuid references service_catalog(id),  -- resultado de la clasificación
  status               estado_solicitud not null default 'abierta',
  created_at           timestamptz not null default now()
);

create table bookings (
  id                  uuid primary key default gen_random_uuid(),
  request_id          uuid not null references service_requests(id),
  workshop_id         uuid not null references workshops(id),
  workshop_service_id uuid not null references workshop_services(id),
  vehicle_id          uuid not null references vehicles(id),
  customer_profile_id uuid references profiles(id) on delete set null,
  company_id          uuid references companies(id),
  cost_center_id      uuid references cost_centers(id),
  scheduled_at        timestamptz not null,
  slot_hold_until     timestamptz,               -- bloqueo de 10 min mientras paga
  checkin_at          timestamptz,
  started_at          timestamptz,
  completed_at        timestamptz,
  approval_deadline   timestamptz,               -- 24 h para aprobar o disputar
  approved_at         timestamptz,
  status              estado_cita not null default 'pendiente_pago',
  price               numeric(14,2) not null,
  commission_rate     numeric(5,4) not null,     -- la paga el taller
  qr_code             text not null unique default upper(substr(encode(gen_random_bytes(6),'hex'),1,8)),
  external_ref        text,                      -- id del cliente integrador
  created_at          timestamptz not null default now()
);
create index on bookings (workshop_id, scheduled_at);
create index on bookings (company_id, status);

create table booking_extras (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid not null references bookings(id) on delete cascade,
  description  text not null,
  price        numeric(14,2) not null check (price > 0),
  evidence_url text,
  status       text not null default 'propuesto' check (status in ('propuesto','aprobado','rechazado')),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz
);

create table checklist_items (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references bookings(id) on delete cascade,
  position    int not null,
  label       text not null,
  done_at     timestamptz
);

create table evidence (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid references bookings(id) on delete cascade,
  workshop_id  uuid references workshops(id) on delete cascade,
  kind         tipo_evidencia not null,
  url          text not null,
  sha256       text not null,                    -- detecta fotos reutilizadas
  uploaded_by  uuid references profiles(id),
  ai_validated boolean,
  created_at   timestamptz not null default now()
);
create unique index evidence_sha_unica on evidence (sha256) where kind in ('despues','antes');

-- ───────────── Dinero ─────────────
create table payments (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null unique references bookings(id),
  amount        numeric(14,2) not null check (amount > 0),
  currency      char(3) not null default 'MXN',
  method        metodo_pago not null,
  provider      text not null default 'stripe',
  provider_ref  text,
  status        estado_pago not null default 'pendiente',
  held_at       timestamptz,
  released_at   timestamptz,
  created_at    timestamptz not null default now()
);

create table escrow_events (
  id          bigint generated always as identity primary key,
  payment_id  uuid not null references payments(id),
  type        evento_escrow not null,
  amount      numeric(14,2) not null,
  actor       text not null,                       -- 'sistema', 'agente:arbitro', 'admin:<id>'
  detail      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

create table payment_splits (
  id          uuid primary key default gen_random_uuid(),
  payment_id  uuid not null references payments(id),
  recipient   text not null check (recipient in ('taller','tallerix')),
  amount      numeric(14,2) not null,
  rate        numeric(5,4) not null
);

create table wallet_movements (
  id          bigint generated always as identity primary key,
  wallet_id   uuid not null references wallets(id),
  type        mov_cartera not null,
  amount      numeric(14,2) not null check (amount > 0),
  booking_id  uuid references bookings(id),
  created_at  timestamptz not null default now()
);

-- ───────────── Calidad ─────────────
create table reviews (
  id                uuid primary key default gen_random_uuid(),
  booking_id        uuid not null unique references bookings(id),
  author_profile_id uuid references profiles(id),
  rating            int not null check (rating between 1 and 5),
  comment           text,
  evidence_url      text,
  workshop_reply    text,
  created_at        timestamptz not null default now(),
  check (rating > 2 or evidence_url is not null)    -- reseña negativa requiere evidencia
);

create table disputes (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references bookings(id),
  opened_by   uuid references profiles(id),
  reason      text not null,
  status      estado_disputa not null default 'abierta',
  resolution  jsonb,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

create table warranties (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null unique references bookings(id),
  expires_at  timestamptz not null,
  claimed_at  timestamptz,
  status      text not null default 'vigente' check (status in ('vigente','reclamada','honrada','rechazada','vencida'))
);

create table penalties (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid references bookings(id),
  target      objetivo_penal not null,
  target_id   uuid not null,
  reason      text not null,
  amount      numeric(14,2) not null default 0,
  status      text not null default 'aplicada' check (status in ('aplicada','anulada')),
  created_at  timestamptz not null default now()
);

create table workshop_scores (
  id            bigint generated always as identity primary key,
  workshop_id   uuid not null references workshops(id) on delete cascade,
  score         numeric(5,2) not null,
  components    jsonb not null,   -- puntualidad, evidencia, calificación, disputas, garantías, respuesta, antigüedad
  calculated_at timestamptz not null default now()
);

create table ai_decisions (
  id           bigint generated always as identity primary key,
  agent        agente_ia not null,
  subject_type text not null,     -- 'service_request','evidence','dispute','workshop','vehicle'
  subject_id   uuid not null,
  model        text not null,
  confidence   numeric(5,4),
  outcome      text not null,
  input        jsonb not null default '{}',
  output       jsonb not null default '{}',
  escalated    boolean not null default false,
  created_at   timestamptz not null default now()
);
create index on ai_decisions (subject_type, subject_id);

-- ───────────── Avisos, facturas e integraciones ─────────────
create table notifications (
  id          bigint generated always as identity primary key,
  profile_id  uuid references profiles(id) on delete cascade,
  channel     canal_aviso not null,
  template    text not null,
  payload     jsonb not null default '{}',
  status      text not null default 'pendiente' check (status in ('pendiente','enviado','fallido')),
  sent_at     timestamptz,
  created_at  timestamptz not null default now()
);

create table invoices (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id),
  period      date not null,            -- primer día del mes
  total       numeric(14,2) not null,
  pdf_url     text,
  xml_url     text,
  status      text not null default 'borrador' check (status in ('borrador','emitida','pagada')),
  unique (company_id, period)
);

create table api_clients (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id) on delete cascade,
  name        text not null,
  key_prefix  text not null unique,     -- se muestra: tlx_live_ab12...
  key_hash    text not null,            -- sha256 de la llave completa; la llave nunca se guarda
  scopes      text[] not null default '{vehicles:read,vehicles:write,bookings:read,bookings:write}',
  created_at  timestamptz not null default now(),
  revoked_at  timestamptz
);

create table webhook_endpoints (
  id            uuid primary key default gen_random_uuid(),
  api_client_id uuid not null references api_clients(id) on delete cascade,
  url           text not null check (url like 'https://%'),
  secret        text not null,          -- para firmar (HMAC-SHA256); se muestra una sola vez
  events        text[] not null,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table webhook_deliveries (
  id            bigint generated always as identity primary key,
  endpoint_id   uuid not null references webhook_endpoints(id) on delete cascade,
  event         text not null,
  payload       jsonb not null,
  status        text not null default 'pendiente' check (status in ('pendiente','entregado','fallido')),
  attempts      int not null default 0,
  last_attempt_at timestamptz,
  created_at    timestamptz not null default now()
);

-- ───────────── Reglas que no se pueden saltar ─────────────
-- Bitácora de escrow inmutable
create function public.bloquear_cambios() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Registro inmutable: % no admite %', tg_table_name, tg_op;
end $$;
create trigger escrow_inmutable before update or delete on escrow_events for each row execute function public.bloquear_cambios();
create trigger ai_inmutable     before update or delete on ai_decisions  for each row execute function public.bloquear_cambios();

-- ───────────── Seguridad (RLS) ─────────────
create function public.es_miembro(empresa uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.company_members m where m.company_id = empresa and m.profile_id = (select auth.uid()));
$$;

create function public.es_dueno_taller(taller uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workshops w where w.id = taller and w.owner_profile_id = (select auth.uid()));
$$;

do $$
declare t text;
begin
  foreach t in array array['companies','profiles','company_members','cost_centers','wallets','vehicles','workshops',
    'service_catalog','workshop_services','schedules','service_requests','bookings','booking_extras','checklist_items',
    'evidence','payments','escrow_events','payment_splits','wallet_movements','reviews','disputes','warranties','penalties',
    'workshop_scores','ai_decisions','notifications','invoices','api_clients','webhook_endpoints','webhook_deliveries']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Lectura pública: catálogo y talleres activos con sus servicios y horarios
create policy catalogo_publico   on service_catalog   for select using (true);
create policy talleres_publicos  on workshops         for select using (status = 'activo' or owner_profile_id = (select auth.uid()));
create policy servicios_publicos on workshop_services for select using (active);
create policy horarios_publicos  on schedules         for select using (true);

-- Perfil propio
create policy perfil_propio_ver    on profiles for select using (id = (select auth.uid()));
create policy perfil_propio_editar on profiles for update using (id = (select auth.uid()));

-- Empresas: sus miembros
create policy empresa_miembros     on companies       for select using (public.es_miembro(id));
create policy miembros_empresa     on company_members for select using (public.es_miembro(company_id));
create policy centros_empresa      on cost_centers    for select using (public.es_miembro(company_id));
create policy cartera_empresa      on wallets         for select using (public.es_miembro(company_id));
create policy facturas_empresa     on invoices        for select using (public.es_miembro(company_id));

-- Vehículos: dueño o empresa
create policy vehiculos_ver on vehicles for select
  using (owner_profile_id = (select auth.uid()) or (company_id is not null and public.es_miembro(company_id)));
create policy vehiculos_alta on vehicles for insert
  with check (owner_profile_id = (select auth.uid()) or (company_id is not null and public.es_miembro(company_id)));

-- Solicitudes y citas: cliente, empresa o taller involucrado
create policy solicitudes_ver on service_requests for select
  using (requester_profile_id = (select auth.uid()) or (company_id is not null and public.es_miembro(company_id)));
create policy citas_ver on bookings for select
  using (customer_profile_id = (select auth.uid())
      or (company_id is not null and public.es_miembro(company_id))
      or public.es_dueno_taller(workshop_id));
create policy pagos_ver on payments for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy evidencia_ver on evidence for select
  using (booking_id is null or exists (select 1 from public.bookings b where b.id = booking_id));
create policy adicionales_ver on booking_extras for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy checklist_ver on checklist_items for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy resenas_publicas on reviews for select using (true);
create policy garantias_ver on warranties for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));
create policy disputas_ver on disputes for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));

-- Escrituras de dinero, IA, scoring, penalizaciones, avisos e integraciones: solo el servidor (service role).
