import { NextResponse } from "next/server";
import { generateText } from "ai";
import * as Sentry from "@sentry/nextjs";
export const dynamic = "force-dynamic";

/** Chequeo de configuración. Nunca devuelve valores secretos, solo si existen y su tipo. */
export async function GET(req: Request) {
  const raw = process.env.SUPABASE_SECRET_KEY ?? "";
  const key = raw.replace(/\s+/g, "");
  const tipo = key.startsWith("sb_secret_") ? "secret" : key.startsWith("sb_publishable_") ? "publishable" : key ? "otro" : "falta";
  let db = "sin_probar";
  if (process.env.SUPABASE_URL && key) {
    try {
      const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/service_catalog?select=code&limit=1`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      db = r.ok ? "ok" : `error_${r.status}`;
    } catch { db = "sin_conexion"; }
  }
  // Stripe: solo tipo de llave y resultado de una llamada de lectura (nunca el valor ni el mensaje)
  const sraw = process.env.STRIPE_SECRET_KEY ?? "";
  const skey = sraw.replace(/\s+/g, "");
  const stipo = skey.startsWith("sk_test_") ? "prueba" : skey.startsWith("sk_live_") ? "real" : skey.startsWith("rk_") ? "restringida" : skey.startsWith("pk_") ? "publicable_por_error" : skey ? "otro" : "falta";
  let stripe = "sin_probar";
  if (skey) {
    try {
      const r = await fetch("https://api.stripe.com/v1/balance", { headers: { Authorization: `Bearer ${skey}` } });
      stripe = r.ok ? "ok" : `error_${r.status}`;
    } catch { stripe = "sin_conexion"; }
  }
  // Facturapi: llamada de lectura (lista de facturas, 1)
  const fk = (process.env.FACTURAPI_KEY ?? "").trim();
  let facturapi = fk ? "sin_probar" : "falta";
  if (fk) {
    try {
      const r = await fetch("https://www.facturapi.io/v2/invoices?limit=1", { headers: { Authorization: `Bearer ${fk}` } });
      facturapi = r.ok ? "ok" : `error_${r.status}`;
    } catch { facturapi = "sin_conexion"; }
  }
  // IA (AI Gateway): solo con ?ia=1 hace una llamada mínima con el modelo del clasificador
  const modelo = process.env.TALLERIX_MODELO_CLASIFICADOR ?? "anthropic/claude-haiku-5.5";
  let ia = "sin_probar";
  if (new URL(req.url).searchParams.get("ia") === "1") {
    try {
      const r = await generateText({ model: modelo, prompt: "Responde solo: ok", maxOutputTokens: 5 });
      ia = r.text ? "ok" : "sin_respuesta";
    } catch (e) { ia = "error: " + String((e as Error)?.name ?? "") + " · " + String((e as Error)?.message ?? "").replace(/(sk|vck|Bearer)[\w\- ]+/g, "***").slice(0, 220); }
  }
  // Sentry: con ?sentry=1 manda un mensaje de prueba
  let sentry = (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN) ? "configurado" : "falta";
  if (sentry === "configurado" && new URL(req.url).searchParams.get("sentry") === "1") {
    Sentry.captureMessage("Prueba de conexión desde /api/health", "info");
    sentry = (await Sentry.flush(3000)) ? "enviado" : "sin_confirmar";
  }
  const pk = (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").trim();
  return NextResponse.json({
    stripe_publicable: pk.startsWith("pk_test_") ? "prueba" : pk.startsWith("pk_live_") ? "real" : pk ? "otro" : "falta",
    resend_key: Boolean(process.env.RESEND_API_KEY),
    correo_remitente: Boolean(process.env.CORREO_REMITENTE),
    facturapi,
    ia,
    sentry,
    posthog: process.env.NEXT_PUBLIC_POSTHOG_KEY ? "configurado" : "falta",
    modelo_ia: modelo,
    stripe_key: stipo,
    stripe_key_ascii: /^[\x21-\x7e]*$/.test(skey),
    stripe,
    supabase_url: Boolean(process.env.SUPABASE_URL),
    supabase_key: tipo,
    supabase_key_largo: key.length,
    espacios_extra: raw !== key,
    cron_secret: Boolean(process.env.CRON_SECRET),
    db,
  });
}
