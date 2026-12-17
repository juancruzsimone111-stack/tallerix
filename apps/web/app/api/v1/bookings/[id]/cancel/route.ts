import { after } from "next/server";
import { entregarPendientes } from "@/lib/webhooks";
import { auth, dbFail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

/** Cancela una cita confirmada. Con 24 h o más de anticipación se libera el saldo sin penalización. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await auth(req, "bookings:write");
  if (isResponse(c)) return c;
  const { id } = await ctx.params;
  const { data, error } = await db().rpc("api_cancelar_cita", { p_company: c.company_id, p_booking: id });
  if (error) return dbFail(error.message);
  after(() => entregarPendientes());
  return ok(data);
}
