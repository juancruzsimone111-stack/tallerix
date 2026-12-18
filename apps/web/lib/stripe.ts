import Stripe from "stripe";

/** Cliente de Stripe (cuenta plataforma de Tallerix). Sin llave, devuelve null y la app usa el pago simulado. */
export function stripe() {
  const k = process.env.STRIPE_SECRET_KEY?.replace(/\s+/g, "");
  return k ? new Stripe(k) : null;
}

/** "real" con llave sk_live; "prueba" con sk_test (solo el equipo de Tallerix ve el botón de pago en prueba). */
export const modoStripe = () => (process.env.STRIPE_SECRET_KEY?.trim().startsWith("sk_live") ? "real" : "prueba");

export const SITIO = process.env.SITIO_URL ?? "https://tallerix.mx";
