import { after } from "next/server";
import { entregarPendientes } from "@/lib/webhooks";
import { auth, dbFail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

/** Cancela una cita confirmada. Requiere `reason` (motivo). Con menos de 24 h se cobra el 10% del servicio como penalización. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await auth(req, "bookings:write");
  if (isResponse(c)) return c;
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { reason?: unknown };
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : "";
  if (reason.length < 3) return dbFail("motivo_requerido");
  const { data, error } = await db().rpc("api_cancelar_cita", { p_company: c.company_id, p_booking: id, p_reason: reason });
  if (error) return dbFail(error.message);
  after(() => entregarPendientes());
  return ok(data);
}
