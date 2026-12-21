-- El nivel fijado a mano por Tallerix no se pisa con el cálculo automático del score
alter table public.workshops add column if not exists tier_locked boolean not null default false;
-- privado.actualizar_score respeta tier_locked (aplicada en Supabase como 0027_nivel_manual)
