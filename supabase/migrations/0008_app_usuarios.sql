-- App real: perfil automático al registrarse, fotos de evidencia y horarios disponibles.

-- 1) Cada usuario nuevo de Supabase Auth obtiene su perfil
create or replace function privado.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function privado.crear_perfil();
insert into public.profiles (id, email) select id, email from auth.users on conflict (id) do nothing;

-- 2) Fotos de evidencia: bucket privado, solo el servidor sube y firma enlaces
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

-- 3) Horarios disponibles de un servicio en un día (cada 30 min, hora de CDMX)
create or replace function public.horarios_disponibles(p_workshop_service uuid, p_fecha date)
returns table (inicio timestamptz, libres int)
language sql stable security definer set search_path = '' as $$
  with ws as (
    select ws.id, ws.workshop_id, ws.duration_min from public.workshop_services ws where ws.id = p_workshop_service and ws.active
  ), franjas as (
    select s.parallel_slots,
           gs as inicio,
           gs + make_interval(mins => ws.duration_min) as fin
    from ws
    join public.schedules s on s.workshop_id = ws.workshop_id and s.weekday = extract(dow from p_fecha)
    cross join lateral generate_series(
      (p_fecha + s.opens) at time zone 'America/Mexico_City',
      ((p_fecha + s.closes) at time zone 'America/Mexico_City') - make_interval(mins => ws.duration_min),
      interval '30 minutes') gs
  )
  select f.inicio, (f.parallel_slots - (
    select count(*) from public.bookings b
    join public.workshop_services w2 on w2.id = b.workshop_service_id
    where b.workshop_id = (select workshop_id from ws)
      and b.status in ('confirmada','en_taller','en_proceso')
      and tstzrange(b.scheduled_at, b.scheduled_at + make_interval(mins => w2.duration_min)) && tstzrange(f.inicio, f.fin)
  ))::int as libres
  from franjas f
  where f.inicio >= now() + interval '30 minutes'
  order by f.inicio;
$$;
revoke execute on function public.horarios_disponibles(uuid, date) from public, anon, authenticated;
grant execute on function public.horarios_disponibles(uuid, date) to service_role;
revoke execute on function privado.crear_perfil() from public, anon, authenticated;
