# Tallerix — contexto para Claude

- Producto: marketplace B2B2C de mantenimiento vehicular (cliente final, taller, flota). Mercado inicial CDMX.
- Pilares: precio cerrado, escrow con Stripe Connect, 5 agentes de IA, garantía de 15 días.
- Modelo: bootstrap, sin ronda. Equipo: Juanchi (sin sueldo) + 2 contrataciones activadas por ingreso.
- Keko es cliente ancla y paga 0%; la comisión la paga el taller.
- Identidad (decidido 17-dic-2026, reemplaza Electric Indigo): sistema "Sello". Papel #F5F3EE, tinta #0E1726, señal #FF5A1F (<5% de la pantalla), acero #5B6472, línea #DCD8CF; violeta #5B4BC4 solo para IA. Logo: "tallerix" en Schibsted Grotesk con tuerca hexagonal como punto de la i. Figma: Afnb2V3l9cc6z5gcbkQRFg, página "Dirección 2 · Sello".
- Modo oscuro: fondo tinta, texto papel. Sigue el modo del celular, con cambio manual en Perfil. Tokens en apps/web/app/globals.css.
- Formato (decidido 17-dic-2026): web app instalable (PWA) para clientes, conductores y empresas en Fase 0 y Fase 1, sin cambio entre fases. Talleres: portal web para computadora, tablet y celular. Sin apps nativas por ahora.
- Avisos críticos (cita, servicio terminado, ventana de 24 h para aprobar): WhatsApp Business. Email como respaldo (Resend).
- Stack: Next.js en Vercel (apps/web), Supabase, Stripe Connect, Claude API, Resend, Sentry, PostHog.
- Español de México (tú). Tipografías: Schibsted Grotesk (todo) e IBM Plex Mono (precios, folios, códigos).
- Reglas: todo en español. Pagos, autorizaciones y datos sensibles siempre con autorización de Juanchi.
- Fuente de verdad del producto: `docs/documento-producto-v1.md` y `apps/hub/index.html`.
- Decisiones 17-dic-2026: cada taller pone su precio y ve una referencia de mercado (barato/en rango/caro); en la búsqueda aparecen todos los talleres activos ordenados por score; OTP de 6 dígitos (Supabase no permite 5; decidido 17-dic); apartado de horario de 15 min.
