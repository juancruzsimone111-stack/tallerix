import { z } from "zod";
import { auth, body, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { clasificar } from "@/lib/ia";

const Entrada = z.object({
  vehicle_id: z.uuid(),
  description: z.string().min(5).max(1000),
  image_urls: z.array(z.url()).max(3).optional(),
});

/** Agente clasificador: describe el problema y recibe el servicio del catálogo sugerido. */
export async function POST(req: Request) {
  const c = await auth(req, "bookings:write");
  if (isResponse(c)) return c;
  const e = await body(req, Entrada);
  if (isResponse(e)) return e;

  const { data: v } = await db()
    .from("vehicles")
    .select("id, brand, model, year, mileage_km")
    .eq("company_id", c.company_id)
    .eq("id", e.vehicle_id)
    .maybeSingle();
  if (!v) return fail(404, "vehicle_not_found", "El vehículo no existe o no pertenece a tu empresa.");

  const { data: sol } = await db()
    .from("service_requests")
    .insert({ company_id: c.company_id, vehicle_id: v.id, input_type: e.image_urls?.length ? "foto" : "texto", description: e.description, image_urls: e.image_urls ?? [] })
    .select("id")
    .single();

  let r;
  try {
    r = await clasificar({ descripcion: e.description, vehiculo: v, imagenes: e.image_urls });
  } catch (err) {
    console.error("Clasificador", err);
    return fail(503, "ai_unavailable", "El diagnóstico con IA no está disponible. Usa el catálogo.");
  }

  const { data: serv } = await db().from("service_catalog").select("id, code, name, base_duration_min, price_min, price_max").eq("code", r.codigo).maybeSingle();
  await db().from("ai_decisions").insert({
    agent: "clasificador", subject_type: "service_request", subject_id: sol!.id, model: r.modelo,
    confidence: r.confianza, outcome: r.codigo, input: { description: e.description, images: e.image_urls ?? [] }, output: r,
    escalated: r.umbral === "catalogo",
  });
  if (serv) await db().from("service_requests").update({ catalog_id: serv.id, status: "clasificada" }).eq("id", sol!.id);

  return ok({
    id: sol!.id,
    service: serv ?? null,
    confidence: r.confianza,
    decision: r.umbral, // directo | confirmar | catalogo
    reason: r.razon,
    alternatives: r.alternativas,
  });
}
