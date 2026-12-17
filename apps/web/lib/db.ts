import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let admin: SupabaseClient | null = null;

/** Cliente con permisos de servidor. Nunca se usa en el navegador. */
export function db(): SupabaseClient {
  if (admin) return admin;
  const url = process.env.SUPABASE_URL;
  // Las llaves nunca llevan espacios ni saltos de línea: se limpian por si se pegaron partidas.
  const key = process.env.SUPABASE_SECRET_KEY?.replace(/\s+/g, "");
  if (!url || !key) throw new Error("Faltan SUPABASE_URL o SUPABASE_SECRET_KEY");
  admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}
