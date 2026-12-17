-- Calificaciones de 1 o 2 estrellas requieren foto (regla de la tabla reviews); la función ahora la recibe.
drop function if exists public.calificar_cita(uuid,uuid,uuid,int,text);
create or replace function public.calificar_cita(p_company uuid, p_booking uuid, p_author uuid, p_rating int, p_comment text, p_evidence_url text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_b record;
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'aprobada' then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if p_rating < 1 or p_rating > 5 then raise exception 'datos_invalidos' using errcode = 'P0001'; end if;
  if p_rating <= 2 and p_evidence_url is null then raise exception 'resena_requiere_foto' using errcode = 'P0001'; end if;
  insert into public.reviews (booking_id, author_profile_id, rating, comment, evidence_url)
  values (p_booking, p_author, p_rating, nullif(trim(p_comment), ''), p_evidence_url);
  update public.workshops w set score = (select round(avg(r.rating)::numeric, 2) from public.reviews r join public.bookings b on b.id = r.booking_id where b.workshop_id = w.id)
  where w.id = v_b.workshop_id;
exception when unique_violation then raise exception 'ya_calificada' using errcode = 'P0001';
end $$;
revoke execute on function public.calificar_cita(uuid,uuid,uuid,int,text,text) from public, anon, authenticated;
grant execute on function public.calificar_cita(uuid,uuid,uuid,int,text,text) to service_role;
