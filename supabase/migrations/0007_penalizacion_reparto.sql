-- Penalización por cancelar con menos de 24 h: 10% del servicio, repartido en partes iguales
-- entre Tallerix (5%) y la parte afectada (5%).
--   · Cancela el cliente/empresa → 5% al taller, 5% a Tallerix.
--   · Cancela el taller → el cliente recibe el 100% de vuelta + 5% de saldo a favor en su cuenta
--     corriente; Tallerix se queda con 5%. El taller debe el 10% y se le descuenta de los
--     siguientes pagos que se le liberen.

alter type public.mov_cartera add value if not exists 'abono';

-- Deudas del taller pendientes de descontar en sus próximas liberaciones.
create table if not exists public.workshop_deductions (
  id          uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id),
  booking_id  uuid references public.bookings(id),
  reason      text not null,
  amount      numeric(14,2) not null check (amount > 0),
  remaining   numeric(14,2) not null check (remaining >= 0),
  created_at  timestamptz not null default now(),
  settled_at  timestamptz
);
create index if not exists workshop_deductions_pend on public.workshop_deductions (workshop_id) where remaining > 0;
alter table public.workshop_deductions enable row level security;
create policy deducciones_taller_lee on public.workshop_deductions for select to authenticated
  using (privado.es_dueno_taller(workshop_id));

-- 1) Cancelación por el cliente o la empresa
create or replace function public.api_cancelar_cita(p_company uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_wallet uuid; v_tarde boolean; v_pen numeric := 0; v_mitad numeric := 0;
begin
  select * into v_b from public.bookings where id = p_booking and company_id = p_company for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;

  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  if v_tarde then
    v_pen := round(v_b.price * 0.10, 2);
    v_mitad := round(v_pen / 2, 2);
  end if;

  select * into v_p from public.payments where booking_id = p_booking for update;
  select id into v_wallet from public.wallets where company_id = p_company for update;

  update public.bookings set status = 'cancelada' where id = p_booking;
  update public.payments set status = case when v_tarde then 'reembolso_parcial'::public.estado_pago else 'reembolsado'::public.estado_pago end where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, case when v_tarde then 'reembolso_parcial'::public.evento_escrow else 'reembolso'::public.evento_escrow end,
          v_p.amount - v_pen, 'sistema',
          jsonb_build_object('cancelada_por', 'cliente', 'cancelacion_tardia', v_tarde, 'penalizacion', v_pen));

  update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_pen where id = v_wallet;
  insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'descongelado', v_p.amount, p_booking);

  if v_tarde then
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'cargo', v_pen, p_booking);
    insert into public.payment_splits (payment_id, recipient, amount, rate) values
      (v_p.id, 'taller', v_mitad, 0.05),
      (v_p.id, 'tallerix', v_pen - v_mitad, 0.05);
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'empresa', p_company, 'Cancelación del cliente con menos de 24 h (10%: 5% taller, 5% Tallerix)', v_pen);
  end if;

  perform privado.encolar_webhook(p_company, 'booking.cancelled',
    privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'customer', 'late', v_tarde, 'penalty', v_pen, 'credit', 0));
  return privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'customer', 'late', v_tarde, 'penalty', v_pen, 'credit', 0);
end $$;

-- 2) Cancelación por el taller
create or replace function public.taller_cancelar_cita(p_workshop uuid, p_booking uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_wallet uuid; v_tarde boolean; v_pen numeric := 0; v_credito numeric := 0;
begin
  select * into v_b from public.bookings where id = p_booking and workshop_id = p_workshop for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'confirmada' then raise exception 'booking_not_cancellable' using errcode = 'P0001'; end if;

  v_tarde := v_b.scheduled_at - now() < interval '24 hours';
  if v_tarde then
    v_pen := round(v_b.price * 0.10, 2);
    v_credito := round(v_pen / 2, 2);
  end if;

  select * into v_p from public.payments where booking_id = p_booking for update;
  update public.bookings set status = 'cancelada' where id = p_booking;
  update public.payments set status = 'reembolsado' where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, 'reembolso', v_p.amount, 'taller:' || p_workshop,
          jsonb_build_object('cancelada_por', 'taller', 'motivo', p_reason, 'cancelacion_tardia', v_tarde,
                             'penalizacion_taller', v_pen, 'credito_cliente', v_credito));

  if v_p.method = 'cuenta_corriente' and v_b.company_id is not null then
    select id into v_wallet from public.wallets where company_id = v_b.company_id for update;
    update public.wallets set frozen = frozen - v_p.amount, balance = balance + v_credito where id = v_wallet;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'descongelado', v_p.amount, p_booking);
    if v_credito > 0 then
      insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'abono', v_credito, p_booking);
    end if;
  end if;

  if v_tarde then
    insert into public.workshop_deductions (workshop_id, booking_id, reason, amount, remaining)
    values (p_workshop, p_booking, 'Cancelación del taller con menos de 24 h (10%: 5% crédito al cliente, 5% Tallerix)', v_pen, v_pen);
    insert into public.penalties (booking_id, target, target_id, reason, amount)
    values (p_booking, 'taller', p_workshop, 'Cancelación del taller con menos de 24 h: ' || coalesce(p_reason, 'sin motivo'), v_pen);
  end if;

  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.cancelled',
      privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'workshop', 'late', v_tarde, 'penalty', 0, 'credit', v_credito));
  end if;
  return privado.cita_json(p_booking) || jsonb_build_object('cancelled_by', 'workshop', 'late', v_tarde, 'penalty', 0, 'credit', v_credito);
end $$;

-- 3) Aprobar y liberar: descuenta las deudas pendientes del taller de su parte
create or replace function public.api_aprobar_cita(p_booking uuid, p_actor text default 'cliente') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_b record; v_p record; v_wallet uuid; v_com numeric; v_neto numeric; v_desc numeric := 0; v_d record; v_toma numeric;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  if not found then raise exception 'booking_not_found' using errcode = 'P0002'; end if;
  if v_b.status <> 'terminada' then raise exception 'booking_not_completed' using errcode = 'P0001'; end if;

  select * into v_p from public.payments where booking_id = p_booking for update;
  v_com := round(v_p.amount * v_b.commission_rate, 2);
  v_neto := v_p.amount - v_com;

  for v_d in select * from public.workshop_deductions
             where workshop_id = v_b.workshop_id and remaining > 0 order by created_at for update loop
    exit when v_neto - v_desc <= 0;
    v_toma := least(v_d.remaining, v_neto - v_desc);
    update public.workshop_deductions
       set remaining = remaining - v_toma,
           settled_at = case when remaining - v_toma = 0 then now() end
     where id = v_d.id;
    v_desc := v_desc + v_toma;
  end loop;

  update public.bookings set status = 'aprobada', approved_at = now() where id = p_booking;
  update public.payments set status = 'liberado', released_at = now() where id = v_p.id;
  insert into public.escrow_events (payment_id, type, amount, actor, detail)
  values (v_p.id, 'liberacion', v_p.amount, p_actor, jsonb_build_object('descuento_penalizaciones', v_desc));
  insert into public.payment_splits (payment_id, recipient, amount, rate) values
    (v_p.id, 'taller', v_neto - v_desc, 1 - v_b.commission_rate),
    (v_p.id, 'tallerix', v_com, v_b.commission_rate);
  if v_desc > 0 then
    insert into public.payment_splits (payment_id, recipient, amount, rate) values (v_p.id, 'tallerix', v_desc, 0);
  end if;
  insert into public.warranties (booking_id, expires_at) values (p_booking, now() + interval '15 days');

  if v_p.method = 'cuenta_corriente' then
    select id into v_wallet from public.wallets where company_id = v_b.company_id;
    update public.wallets set frozen = frozen - v_p.amount, balance = balance - v_p.amount where id = v_wallet;
    insert into public.wallet_movements (wallet_id, type, amount, booking_id) values (v_wallet, 'cargo', v_p.amount, p_booking);
  end if;

  if v_b.company_id is not null then
    perform privado.encolar_webhook(v_b.company_id, 'booking.approved', privado.cita_json(p_booking));
  end if;
  return privado.cita_json(p_booking);
end $$;

revoke execute on function public.api_cancelar_cita(uuid,uuid) from public, anon, authenticated;
revoke execute on function public.taller_cancelar_cita(uuid,uuid,text) from public, anon, authenticated;
revoke execute on function public.api_aprobar_cita(uuid,text) from public, anon, authenticated;
grant execute on function public.api_cancelar_cita(uuid,uuid) to service_role;
grant execute on function public.taller_cancelar_cita(uuid,uuid,text) to service_role;
grant execute on function public.api_aprobar_cita(uuid,text) to service_role;
