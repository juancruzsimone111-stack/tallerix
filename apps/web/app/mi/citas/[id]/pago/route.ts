import { NextResponse } from "next/server";
import { avisarCliente } from "@/lib/avisos";
import { cita } from "@/lib/citas";
import { db } from "@/lib/db";
import { usuarioActual } from "@/lib/sesion";
import { SITIO, stripe } from "@/lib/stripe";

/** Regreso de Stripe Checkout: se verifica el pago directo con Stripe (no se confía en la URL) y se confirma la cita. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ir = (q: string) => NextResponse.redirect(`${SITIO}/mi/citas/${id}?${q}`, 303);
  const u = await usuarioActual();
  if (!u) return NextResponse.redirect(`${SITIO}/entrar?destino=/mi/citas/${id}`, 303);
  const c = await cita(id, { cliente: u.id });
  const s = stripe();
  const sid = new URL(req.url).searchParams.get("s") ?? "";
  if (!c || !s || !sid.startsWith("cs_")) return ir("e=pago_no_confirmado");
  const extra = new URL(req.url).searchParams.get("extra");
  if (!extra && c.status !== "pendiente_pago" && c.status !== "cancelada") return ir("ok=pagada");

  const sesion = await s.checkout.sessions.retrieve(sid).catch(() => null);
  if (!sesion || sesion.metadata?.booking !== id || sesion.payment_status !== "paid") return ir("e=pago_no_confirmado");
  const pi = typeof sesion.payment_intent === "string" ? sesion.payment_intent : sesion.payment_intent?.id ?? sid;

  if (extra) {
    if (sesion.metadata?.extra !== extra) return ir("e=pago_no_confirmado");
    const { error: ex } = await db().rpc("confirmar_pago_extra", { p_extra: extra, p_provider_ref: pi });
    if (ex && !/invalid_state/.test(ex.message)) {
      console.error("confirmar_pago_extra", ex.message);
      await s.refunds.create({ payment_intent: pi, metadata: { booking: id, extra, motivo: "no_aplicado" } }, { idempotencyKey: `refund-${pi}` }).catch(() => null);
      return ir("e=pago_no_confirmado");
    }
    return ir("ok=extra_aprobado");
  }
  const { error } = await db().rpc("confirmar_pago_cita", { p_booking: id, p_provider_ref: pi });
  if (error) {
    // El apartado venció mientras pagaba: se devuelve el dinero completo
    console.error("confirmar_pago_cita", error.message);
    await s.refunds.create({ payment_intent: pi, reason: "requested_by_customer", metadata: { booking: id, motivo: "apartado_vencido" } }, { idempotencyKey: `refund-${pi}` }).catch((e) => console.error("refund", e?.message));
    return ir("e=apartado_vencido");
  }
  await avisarCliente(id, "confirmada");
  return ir("ok=pagada");
}
