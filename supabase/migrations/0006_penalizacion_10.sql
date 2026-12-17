-- Cancelación con menos de 24 h: se cobra el 10% del monto total como penalización
-- y se devuelve el 90%. El 10% se paga al taller como compensación por el turno perdido.
create or replace function public.api_cancelar_cita(p_company uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_wallet uuid; v_tarde boolean; v_pen numeric := 0;
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;

  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  if v_tarde then v_pen := round(v_b.price * 0.10, 2); end if;

  select * into v_p from public.payments where booking_id = p_booking for update;
  select id into v_wallet from public.wallets where company_id = p_company for update;

  update public.bookings set status = 'cancelada' where id = p_booking;
  update public.payments set status = case when v_tarde then 'reembolso_parcial'::public.estado_pago else 'reembolsado'::public.estado_pago end where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, case when v_tarde then 'reembolso_parcial'::public.evento_escrow else 'reembolso'::public.evento_escrow end,
          v_p.amount - v_pen, 'sistema', jsonb_build_object('cancelacion_tardia', v_tarde, 'penalizacion', v_pen));

  update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_pen where id = v_wallet;
  insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'descongelado', v_p.amount, p_booking);

  if v_tarde then
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'cargo', v_pen, p_booking);
    insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'taller', v_pen, 0.10);
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'empresa', p_company, 'Cancelación con menos de 24 h (10% del servicio)', v_pen);
  end if;

  perform privado.encolar_webhook(p_company, 'booking.cancelled',
    privado.cita_json(p_booking) || jsonb_build_object('late', v_tarde, 'penalty', v_pen));
  return privado.cita_json(p_booking) || jsonb_build_object('late', v_tarde, 'penalty', v_pen);
end $$;
revoke execute on function public.api_cancelar_cita(uuid,uuid) from public, anon, authenticated;
grant execute on function public.api_cancelar_cita(uuid,uuid) to service_role;
