-- Las invitaciones a talleres y al equipo de Tallerix se aceptan solas al entrar con ese correo
alter table public.staff_invites add column if not exists expires_at timestamptz default (now() + interval '7 days'), add column if not exists revoked_at timestamptz;
-- (función aceptar_invitaciones actualizada: empresas con vencimiento y revocación, talleres y staff; ver migración aplicada 0026_invitaciones_taller_y_staff)
