"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SITIO, stripe } from "@/lib/stripe";

export async function pagarPorLink(form: FormData) {
  const token = String(form.get("token") ?? "");
  const { data: b } = await db().from("bookings").select("id, status, price, slot_hold_until, workshops(name), workshop_services(service_catalog(name))").eq("pay_token", token).maybeSingle();
  const c = b as unknown as { id: string; status: string; price: number; slot_hold_until: string | null; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null } | null;
  const s = stripe();
  if (!c || !s || c.status !== "pendiente_pago" || !c.slot_hold_until || new Date(c.slot_hold_until) < new Date()) redirect(`/pagar/${token}?e=1`);
  const credito = Number((await db().rpc("aplicar_credito", { p_booking: c!.id })).data ?? 0);
  let url: string | null = null;
  try {
    const sesion = await s!.checkout.sessions.create({
      mode: "payment", locale: "es-419",
      line_items: [{ quantity: 1, price_data: { currency: "mxn", unit_amount: Math.round((Number(c!.price) - credito) * 100), product_data: { name: `${c!.workshop_services?.service_catalog?.name ?? "Servicio"} · ${c!.workshops?.name ?? ""}` } } }],
      payment_intent_data: { metadata: { booking: c!.id, via: "link" }, transfer_group: c!.id },
      metadata: { booking: c!.id },
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${SITIO}/pagar/${token}/listo?s={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITIO}/pagar/${token}`,
    }, { idempotencyKey: `checkout-link-${c!.id}-${Math.floor(Date.now() / 60000)}` });
    url = sesion.url;
  } catch (e) { console.error("checkout link", e instanceof Error ? e.message : e); }
  redirect(url ?? `/pagar/${token}?e=1`);
}
