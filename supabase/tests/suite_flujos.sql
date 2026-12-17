-- Batería de pruebas de flujos de dinero y estados. Cada escenario corre 10 veces.
-- Todo ocurre dentro de una transacción que termina con RAISE EXCEPTION: no deja datos.
-- El resultado sale en el mensaje de error ("RESULTADO {...}").
do $$
declare
  c   uuid := '23b57217-b457-45d9-bf04-adfc353a0a8a';   -- Flota Demo
  v   uuid := 'dcd10c78-e15e-4bcb-ac7f-253b9ea07c9a';   -- Unidad 0412
  ws  uuid := 'a3540d2a-4286-494f-abd5-9fea69e6875a';   -- Balatas delanteras $850
  t   uuid := 'e173d422-7090-4789-85b5-f0aa59a2bb8c';   -- Taller Demo Narvarte
  adm uuid := '8ccde1b2-4017-44f2-a656-f1fc15167319';   -- Juanchi (admin)
  i int; j jsonb; b uuid; q text; d date; h timestamptz; tarde timestamptz;
  w0 numeric; f0 numeric; w1 numeric; f1 numeric; x numeric; y numeric; r jsonb;
  ok int := 0; fallos text[] := '{}'; esc text;
begin
  update public.wallets set balance = balance + 1000000 where company_id = c;  -- fondos de prueba (se revierte)
  -- Libera citas activas de prueba previas para no chocar con horarios
  update public.bookings set status = 'cancelada' where workshop_id = t and status in ('confirmada','en_proceso','terminada');
  tarde := date_trunc('hour', now()) + interval '2 hours';

  for i in 1..10 loop
    d := (now() at time zone 'America/Mexico_City')::date + 2 + i;

    -- E1 ciclo completo: crear → llegada → 2 fotos → terminar → aprobar
    esc := 'E1-' || i;
    begin
      select balance, frozen into w0, f0 from public.wallets where company_id = c;
      j := public.api_crear_cita(c, v, ws, (d + time '09:00') at time zone 'America/Mexico_City', 'suite-e1-' || i);
      b := (j->>'id')::uuid;
      select balance, frozen into w1, f1 from public.wallets where company_id = c;
      if f1 - f0 <> 850 then fallos := fallos || (esc || ': no congeló 850'); end if;
      select qr_code into q from public.bookings where id = b;
      perform public.taller_checkin(t, lower(q));             -- el código funciona aunque venga en minúsculas
      insert into public.evidence (booking_id, workshop_id, kind, url, sha256) values (b, t, 'despues', 'demo://1', md5('1'||b)), (b, t, 'despues', 'demo://2', md5('2'||b));
      perform public.taller_terminar(t, b);
      perform public.api_aprobar_cita(b, 'suite');
      select balance, frozen into w1, f1 from public.wallets where company_id = c;
      if w0 - w1 <> 850 or f1 <> f0 then fallos := fallos || (esc || ': saldo final incorrecto'); end if;
      select sum(s.amount) filter (where s.recipient='taller'), sum(s.amount) filter (where s.recipient='tallerix') into x, y
        from public.payment_splits s join public.payments p on p.id = s.payment_id where p.booking_id = b;
      if x + y <> 850 then fallos := fallos || (esc || ': reparto no suma 850 (' || x || '+' || y || ')'); end if;
      if not exists (select 1 from public.warranties where booking_id = b and expires_at > now() + interval '14 days') then fallos := fallos || (esc || ': sin garantía'); end if;
      -- calificar y responder
      perform public.calificar_cita(c, b, adm, 5, 'Excelente');
      begin perform public.calificar_cita(c, b, adm, 4, 'otra'); fallos := fallos || (esc || ': permitió calificar dos veces');
      exception when others then if sqlerrm <> 'ya_calificada' then fallos := fallos || (esc || ': error inesperado al recalificar ' || sqlerrm); end if; end;
      perform public.responder_resena(t, (select id from public.reviews where booking_id = b), 'Gracias');
      -- garantía
      perform public.reclamar_garantia(c, b, 'Rechina el freno');
      begin perform public.reclamar_garantia(c, b, 'otra vez'); fallos := fallos || (esc || ': garantía reclamada dos veces');
      exception when others then null; end;
      ok := ok + 1;
    exception when others then fallos := fallos || (esc || ': ' || sqlerrm); end;

    -- E2 cancelación anticipada (sin penalización)
    esc := 'E2-' || i;
    begin
      select balance into w0 from public.wallets where company_id = c;
      j := public.api_crear_cita(c, v, ws, (d + time '11:00') at time zone 'America/Mexico_City');
      j := public.api_cancelar_cita(c, (j->>'id')::uuid);
      select balance, frozen into w1, f1 from public.wallets where company_id = c;
      if (j->>'penalty')::numeric <> 0 or w1 <> w0 then fallos := fallos || (esc || ': cobró penalización'); end if;
      ok := ok + 1;
    exception when others then fallos := fallos || (esc || ': ' || sqlerrm); end;

    -- E3 cancelación tardía del cliente: 10% = 85, 42.50 taller / 42.50 Tallerix
    esc := 'E3-' || i;
    begin
      select balance into w0 from public.wallets where company_id = c;
      j := public.api_crear_cita(c, v, ws, tarde);
      b := (j->>'id')::uuid;
      j := public.api_cancelar_cita(c, b);
      select balance into w1 from public.wallets where company_id = c;
      if (j->>'penalty')::numeric <> 85 or w0 - w1 <> 85 then fallos := fallos || (esc || ': penalización ' || (j->>'penalty')); end if;
      if (select count(*) from public.payment_splits s join public.payments p on p.id = s.payment_id where p.booking_id = b and s.amount = 42.5) <> 2 then
        fallos := fallos || (esc || ': reparto 50/50 incorrecto'); end if;
      ok := ok + 1;
    exception when others then fallos := fallos || (esc || ': ' || sqlerrm); end;

    -- E4 cancelación tardía del taller: crédito 42.50 al cliente y deuda 85 que se descuenta en el siguiente pago
    esc := 'E4-' || i;
    begin
      update public.workshop_deductions set remaining = 0 where workshop_id = t;
      select balance into w0 from public.wallets where company_id = c;
      j := public.api_crear_cita(c, v, ws, tarde);
      j := public.taller_cancelar_cita(t, (j->>'id')::uuid, 'Prueba');
      select balance into w1 from public.wallets where company_id = c;
      if (j->>'credit')::numeric <> 42.5 or w1 - w0 <> 42.5 then fallos := fallos || (esc || ': crédito incorrecto'); end if;
      j := public.api_crear_cita(c, v, ws, (d + time '13:00') at time zone 'America/Mexico_City');
      b := (j->>'id')::uuid;
      select qr_code into q from public.bookings where id = b;
      perform public.taller_checkin(t, q);
      insert into public.evidence (booking_id, workshop_id, kind, url, sha256) values (b, t, 'despues', 'demo://1', md5('a'||b)), (b, t, 'despues', 'demo://2', md5('b'||b));
      perform public.taller_terminar(t, b);
      perform public.api_aprobar_cita(b, 'suite');
      select sum(s.amount) into x from public.payment_splits s join public.payments p on p.id = s.payment_id where p.booking_id = b and s.recipient = 'taller';
      if x <> 850 - 59.5 - 85 then fallos := fallos || (esc || ': no descontó la deuda (' || x || ')'); end if;
      if exists (select 1 from public.workshop_deductions where workshop_id = t and remaining > 0) then fallos := fallos || (esc || ': deuda quedó abierta'); end if;
      ok := ok + 1;
    exception when others then fallos := fallos || (esc || ': ' || sqlerrm); end;

    -- E5 disputas: resolución a favor del cliente, del taller y parcial (rotando)
    esc := 'E5-' || i;
    begin
      select balance into w0 from public.wallets where company_id = c;
      j := public.api_crear_cita(c, v, ws, (d + time '15:00') at time zone 'America/Mexico_City');
      b := (j->>'id')::uuid;
      select qr_code into q from public.bookings where id = b;
      perform public.taller_checkin(t, q);
      insert into public.evidence (booking_id, workshop_id, kind, url, sha256) values (b, t, 'despues', 'demo://1', md5('x'||b)), (b, t, 'despues', 'demo://2', md5('y'||b));
      perform public.taller_terminar(t, b);
      perform public.api_abrir_disputa(c, b, 'No quedó bien', adm);
      begin perform public.api_aprobar_cita(b, 'suite'); fallos := fallos || (esc || ': aprobó una cita en disputa');
      exception when others then null; end;
      r := public.resolver_disputa(b, adm, (array['cliente','taller','parcial'])[1 + i % 3], case when i % 3 = 2 then 300 else 0 end, 'suite');
      select balance, frozen into w1, f1 from public.wallets where company_id = c;
      x := case (array['cliente','taller','parcial'])[1 + i % 3] when 'cliente' then 0 when 'taller' then 850 else 550 end;
      if w0 - w1 <> x then fallos := fallos || (esc || ': saldo tras disputa ' || (w0 - w1) || ' esperado ' || x); end if;
      ok := ok + 1;
    exception when others then fallos := fallos || (esc || ': ' || sqlerrm); end;

    -- E6 recargas: acreditar, rechazar y cancelar
    esc := 'E6-' || i;
    begin
      select balance into w0 from public.wallets where company_id = c;
      r := public.solicitar_recarga(c, 1000 * i, adm);
      if (r->>'reference') !~ '^TLX[0-9A-F]{7}$' then fallos := fallos || (esc || ': referencia inválida'); end if;
      perform public.resolver_recarga((r->>'id')::uuid, adm, true, 'suite');
      begin perform public.resolver_recarga((r->>'id')::uuid, adm, true); fallos := fallos || (esc || ': acreditó dos veces');
      exception when others then null; end;
      r := public.solicitar_recarga(c, 700, adm); perform public.resolver_recarga((r->>'id')::uuid, adm, false, 'No llegó');
      r := public.solicitar_recarga(c, 800, adm); perform public.cancelar_recarga(c, (r->>'id')::uuid);
      select balance into w1 from public.wallets where company_id = c;
      if w1 - w0 <> 1000 * i then fallos := fallos || (esc || ': saldo tras recargas ' || (w1 - w0)); end if;
      begin perform public.solicitar_recarga(c, 100, adm); fallos := fallos || (esc || ': aceptó recarga menor a 500');
      exception when others then null; end;
      ok := ok + 1;
    exception when others then fallos := fallos || (esc || ': ' || sqlerrm); end;

    -- E7 errores esperados
    esc := 'E7-' || i;
    begin
      begin perform public.api_crear_cita(c, v, ws, (d + time '22:00') at time zone 'America/Mexico_City'); fallos := fallos || (esc || ': aceptó fuera de horario');
      exception when others then if sqlerrm <> 'outside_schedule' then fallos := fallos || (esc || ': esperado outside_schedule, vino ' || sqlerrm); end if; end;
      perform public.api_crear_cita(c, v, ws, (d + time '17:00') at time zone 'America/Mexico_City');
      perform public.api_crear_cita(c, v, ws, (d + time '17:00') at time zone 'America/Mexico_City');
      begin perform public.api_crear_cita(c, v, ws, (d + time '17:00') at time zone 'America/Mexico_City'); fallos := fallos || (esc || ': sobrevendió el horario');
      exception when others then if sqlerrm <> 'slot_taken' then fallos := fallos || (esc || ': esperado slot_taken, vino ' || sqlerrm); end if; end;
      j := public.api_crear_cita(c, v, ws, (d + time '18:00') at time zone 'America/Mexico_City'); b := (j->>'id')::uuid;
      begin perform public.taller_terminar(t, b); fallos := fallos || (esc || ': terminó sin recibir');
      exception when others then null; end;
      select qr_code into q from public.bookings where id = b;
      perform public.taller_checkin(t, q);
      begin perform public.taller_terminar(t, b); fallos := fallos || (esc || ': terminó sin fotos');
      exception when others then if sqlerrm <> 'evidence_required' then fallos := fallos || (esc || ': esperado evidence_required'); end if; end;
      begin perform public.api_cancelar_cita(c, b); fallos := fallos || (esc || ': canceló una cita en proceso');
      exception when others then null; end;
      begin perform public.taller_checkin(t, 'ZZZZZZZZ'); fallos := fallos || (esc || ': aceptó un código falso');
      exception when others then null; end;
      ok := ok + 1;
    exception when others then fallos := fallos || (esc || ': ' || sqlerrm); end;
  end loop;

  -- E8 fondos insuficientes y tableros
  begin
    update public.wallets set balance = frozen + 100 where company_id = c;
    begin perform public.api_crear_cita(c, v, ws, ((now() at time zone 'America/Mexico_City')::date + 20 + time '10:00') at time zone 'America/Mexico_City');
      fallos := fallos || 'E8: aceptó sin saldo'::text;
    exception when others then if sqlerrm <> 'insufficient_funds' then fallos := fallos || ('E8: esperado insufficient_funds, vino ' || sqlerrm); end if; end;
    r := public.tablero_empresa(c, current_date - 30, current_date + 60);
    if (r->>'servicios')::int < 10 then fallos := fallos || ('E8: tablero empresa cuenta ' || (r->>'servicios')); end if;
    r := public.tablero_taller(t, current_date - 30, current_date + 60);
    if (r->>'ventas')::numeric <= 0 then fallos := fallos || 'E8: tablero taller sin ventas'::text; end if;
    ok := ok + 1;
  exception when others then fallos := fallos || ('E8: ' || sqlerrm); end;

  raise exception 'RESULTADO %', jsonb_build_object('escenarios_ok', ok, 'esperados', 71, 'fallos', to_jsonb(fallos));
end $$;
