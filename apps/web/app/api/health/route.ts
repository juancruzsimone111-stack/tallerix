import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

/** Chequeo de configuración. Nunca devuelve valores secretos, solo si existen y su tipo. */
export async function GET() {
  const key = process.env.SUPABASE_SECRET_KEY ?? "";
  const tipo = key.startsWith("sb_secret_") ? "secret" : key.startsWith("sb_publishable_") ? "publishable" : key ? "otro" : "falta";
  let db = "sin_probar";
  if (process.env.SUPABASE_URL && key) {
    try {
      const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/service_catalog?select=code&limit=1`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      db = r.ok ? "ok" : `error_${r.status}`;
    } catch (e) { db = "sin_conexion: " + (e instanceof Error ? `${e.message} ${(e as { cause?: { message?: string } }).cause?.message ?? ""}` : "desconocido"); }
  }
  return NextResponse.json({
    supabase_url: Boolean(process.env.SUPABASE_URL),
    supabase_key: tipo,
    supabase_key_largo: key.length,
    espacios_extra: key !== key.trim(),
    cron_secret: Boolean(process.env.CRON_SECRET),
    db,
  });
}
