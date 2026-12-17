-- Saca las funciones auxiliares de RLS del esquema expuesto por la API.
create schema if not exists privado;
grant usage on schema privado to authenticated;
alter function public.es_miembro(uuid) set schema privado;
alter function public.es_dueno_taller(uuid) set schema privado;
alter function public.bloquear_cambios() set schema privado;
revoke execute on function privado.es_miembro(uuid) from public, anon;
revoke execute on function privado.es_dueno_taller(uuid) from public, anon;
grant execute on function privado.es_miembro(uuid) to authenticated;
grant execute on function privado.es_dueno_taller(uuid) to authenticated;
