import { auth, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const c = await auth(req, "bookings:read");
  if (isResponse(c)) return c;
  const { id } = await ctx.params;
  const { data: own } = await db().from("bookings").select("id").eq("id", id).eq("company_id", c.company_id).maybeSingle();
  if (!own) return fail(404, "booking_not_found", "La cita no existe o no pertenece a tu empresa.");
  const [{ data: cita }, { data: evidencia }, { data: checklist }] = await Promise.all([
    db().rpc("api_cita", { p_booking: id }),
    db().from("evidence").select("kind, url, ai_validated, created_at").eq("booking_id", id),
    db().from("checklist_items").select("position, label, done_at").eq("booking_id", id).order("position"),
  ]);
  return ok({ ...cita, evidence: evidencia ?? [], checklist: checklist ?? [] });
}
