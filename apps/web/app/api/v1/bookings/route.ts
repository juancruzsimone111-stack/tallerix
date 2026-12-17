import { after } from "next/server";
import { entregarPendientes } from "@/lib/webhooks";
import { z } from "zod";
import { auth, body, dbFail, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

const Nueva = z.object({
  vehicle_id: z.uuid(),
  workshop_service_id: z.uuid(),
  scheduled_at: z.iso.datetime({ offset: true }),
  external_ref: z.string().max(100).optional(),
  cost_center_id: z.uuid().optional(),
});

/** Crea una cita pagada con la cuenta corriente de la empresa. El monto queda congelado hasta aprobar. */
export async function POST(req: Request) {
  const c = await auth(req, "bookings:write");
  if (isResponse(c)) return c;
  const b = await body(req, Nueva);
  if (isResponse(b)) return b;

  const idem = req.headers.get("idempotency-key");
  if (idem && b.external_ref === undefined) b.external_ref = idem;
  if (b.external_ref) {
    const { data: prev } = await db().from("bookings").select("id").eq("company_id", c.company_id).eq("external_ref", b.external_ref).maybeSingle();
    if (prev) {
      const { data } = await db().rpc("api_cita", { p_booking: prev.id });
      return ok(data ?? { id: prev.id }, 200);
    }
  }

  const { data, error } = await db().rpc("api_crear_cita", {
    p_company: c.company_id,
    p_vehicle: b.vehicle_id,
    p_workshop_service: b.workshop_service_id,
    p_scheduled_at: b.scheduled_at,
    p_external_ref: b.external_ref ?? null,
    p_cost_center: b.cost_center_id ?? null,
  });
  if (error) return dbFail(error.message);
  after(() => entregarPendientes());
  return ok(data, 201);
}

export async function GET(req: Request) {
  const c = await auth(req, "bookings:read");
  if (isResponse(c)) return c;
  const u = new URL(req.url);
  const limit = Math.min(Number(u.searchParams.get("limit") ?? 50), 200);
  let q = db()
    .from("bookings")
    .select("id, status, external_ref, vehicle_id, price, scheduled_at, qr_code, approval_deadline, created_at, workshops(id, name), workshop_services(service_catalog(code, name))")
    .eq("company_id", c.company_id)
    .order("scheduled_at", { ascending: false })
    .limit(limit);
  const status = u.searchParams.get("status");
  if (status) q = q.eq("status", status);
  const vehicle = u.searchParams.get("vehicle_id");
  if (vehicle) q = q.eq("vehicle_id", vehicle);
  const { data, error } = await q;
  if (error) return fail(500, "internal_error", "No se pudieron leer las citas.");
  return ok({ data });
}
