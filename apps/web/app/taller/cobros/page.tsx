import { Pantalla, Tarjeta, Titulo, Vacio, fechaHora, navTaller, pesos } from "@/components/app";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";

type Pago = { id: string; released_at: string | null; amount: number; bookings: { id: string; workshop_id: string; workshop_services: { service_catalog: { name: string } | null } | null } | null; payment_splits: { recipient: string; amount: number; rate: number }[] };

export default async function Cobros() {
  const { taller } = await requiereTaller();
  const [{ data: pagosRaw }, { data: deudas }, { data: retenidos }] = await Promise.all([
    db().from("payments").select("id, released_at, amount, bookings!inner(id, workshop_id, workshop_services(service_catalog(name))), payment_splits(recipient, amount, rate)")
      .eq("bookings.workshop_id", taller.id).eq("status", "liberado").order("released_at", { ascending: false }).limit(50),
    db().from("workshop_deductions").select("id, reason, amount, remaining, created_at").eq("workshop_id", taller.id).gt("remaining", 0),
    db().from("payments").select("amount, bookings!inner(workshop_id)").eq("bookings.workshop_id", taller.id).eq("status", "retenido"),
  ]);
  const pagos = (pagosRaw ?? []) as unknown as Pago[];
  const neto = (p: Pago) => p.payment_splits.filter((s) => s.recipient === "taller").reduce((t, s) => t + Number(s.amount), 0);
  const total = pagos.reduce((t, p) => t + neto(p), 0);
  const enCamino = (retenidos ?? []).reduce((t, p) => t + Number(p.amount), 0);

  return (
    <Pantalla titulo="Cobros" sub={taller.nombre} nav={navTaller} activo="/taller/cobros">
      <div className="grid grid-cols-2 gap-2">
        <Tarjeta><p className="text-[12px] font-bold uppercase text-muted">Liberado</p><p className="font-serif text-[22px] font-bold text-ind-d">{pesos(total)}</p></Tarjeta>
        <Tarjeta><p className="text-[12px] font-bold uppercase text-muted">Retenido en citas</p><p className="font-serif text-[22px] font-bold text-ind-d">{pesos(enCamino)}</p></Tarjeta>
      </div>

      {(deudas ?? []).length > 0 && (
        <>
          <Titulo>Descuentos pendientes</Titulo>
          {(deudas ?? []).map((d) => (
            <Tarjeta key={d.id} className="mb-2 border-warn-b">
              <b className="block text-[15px] text-warn-ink">{pesos(d.remaining)} por descontar</b>
              <span className="text-[13px] text-muted">{d.reason}</span>
            </Tarjeta>
          ))}
        </>
      )}

      <Titulo>Pagos liberados</Titulo>
      {pagos.length === 0 ? <Vacio>Aún no hay pagos liberados.</Vacio> : (
        <div className="space-y-2">
          {pagos.map((p) => {
            const desc = p.payment_splits.filter((s) => s.recipient === "tallerix" && Number(s.rate) === 0).reduce((t, s) => t + Number(s.amount), 0);
            const com = p.payment_splits.filter((s) => s.recipient === "tallerix" && Number(s.rate) > 0).reduce((t, s) => t + Number(s.amount), 0);
            return (
              <Tarjeta key={p.id}>
                <div className="flex justify-between"><b className="text-[15px]">{p.bookings?.workshop_services?.service_catalog?.name}</b><b className="text-ok-ink">{pesos(neto(p))}</b></div>
                <p className="text-[13px] text-muted">
                  {p.released_at ? fechaHora(p.released_at) : ""} · servicio {pesos(p.amount)} · comisión {pesos(com)}{desc > 0 ? ` · descuento ${pesos(desc)}` : ""}
                </p>
              </Tarjeta>
            );
          })}
        </div>
      )}
    </Pantalla>
  );
}
