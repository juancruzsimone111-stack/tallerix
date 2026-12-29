import { NextResponse } from "next/server";
import { avisarCliente } from "@/lib/avisos";
import { db } from "@/lib/db";
import { SITIO, stripe } from "@/lib/stripe";

/** Regreso del pago por link: se verifica con Stripe y se confirma la cita. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ir = (q: string) => NextResponse.redirect(`${SITIO}/pagar/${token}?${q}`, 303);
  const sid = new URL(req.url).searchParams.get("s") ?? "";
  const s = stripe();
  const { data: b } = await db().from("bookings").select("id, status").eq("pay_token", token).maybeSingle();
  if (!b || !s || !sid.startsWith("cs_")) return ir("e=1");
  if (b.status !== "pendiente_pago") return ir("ok=1");
  const sesion = await s.checkout.sessions.retrieve(sid).catch(() => null);
  if (!sesion || sesion.payment_status !== "paid" || sesion.metadata?.booking !== b.id) return ir("e=1");
  const pi = typeof sesion.payment_intent === "string" ? sesion.payment_intent : sesion.payment_intent?.id ?? sid;
  const { error } = await db().rpc("confirmar_pago_cita", { p_booking: b.id, p_provider_ref: pi });
  if (error) {
    await s.refunds.create({ payment_intent: pi, reason: "requested_by_customer", metadata: { booking: b.id, motivo: "apartado_vencido" } }, { idempotencyKey: `refund-${pi}` }).catch(() => null);
    return ir("e=1");
  }
  await db().from("bookings").update({ pay_token: null }).eq("id", b.id);
  await avisarCliente(b.id, "confirmada");
  return ir("ok=1");
}
