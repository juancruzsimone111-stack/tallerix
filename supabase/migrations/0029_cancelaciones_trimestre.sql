-- 22-dic-2026: el taller tiene 3 cancelaciones por trimestre calendario sin efecto;
-- desde la 4ª, cada cancelación resta 5 puntos al score (sobre 100) hasta fin del trimestre.
alter table public.workshops rename column max_cancellations_month to max_cancellations_quarter;

create or replace function privado.calcular_score(p_workshop uuid)
 returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_n int; v_punt numeric; v_evid numeric; v_cal numeric; v_disp numeric; v_gar numeric; v_resp numeric; v_vol numeric; v_crudo numeric; v_final numeric;
  v_tope int; v_canc int; v_exceso int; v_pen numeric;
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
  -- Cancelaciones del taller en el trimestre calendario (hora de CDMX)
  select coalesce(max_cancellations_quarter, 3) into v_tope from public.workshops where id = p_workshop;
  select count(*) into v_canc from public.bookings
    where workshop_id = p_workshop and cancelled_by = 'taller'
      and cancelled_at >= date_trunc('quarter', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
  v_exceso := greatest(0, v_canc - coalesce(v_tope, 3));
  v_pen := least(40, v_exceso * 5);
  v_final := greatest(0, v_final - v_pen);
  return jsonb_build_object('score', v_final, 'crudo', round(v_crudo, 1), 'servicios', v_n,
    'puntualidad', round(v_punt, 3), 'evidencia', round(v_evid, 3), 'calificacion', round(v_cal, 3), 'sin_disputas', round(v_disp, 3),
    'garantias', round(v_gar, 3), 'respuesta_resenas', round(v_resp, 3), 'volumen', round(v_vol, 3),
    'cancelaciones_trimestre', v_canc, 'tope_trimestre', v_tope, 'penalizacion_cancelaciones', v_pen);
end $function$;

-- Al cancelar el taller se recalcula su score en el momento
create or replace function privado.tras_cancelacion_taller() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.status = 'cancelada' and new.cancelled_by = 'taller' and (old.status is distinct from new.status) then
    perform privado.actualizar_score(new.workshop_id);
  end if;
  return new;
end $$;
drop trigger if exists trg_score_cancelacion_taller on public.bookings;
create trigger trg_score_cancelacion_taller after update of status on public.bookings
  for each row execute function privado.tras_cancelacion_taller();
