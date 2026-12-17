import { auth, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await auth(req, "vehicles:read");
  if (isResponse(c)) return c;
  const { id } = await ctx.params;
  const { data } = await db()
    .from("vehicles")
    .select("id, fleet_code, brand, model, year, version, plate, vin, mileage_km, cost_center_id, created_at")
    .eq("company_id", c.company_id)
    .eq("id", id)
    .maybeSingle();
  if (!data) return fail(404, "vehicle_not_found", "El vehículo no existe o no pertenece a tu empresa.");
  return ok(data);
}
