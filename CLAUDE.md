# Tallerix — contexto para Claude

- Producto: marketplace B2B2C de mantenimiento vehicular (cliente final, taller, flota). Mercado inicial CDMX.
- Pilares: precio cerrado, escrow con Stripe Connect, 5 agentes de IA, garantía de 15 días.
- Modelo: bootstrap, sin ronda. Equipo: Juanchi (sin sueldo) + 2 contrataciones activadas por ingreso.
- Keko es cliente ancla y paga 0%; la comisión la paga el taller.
- Identidad: Electric Indigo #4F46E5; violeta #7C3AED solo para IA.
- Colores (decidido 17-dic-2026): modo claro = Opción B (banda índigo en cabecera, cuerpo claro); modo oscuro = Opción C (índigo profundo #1E1B4B). Sigue el modo del celular, con cambio manual en Perfil. Tokens en apps/web/app/globals.css.
- Formato (decidido 17-dic-2026): web app instalable (PWA) para clientes, conductores y empresas en Fase 0 y Fase 1, sin cambio entre fases. Talleres: portal web para computadora, tablet y celular. Sin apps nativas por ahora.
- Avisos críticos (cita, servicio terminado, ventana de 24 h para aprobar): WhatsApp Business. Email como respaldo (Resend).
- Stack: Next.js en Vercel (apps/web), Supabase, Stripe Connect, Claude API, Resend, Sentry, PostHog.
- Español de México (tú). Tipografías: Caladea (títulos) y Carlito (texto).
- Reglas: todo en español. Pagos, autorizaciones y datos sensibles siempre con autorización de Juanchi.
- Fuente de verdad del producto: `docs/documento-producto-v1.md` y `apps/hub/index.html`.
