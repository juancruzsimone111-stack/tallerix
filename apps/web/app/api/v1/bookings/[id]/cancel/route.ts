import { after } from "next/server";
import { entregarPendientes } from "@/lib/webhooks";
import { auth, dbFail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

/** Cancela una cita confirmada. Con menos de 24 h se cobra el 10% del servicio como penalización. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await auth(req, "bookings:write");
  if (isResponse(c)) return c;
  const { id } = await ctx.params;
  const { data, error } = await db().rpc("api_cancelar_cita", { p_company: c.company_id, p_booking: id });
  if (error) return dbFail(error.message);
  after(() => entregarPendientes());
  return ok(data);
}
