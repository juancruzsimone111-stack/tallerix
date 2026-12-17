-- El reclamo de garantía guarda su motivo en la garantía (antes intentaba crear una penalización con un estado inválido).
alter table public.warranties add column if not exists claim_reason text;

create or replace function public.reclamar_garantia(p_company uuid, p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_w record;
begin
  if not exists (select 1 from public.bookings where id = p_booking and company_id = p_company) then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  select * into v_w from public.warranties where booking_id = p_booking for update;
  if not found or v_w.claimed_at is not null then raise exception 'invalid_state' using errcode = 'P0001'; end if;
  if v_w.expires_at < now() then raise exception 'garantia_vencida' using errcode = 'P0001'; end if;
  update public.warranties set claimed_at = now(), status = 'reclamada', claim_reason = left(trim(p_reason), 1000) where id = v_w.id;
  perform privado.encolar_webhook(p_company, 'warranty.claimed', privado.cita_json(p_booking) || jsonb_build_object('reason', p_reason));
end $$;
revoke execute on function public.reclamar_garantia(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.reclamar_garantia(uuid,uuid,text) to service_role;
