-- Avisos por plataforma (campana en la app), correo y WhatsApp. La base escribe un aviso por persona y evento;
-- /api/cron/avisos los manda por correo y WhatsApp según las preferencias de cada quien.
create table if not exists public.avisos (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  rol text not null check (rol in ('taller','cliente','empresa')),
  evento text not null,
  booking_id uuid,
  workshop_id uuid,
  titulo text not null,
  cuerpo text not null,
  link text,
  params jsonb not null default '{}'::jsonb,
  leido_at timestamptz,
  correo text not null default 'pendiente' check (correo in ('pendiente','enviado','omitido','error')),
  whatsapp text not null default 'pendiente' check (whatsapp in ('pendiente','enviado','omitido','sin_conectar','error')),
  created_at timestamptz not null default now()
);
create index if not exists avisos_persona on public.avisos(profile_id, created_at desc);
create index if not exists avisos_envio on public.avisos(created_at) where correo = 'pendiente' or whatsapp = 'pendiente';
create unique index if not exists avisos_unico on public.avisos(profile_id, evento, booking_id) where booking_id is not null and evento in ('recordatorio','disputa_por_vencer','cita_nueva','servicio_aprobado','disputa_abierta','pago_enviado','no_llego');
alter table public.avisos enable row level security;
alter table public.profiles add column if not exists notify_platform boolean not null default true;

create or replace function privado.fecha_mx(t timestamptz) returns text language sql stable set search_path = '' as $$
  select to_char(t at time zone 'America/Mexico_City', 'DD/MM HH24:MI')
$$;

-- Escribe el aviso para todos los miembros del taller.
create or replace function privado.avisar_taller(p_ws uuid, p_evento text, p_booking uuid, p_titulo text, p_cuerpo text, p_link text, p_params jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.avisos (profile_id, rol, evento, booking_id, workshop_id, titulo, cuerpo, link, params)
  select x.pid, 'taller', p_evento, p_booking, p_ws, p_titulo, p_cuerpo, p_link, p_params
  from (select m.profile_id pid from public.workshop_members m where m.workshop_id = p_ws
        union select w.owner_profile_id from public.workshops w where w.id = p_ws) x where x.pid is not null
  on conflict do nothing;
$$;

-- Escribe el aviso al cliente: particular, o administradores y conductor asignado de la empresa.
create or replace function privado.avisar_cliente(p_booking uuid, p_evento text, p_titulo text, p_cuerpo text, p_params jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select b.company_id, b.customer_profile_id, b.requested_by, veh.driver_profile_id into c
  from public.bookings b left join public.vehicles veh on veh.id = b.vehicle_id where b.id = p_booking;
  if c.company_id is null then
    insert into public.avisos (profile_id, rol, evento, booking_id, titulo, cuerpo, link, params)
    values (c.customer_profile_id, 'cliente', p_evento, p_booking, p_titulo, p_cuerpo, '/mi/citas/' || p_booking, p_params) on conflict do nothing;
  else
    insert into public.avisos (profile_id, rol, evento, booking_id, titulo, cuerpo, link, params)
    select distinct x.pid, 'empresa', p_evento, p_booking, p_titulo, p_cuerpo, '/empresa/citas/' || p_booking, p_params
    from (select m.profile_id pid from public.company_members m where m.company_id = c.company_id and m.member_role = 'admin' and m.active
          union select c.driver_profile_id union select c.requested_by) x where x.pid is not null
    on conflict do nothing;
  end if;
end $$;

create or replace function privado.avisos_cita() returns trigger language plpgsql security definer set search_path = '' as $$
declare s text; quien text; p jsonb; v_link text;
begin
  select coalesce(c.name, 'Servicio') into s from public.workshop_services ws left join public.service_catalog c on c.id = ws.catalog_id where ws.id = new.workshop_service_id;
  select coalesce(case when new.company_id is not null then (select legal_name from public.companies where id = new.company_id) end,
                  (select full_name from public.profiles where id = new.customer_profile_id), 'Cliente') into quien;
  p := jsonb_build_object('servicio', s, 'fecha', privado.fecha_mx(new.scheduled_at), 'cliente', quien, 'orden', new.work_order, 'precio', new.price);
  v_link := '/taller/citas/' || new.id;
  if new.status = 'confirmada' and (tg_op = 'INSERT' or old.status is distinct from 'confirmada') then
    perform privado.avisar_taller(new.workshop_id, 'cita_nueva', new.id, 'Cita nueva · ' || s, quien || ' agendó para el ' || privado.fecha_mx(new.scheduled_at) || '. El pago ya está retenido.', v_link, p);
  end if;
  if tg_op = 'UPDATE' then
    if new.status = 'confirmada' and old.status = 'confirmada' and new.scheduled_at is distinct from old.scheduled_at then
      perform privado.avisar_taller(new.workshop_id, 'cita_reprogramada', new.id, 'Cita reprogramada · ' || s, quien || ' la movió al ' || privado.fecha_mx(new.scheduled_at) || '.', v_link, p);
    end if;
    if new.status = 'cancelada' and old.status = 'confirmada' and new.cancelled_by in ('cliente','empresa','sistema','tallerix') then
      perform privado.avisar_taller(new.workshop_id, 'cita_cancelada', new.id, 'Cancelaron una cita · ' || s, quien || ' canceló la cita del ' || privado.fecha_mx(new.scheduled_at) || coalesce('. Motivo: ' || new.cancel_reason, '') || '.', v_link, p);
    end if;
    if new.status = 'aprobada' and old.status is distinct from 'aprobada' then
      perform privado.avisar_taller(new.workshop_id, 'servicio_aprobado', new.id, 'Servicio aprobado · ' || s, 'El pago se liberó y se programó tu transferencia. Míralo en Cobros.', '/taller/cobros', p);
      perform privado.avisar_cliente(new.id, 'servicio_aprobado', 'Servicio aprobado · garantía de 90 días', 'Se liberó el pago al taller y tu garantía de 90 días ya está activa.', p);
    end if;
    if new.status = 'no_show' and old.status is distinct from 'no_show' then
      perform privado.avisar_cliente(new.id, 'no_llego', 'El taller registró que no llegaste', 'Se cobró el 10% y te devolvemos el resto. Si sí llegaste, repórtalo desde la cita.', p);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists avisos_cita on public.bookings;
create trigger avisos_cita after insert or update of status, scheduled_at on public.bookings for each row execute function privado.avisos_cita();

create or replace function privado.avisos_extra() returns trigger language plpgsql security definer set search_path = '' as $$
declare b record;
begin
  if new.status in ('aprobado','rechazado') and old.status is distinct from new.status then
    select * into b from public.bookings where id = new.booking_id;
    perform privado.avisar_taller(b.workshop_id, 'adicional_' || new.status, b.id,
      case when new.status = 'aprobado' then 'Adicional aprobado' else 'Adicional rechazado' end,
      new.description || case when new.status = 'aprobado' then ': ya puedes hacerlo.' else ': termina el servicio original.' end, '/taller/citas/' || b.id, '{}'::jsonb);
  end if;
  return new;
end $$;
drop trigger if exists avisos_extra on public.booking_extras;
create trigger avisos_extra after update of status on public.booking_extras for each row execute function privado.avisos_extra();

create or replace function privado.avisos_disputa() returns trigger language plpgsql security definer set search_path = '' as $$
declare b record;
begin
  select * into b from public.bookings where id = new.booking_id;
  if tg_op = 'INSERT' then
    perform privado.avisar_taller(b.workshop_id, 'disputa_abierta', b.id, 'Abrieron una disputa · ' || b.work_order,
      'El pago queda retenido. Responde con tu versión y fotos antes del ' || privado.fecha_mx(new.respond_by) || '.', '/taller/citas/' || b.id, '{}'::jsonb);
  elsif old.status = 'abierta' and new.status <> 'abierta' then
    perform privado.avisar_taller(b.workshop_id, 'disputa_resuelta', b.id, 'Disputa resuelta · ' || b.work_order, 'Tallerix tomó una decisión. Revisa el detalle en la cita.', '/taller/citas/' || b.id, '{}'::jsonb);
    perform privado.avisar_cliente(b.id, 'disputa_resuelta', 'Resolvimos tu disputa', 'Tallerix tomó una decisión sobre tu reclamo. Revisa el detalle en la cita.');
  end if;
  return new;
end $$;
drop trigger if exists avisos_disputa on public.disputes;
create trigger avisos_disputa after insert or update of status on public.disputes for each row execute function privado.avisos_disputa();

create or replace function privado.avisos_garantia() returns trigger language plpgsql security definer set search_path = '' as $$
declare b record;
begin
  if new.claimed_at is not null and old.claimed_at is null then
    select * into b from public.bookings where id = new.booking_id;
    perform privado.avisar_taller(b.workshop_id, 'garantia_reclamada', b.id, 'Reclamo de garantía · ' || b.work_order,
      'El cliente reporta: ' || left(coalesce(new.claim_reason, ''), 200) || '. Contáctalo en menos de 72 h.', '/taller/citas/' || b.id, '{}'::jsonb);
  end if;
  return new;
end $$;
drop trigger if exists avisos_garantia on public.warranties;
create trigger avisos_garantia after update of claimed_at on public.warranties for each row execute function privado.avisos_garantia();

create or replace function privado.avisos_pago() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pagado' and old.status is distinct from 'pagado' then
    perform privado.avisar_taller(new.workshop_id, 'pago_enviado', new.booking_id, 'Te transferimos ' || to_char(new.net, 'FM$999,999,990.00'),
      'Clave de rastreo ' || coalesce(new.tracking_key, '—') || '. Llega a tu cuenta en minutos por SPEI.', '/taller/cobros', jsonb_build_object('monto', new.net, 'rastreo', new.tracking_key));
  end if;
  return new;
end $$;
drop trigger if exists avisos_pago on public.workshop_payouts;
create trigger avisos_pago after update of status on public.workshop_payouts for each row execute function privado.avisos_pago();

create or replace function privado.avisos_cuenta() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('verificada','rechazada') and old.status = 'pendiente' then
    perform privado.avisar_taller(new.workshop_id, 'cuenta_' || new.status, null,
      case when new.status = 'verificada' then 'Tu cuenta para recibir pagos está lista' else 'Revisa tu cuenta para recibir pagos' end,
      case when new.status = 'verificada' then 'Ya podemos transferirte por SPEI.' else coalesce(new.review_note, 'No pudimos validarla.') || ' Cárgala de nuevo en Cobros.' end, '/portal/cobros', '{}'::jsonb);
  end if;
  return new;
end $$;
drop trigger if exists avisos_cuenta on public.workshop_bank_accounts;
create trigger avisos_cuenta after update of status on public.workshop_bank_accounts for each row execute function privado.avisos_cuenta();

-- Programados: agenda del día al taller (7:00), recordatorio al cliente un día antes (18:00), disputa por vencer (cada hora).
create or replace function public.avisos_programados(p_tipo text) returns integer language plpgsql security definer set search_path = '' as $$
declare n int := 0; r record; hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  if p_tipo = 'agenda' then
    for r in select b.workshop_id, count(*) c, min(b.scheduled_at) primera from public.bookings b
             where b.status = 'confirmada' and (b.scheduled_at at time zone 'America/Mexico_City')::date = hoy group by b.workshop_id loop
      insert into public.avisos (profile_id, rol, evento, workshop_id, titulo, cuerpo, link, params)
      select m.profile_id, 'taller', 'agenda_dia', r.workshop_id, 'Hoy tienes ' || r.c || case when r.c = 1 then ' cita' else ' citas' end,
             'La primera es a las ' || to_char(r.primera at time zone 'America/Mexico_City', 'HH24:MI') || '.', '/taller', jsonb_build_object('citas', r.c)
      from (select m.profile_id from public.workshop_members m where m.workshop_id = r.workshop_id
            union select w.owner_profile_id from public.workshops w where w.id = r.workshop_id) m where m.profile_id is not null;
      n := n + 1;
    end loop;
  elsif p_tipo = 'recordatorio' then
    for r in select b.id, b.scheduled_at, w.name taller from public.bookings b join public.workshops w on w.id = b.workshop_id
             where b.status = 'confirmada' and (b.scheduled_at at time zone 'America/Mexico_City')::date = hoy + 1 loop
      perform privado.avisar_cliente(r.id, 'recordatorio', 'Mañana es tu cita', 'Te esperan en ' || r.taller || ' a las ' || to_char(r.scheduled_at at time zone 'America/Mexico_City', 'HH24:MI') || '. Lleva tu código de llegada.');
      n := n + 1;
    end loop;
  elsif p_tipo = 'disputas' then
    for r in select d.booking_id, b.workshop_id, b.work_order, d.respond_by from public.disputes d join public.bookings b on b.id = d.booking_id
             where d.status = 'abierta' and d.workshop_response is null and d.respond_by between now() and now() + interval '24 hours' loop
      perform privado.avisar_taller(r.workshop_id, 'disputa_por_vencer', r.booking_id, 'Te quedan menos de 24 h · ' || r.work_order,
        'Responde la disputa antes del ' || privado.fecha_mx(r.respond_by) || ' o Tallerix decidirá solo con la versión del cliente.', '/taller/citas/' || r.booking_id, '{}'::jsonb);
      n := n + 1;
    end loop;
  end if;
  return n;
end $$;

select cron.schedule('avisos-agenda', '0 13 * * *', $$select public.avisos_programados('agenda')$$);
select cron.schedule('avisos-recordatorio', '0 0 * * *', $$select public.avisos_programados('recordatorio')$$);
select cron.schedule('avisos-disputas', '5 * * * *', $$select public.avisos_programados('disputas')$$);
