# Tallerix

Marketplace B2B2C de mantenimiento vehicular: precio cerrado, pago protegido (escrow) e IA en todo el flujo.

Repositorio privado. Construido por Juan Cruz Simone + Claude.

## Estructura

- `apps/hub/` — Hub del proyecto (documentación viva). Se publica en Vercel, proyecto `tallerix`, detrás del login de Vercel.
- `docs/` — Documentos fuente (Documento de Producto v1, julio 2026).

Próximo: `apps/web` (Next.js: back office y web app) y `apps/mobile` (Expo).

## API pública (v1)

- Manual de integración: `/docs` en la app web.
- Especificación OpenAPI 3.1: `/api/v1/openapi.json` (fuente: `apps/web/lib/openapi.ts`).
- Base de datos: Supabase (`supabase/migrations/`). Las operaciones de dinero son funciones atómicas en Postgres
  (`api_crear_cita`, `api_cancelar_cita`, `api_aprobar_cita`, `api_abrir_disputa`, `taller_checkin`, `taller_terminar`)
  y la liberación automática a las 24 h corre cada 10 minutos con `pg_cron`.

Variables de entorno de `apps/web`: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`,
`TALLERIX_MODELO_CLASIFICADOR` (opcional; por defecto `anthropic/claude-haiku-5.5` vía Vercel AI Gateway).
