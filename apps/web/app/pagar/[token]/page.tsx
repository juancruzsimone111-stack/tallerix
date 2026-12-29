import { redirect } from "next/navigation";
import { Pantalla, Tarjeta, fechaHora, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { db } from "@/lib/db";
import { pagarPorLink } from "./actions";

export const metadata = { title: "Pagar servicio · Tallerix", robots: { index: false } };

/** Página pública: alguien paga la cita de otra persona con el link que le compartieron. */
export default async function PagarPorLink({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { token } = await params;
  const q = await searchParams;
  if (!/^[A-Za-z0-9]{20,40}$/.test(token)) redirect("/");
  const { data: b } = await db().from("bookings").select("id, status, price, scheduled_at, slot_hold_until, workshops(name, address), workshop_services(service_catalog(name)), vehicles(brand, model)").eq("pay_token", token).maybeSingle();
  type B = { id: string; status: string; price: number; scheduled_at: string; slot_hold_until: string | null; workshops: { name: string; address: string } | null; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: { brand: string; model: string } | null };
  const c = b as unknown as B | null;
  const vigente = c && c.status === "pendiente_pago" && c.slot_hold_until && new Date(c.slot_hold_until) > new Date();
  return (
    <Pantalla titulo="Pagar servicio" sub="Te compartieron este link para pagar una cita en Tallerix">
      {q.ok ? <Tarjeta><p className="text-[16px] font-semibold">¡Listo, pago recibido!</p><p className="mt-1 text-[14px] text-ink-2">Avisamos a quien agendó. El dinero queda protegido y el taller lo recibe solo cuando se aprueba el trabajo.</p></Tarjeta>
      : !c ? <Tarjeta><p className="text-[15px]">Este link no existe.</p></Tarjeta>
      : !vigente ? <Tarjeta><p className="text-[15px]">{c.status === "pendiente_pago" ? "El link venció. Pide uno nuevo a quien agendó." : "Esta cita ya está pagada."}</p></Tarjeta>
      : (
        <Tarjeta>
          <p className="text-[13px] uppercase tracking-wide text-muted">{c.workshop_services?.service_catalog?.name}</p>
          <p className="mt-1 text-[16px] font-semibold">{c.vehicles ? `${c.vehicles.brand} ${c.vehicles.model}` : ""} · {fechaHora(c.scheduled_at)}</p>
          <p className="text-[14px] text-ink-2">{c.workshops?.name} · {c.workshops?.address}</p>
          <p className="cifra mt-3 text-[26px] font-semibold">{pesos(Number(c.price))}</p>
          <p className="mt-1 text-[13px] text-muted">IVA incluido. Precio cerrado. Tallerix guarda el pago hasta que se aprueba el trabajo; garantía de 90 días. Link válido hasta {fechaHora(c.slot_hold_until!)}.</p>
          {q.e && <p className="mt-2 text-[14px] font-semibold text-err-ink">No se pudo completar el pago. Intenta de nuevo.</p>}
          <form action={pagarPorLink} className="mt-4"><input type="hidden" name="token" value={token} /><BotonEnvio enviando="Abriendo pago seguro…">Pagar con tarjeta</BotonEnvio></form>
        </Tarjeta>
      )}
    </Pantalla>
  );
}
