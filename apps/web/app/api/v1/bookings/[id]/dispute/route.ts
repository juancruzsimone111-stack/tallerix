import { after } from "next/server";
import { entregarPendientes } from "@/lib/webhooks";
import { z } from "zod";
import { auth, body, dbFail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

const Disputa = z.object({ reason: z.string().min(10).max(2000) });

/** Abre una disputa dentro de las 24 h posteriores al cierre. El pago queda congelado hasta resolver. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await auth(req, "bookings:write");
  if (isResponse(c)) return c;
  const d = await body(req, Disputa);
  if (isResponse(d)) return d;
  const { id } = await ctx.params;
  const { data, error } = await db().rpc("api_abrir_disputa", { p_company: c.company_id, p_booking: id, p_reason: d.reason });
  if (error) return dbFail(error.message);
  after(() => entregarPendientes());
  return ok(data, 201);
}
