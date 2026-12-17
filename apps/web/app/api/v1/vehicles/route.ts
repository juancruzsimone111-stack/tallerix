import { z } from "zod";
import { auth, body, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

const campos = "id, fleet_code, brand, model, year, version, plate, vin, mileage_km, cost_center_id, created_at";

export async function GET(req: Request) {
  const c = await auth(req, "vehicles:read");
  if (isResponse(c)) return c;
  const url = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 200);
  const after = url.searchParams.get("starting_after");
  let q = db().from("vehicles").select(campos).eq("company_id", c.company_id).order("id").limit(limit + 1);
  if (after) q = q.gt("id", after);
  const { data, error } = await q;
  if (error) return fail(500, "internal_error", "No se pudieron leer los vehículos.");
  return ok({ data: data.slice(0, limit), has_more: data.length > limit });
}

const Nuevo = z.object({
  fleet_code: z.string().max(40).optional(),
  brand: z.string().min(1).max(40),
  model: z.string().min(1).max(60),
  year: z.number().int().min(1980).max(2100),
  version: z.string().max(60).optional(),
  plate: z.string().max(15).optional(),
  vin: z.string().length(17).optional(),
  mileage_km: z.number().int().min(0).optional(),
  cost_center_id: z.uuid().optional(),
});

export async function POST(req: Request) {
  const c = await auth(req, "vehicles:write");
  if (isResponse(c)) return c;
  const v = await body(req, Nuevo);
  if (isResponse(v)) return v;
  const { data, error } = await db().from("vehicles").insert({ ...v, company_id: c.company_id }).select(campos).single();
  if (error) return fail(400, "invalid_request", "No se pudo registrar el vehículo.");
  return ok(data, 201);
}
