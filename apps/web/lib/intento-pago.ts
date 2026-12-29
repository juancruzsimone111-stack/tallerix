import { db } from "./db";
import { SITIO, stripe } from "./stripe";

export const pkStripe = () => process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || null;

/**
 * PaymentIntent para pagar una cita (o un adicional) dentro de Tallerix.
 * Reutiliza el mismo intento mientras siga abierto (idempotencia por cita/adicional).
 */
export async function intentoDePago(o: { cita: string; monto: number; descripcion: string; correo?: string | null; extra?: string }) {
  const s = stripe();
  if (!s || !pkStripe()) return null;
  const clave = `${o.extra ? `extra-${o.extra}` : `cita-${o.cita}`}-${Math.round(o.monto * 100)}`;
  try {
    const pi = await s.paymentIntents.create({
      amount: Math.round(o.monto * 100), currency: "mxn",
      automatic_payment_methods: { enabled: true },
      description: o.descripcion.slice(0, 200), receipt_email: o.correo ?? undefined,
      metadata: { booking: o.cita, ...(o.extra ? { extra: o.extra } : {}) }, transfer_group: o.cita,
    }, { idempotencyKey: `pi-${clave}-${Math.floor(Date.now() / (30 * 60_000))}` });
    if (!o.extra) await db().from("bookings").update({ slot_hold_until: new Date(Date.now() + 32 * 60_000).toISOString() }).eq("id", o.cita).eq("status", "pendiente_pago");
    return { secreto: pi.client_secret!, regreso: `${SITIO}/mi/citas/${o.cita}/pago${o.extra ? `?extra=${o.extra}` : ""}` };
  } catch (e) {
    console.error("payment intent", e instanceof Error ? e.message : e);
    return null;
  }
}
