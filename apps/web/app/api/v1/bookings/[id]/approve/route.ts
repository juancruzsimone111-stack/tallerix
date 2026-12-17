import { after } from "next/server";
import { entregarPendientes } from "@/lib/webhooks";
import { auth, dbFail, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

/** Aprueba un servicio terminado: libera el pago al taller y activa la garantía de 15 días. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await auth(req, "bookings:write");
  if (isResponse(c)) return c;
  const { id } = await ctx.params;
  const { data: own } = await db().from("bookings").select("id").eq("id", id).eq("company_id", c.company_id).maybeSingle();
  if (!own) return fail(404, "booking_not_found", "La cita no existe o no pertenece a tu empresa.");
  const { data, error } = await db().rpc("api_aprobar_cita", { p_booking: id, p_actor: `api:${c.id}` });
  if (error) return dbFail(error.message);
  after(() => entregarPendientes());
  return ok(data);
}
