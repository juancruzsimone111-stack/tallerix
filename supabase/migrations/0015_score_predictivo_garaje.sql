-- Sprint 2 (sin IA externa): motor de scoring v1, agente predictivo v1 y "Mi garaje" (recordatorios).

-- ───────── Motor de scoring v1 (determinístico, cada hora) ─────────
-- Pesos del documento de producto. Con pocos datos se mezcla con un punto de partida de 80 (n / (n + 10)).
create or replace function privado.calcular_score(p_workshop uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_n int; v_punt numeric; v_evid numeric; v_cal numeric; v_disp numeric; v_gar numeric; v_resp numeric; v_vol numeric; v_crudo numeric; v_final numeric;
begin
  select count(*) into v_n from public.bookings where workshop_id = p_workshop and status in ('aprobada', 'en_disputa', 'terminada');
  select coalesce(avg(case when checkin_at <= scheduled_at + interval '15 minutes' then 1 else 0 end), 1) into v_punt
    from public.bookings where workshop_id = p_workshop and checkin_at is not null;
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
  return jsonb_build_object('score', v_final, 'crudo', round(v_crudo, 1), 'servicios', v_n,
    'puntualidad', round(v_punt, 3), 'evidencia', round(v_evid, 3), 'calificacion', round(v_cal, 3), 'sin_disputas', round(v_disp, 3),
    'garantias', round(v_gar, 3), 'respuesta_resenas', round(v_resp, 3), 'volumen', round(v_vol, 3));
end $$;

create or replace function public.recalcular_scores() returns int
language plpgsql security definer set search_path = '' as $$
declare v_w record; v_c jsonb; v_s numeric; v_n int := 0;
begin
  for v_w in select id from public.workshops where status in ('activo', 'pendiente') loop
    v_c := privado.calcular_score(v_w.id);
    v_s := (v_c->>'score')::numeric;
    insert into public.workshop_scores (workshop_id, score, components) values (v_w.id, v_s, v_c);
    update public.workshops set score = v_s,
      tier = case when v_s >= 90 then 'elite'::public.tier_taller when v_s >= 70 then 'premium'::public.tier_taller else 'estandar'::public.tier_taller end
     where id = v_w.id;
    v_n := v_n + 1;
  end loop;
  insert into public.ai_decisions (agent, subject_type, model, confidence, outcome, input, output)
  values ('scoring', 'workshops', 'reglas-v1', 1, 'recalculado', jsonb_build_object('talleres', v_n), '{}'::jsonb);
  -- Se conserva solo el último año de historial
  delete from public.workshop_scores where calculated_at < now() - interval '365 days';
  return v_n;
end $$;

select cron.schedule('recalcular-scores', '7 * * * *', $$select public.recalcular_scores()$$);

-- ───────── Agente predictivo v1 (reglas por servicio) ─────────
create table if not exists public.maintenance_rules (
  code text primary key references public.service_catalog(code),
  every_km int,
  every_months int not null
);
insert into public.maintenance_rules (code, every_km, every_months) values
  ('ACE-SEMI', 7500, 6), ('ACE-SINT', 10000, 12), ('SRV-10K', 10000, 12), ('SRV-30K', 30000, 24),
  ('AFI-MAY', 40000, 36), ('FRE-DEL', 30000, 24), ('FRE-TRA', 40000, 36), ('ALI-BAL', 10000, 12),
  ('LLA-ROT', 10000, 12), ('BAT-CAM', null, 36), ('AA-REC', null, 24), ('ACE-TRA', 60000, 48)
on conflict (code) do update set every_km = excluded.every_km, every_months = excluded.every_months;
alter table public.maintenance_rules enable row level security;

-- Próximos servicios de un vehículo: último servicio aprobado de cada tipo + reglas + km actuales.
-- Sin historial, usa el kilometraje: propone lo que toca por km. Devuelve urgencia: vencido / pronto / al_dia.
create or replace function public.proximos_servicios(p_vehicle uuid) returns table (
  code text, nombre text, ultimo date, vence date, vence_km int, urgencia text, motivo text)
language sql stable security definer set search_path = '' as $$
  with v as (select id, coalesce(mileage_km, 0) as km, created_at from public.vehicles where id = p_vehicle),
  ult as (
    select sc.code, max(b.approved_at) as fecha
      from public.bookings b join public.workshop_services ws on ws.id = b.workshop_service_id
      join public.service_catalog sc on sc.id = ws.catalog_id
     where b.vehicle_id = p_vehicle and b.status = 'aprobada' group by sc.code)
  select r.code, sc.name, u.fecha::date,
    (coalesce(u.fecha, v.created_at) + make_interval(months => r.every_months))::date as vence,
    case when r.every_km is null then null
         when u.fecha is null then ((v.km / r.every_km) + 1) * r.every_km
         else null end as vence_km,
    case
      when (coalesce(u.fecha, v.created_at) + make_interval(months => r.every_months)) < now() then 'vencido'
      when r.every_km is not null and u.fecha is null and v.km > 0 and (((v.km / r.every_km) + 1) * r.every_km - v.km) <= 1000 then 'pronto'
      when (coalesce(u.fecha, v.created_at) + make_interval(months => r.every_months)) < now() + interval '30 days' then 'pronto'
      else 'al_dia' end,
    case when u.fecha is null then 'Sin registro en Tallerix: estimado por kilometraje y antigüedad'
         else 'Último en Tallerix: ' || to_char(u.fecha, 'DD/MM/YYYY') end
  from public.maintenance_rules r join public.service_catalog sc on sc.code = r.code cross join v
  left join ult u on u.code = r.code
  order by 4
$$;

-- ───────── Mi garaje: recordatorios del auto ─────────
create table if not exists public.vehicle_reminders (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  kind text not null check (kind in ('verificacion', 'refrendo', 'seguro', 'servicio', 'licencia', 'otro')),
  due_date date not null,
  note text,
  done_at timestamptz,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists vehicle_reminders_vence on public.vehicle_reminders (due_date) where done_at is null;
alter table public.vehicle_reminders enable row level security;
alter table public.vehicles add column if not exists insurance_until date;

-- ───────── Verificación vehicular con precio cerrado (CDMX) ─────────
insert into public.service_catalog (code, name, category, description, base_duration_min, price_min, price_max, fixed_price_eligible)
values ('VER-CDMX', 'Verificación vehicular CDMX', 'Trámites', 'Verificación de emisiones en verificentro autorizado. Incluye derechos de verificación y revisión previa.', 60, 600, 1200, true)
on conflict (code) do nothing;

do $$
declare f text;
begin
  foreach f in array array['recalcular_scores()', 'proximos_servicios(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  revoke all on function privado.calcular_score(uuid) from public, anon, authenticated;
end $$;
