import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

/** Chequeo de configuración. Nunca devuelve valores secretos, solo si existen y su tipo. */
export async function GET() {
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
  return NextResponse.json({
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
