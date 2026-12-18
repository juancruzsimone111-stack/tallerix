import Stripe from "stripe";

/** Cliente de Stripe (cuenta plataforma de Tallerix). Sin llave, devuelve null y la app usa el pago simulado. */
export function stripe() {
  const k = process.env.STRIPE_SECRET_KEY?.replace(/\s+/g, "");
  return k ? new Stripe(k) : null;
}

/** "real" solo con llave sk_live Y el interruptor STRIPE_COBRO_ACTIVO=si (decisión de Juanchi). Si no, "prueba":
 *  únicamente el equipo de Tallerix ve el botón de pago. */
export const modoStripe = () =>
  process.env.STRIPE_SECRET_KEY?.trim().startsWith("sk_live") && process.env.STRIPE_COBRO_ACTIVO === "si" ? "real" : "prueba";

export const SITIO = process.env.SITIO_URL ?? "https://tallerix.mx";
