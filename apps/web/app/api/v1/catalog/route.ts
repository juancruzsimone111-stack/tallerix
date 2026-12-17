import { ok, fail } from "@/lib/api";
export const dynamic = "force-dynamic";
import { db } from "@/lib/db";

/** Catálogo público de servicios con rango de precios de referencia. No requiere llave. */
export async function GET() {
  const { data, error } = await db()
    .from("service_catalog")
    .select("code, name, category, description, base_duration_min, price_min, price_max, fixed_price_eligible")
    .order("category");
  if (error) { console.error("catalog", error.message, error.code); return fail(500, "internal_error", "No se pudo leer el catálogo."); }
  return ok({ data });
}
