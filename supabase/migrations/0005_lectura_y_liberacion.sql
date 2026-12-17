-- Lectura de una cita en formato API (solo servidor)
create or replace function public.api_cita(p_booking uuid) returns jsonb
language sql stable security definer set search_path = '' as $$ select privado.cita_json(p_booking); $$;
revoke execute on function public.api_cita(uuid) from public, anon, authenticated;
grant execute on function public.api_cita(uuid) to service_role;

-- Liberación automática del pago 24 h después del cierre sin disputa: cada 10 minutos
create extension if not exists pg_cron;
select cron.schedule('liberar-pagos-vencidos', '*/10 * * * *', $$ select public.liberar_vencidas(); $$);
