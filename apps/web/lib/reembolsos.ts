import { db } from "./db";
import { stripe } from "./stripe";

/**
 * Devuelve al momento lo que corresponde de una cita pagada con tarjeta (precio menos el cargo por cancelar tarde).
 * Guarda la referencia de Stripe para mostrar el comprobante. Los pagos simulados (demo) no tocan Stripe.
 */
export async function reembolsarCita(bookingId: string) {
  const { data: p } = await db().from("payments").select("id, amount, provider, provider_ref, refund_ref").eq("booking_id", bookingId).maybeSingle();
  if (!p || p.refund_ref || p.provider !== "stripe" || !p.provider_ref?.startsWith("pi_")) return null;
  const { data: pen } = await db().from("penalties").select("amount, target").eq("booking_id", bookingId);
  const cargo = (pen ?? []).filter((x) => x.target !== "taller").reduce((s, x) => s + Number(x.amount), 0);
  const monto = Math.max(0, Number(p.amount) - cargo);
  if (!monto) return null;
  const s = stripe();
  if (!s) return null;
  try {
    const r = await s.refunds.create(
      { payment_intent: p.provider_ref, amount: Math.round(monto * 100), reason: "requested_by_customer", metadata: { booking: bookingId } },
      { idempotencyKey: `refund-cancel-${bookingId}` },
    );
    await db().from("payments").update({ refund_ref: r.id, refund_amount: monto, refunded_at: new Date().toISOString() }).eq("id", p.id);
    return r.id;
  } catch (e) {
    console.error("reembolso", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Enlace al recibo de Stripe del cargo (muestra también las devoluciones). */
export async function comprobanteDevolucion(bookingId: string) {
  const { data: p } = await db().from("payments").select("provider_ref, refund_ref").eq("booking_id", bookingId).maybeSingle();
  if (!p?.refund_ref || !p.provider_ref?.startsWith("pi_")) return null;
  const s = stripe();
  if (!s) return null;
  try {
    const pi = await s.paymentIntents.retrieve(p.provider_ref, { expand: ["latest_charge"] });
    const ch = pi.latest_charge;
    return typeof ch === "object" && ch ? ch.receipt_url ?? null : null;
  } catch {
    return null;
  }
}
