import { fechaHora, pesos } from "@/components/app";
import { Kpi, Panel, Tabla, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

type Pago = { id: string; released_at: string | null; amount: number; status: string;
  bookings: { id: string; scheduled_at: string; workshop_services: { service_catalog: { name: string } | null } | null } | null;
  payment_splits: { recipient: string; amount: number; rate: number }[] };

export default async function CobrosPortal() {
  const { u, taller } = await requiereTaller();
  const [{ data: pagosRaw }, { data: deudas }, { data: retenidos }] = await Promise.all([
    db().from("payments").select("id, released_at, amount, status, bookings!inner(id, scheduled_at, workshop_id, workshop_services(service_catalog(name))), payment_splits(recipient, amount, rate)")
      .eq("bookings.workshop_id", taller.id).in("status", ["liberado", "reembolso_parcial"]).order("released_at", { ascending: false }).limit(200),
    db().from("workshop_deductions").select("id, reason, amount, remaining, created_at").eq("workshop_id", taller.id).order("created_at", { ascending: false }),
    db().from("payments").select("amount, bookings!inner(workshop_id)").eq("bookings.workshop_id", taller.id).eq("status", "retenido"),
  ]);
  const pagos = (pagosRaw ?? []) as unknown as Pago[];
  const suma = (p: Pago, f: (s: Pago["payment_splits"][number]) => boolean) => p.payment_splits.filter(f).reduce((t, s) => t + Number(s.amount), 0);
  const neto = pagos.reduce((t, p) => t + suma(p, (s) => s.recipient === "taller"), 0);
  const comision = pagos.reduce((t, p) => t + suma(p, (s) => s.recipient === "tallerix" && Number(s.rate) > 0), 0);
  const pendiente = (deudas ?? []).reduce((t, d) => t + Number(d.remaining), 0);

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/cobros" titulo="Cobros" sub="Pagos liberados, comisiones y descuentos">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Neto liberado" valor={pesos(neto)} tono="ok" />
        <Kpi label="Comisiones Tallerix" valor={pesos(comision)} />
        <Kpi label="Retenido en citas" valor={pesos((retenidos ?? []).reduce((t, p) => t + Number(p.amount), 0))} nota="Por aprobar del cliente" />
        <Kpi label="Descuentos pendientes" valor={pesos(pendiente)} tono={pendiente ? "warn" : undefined} />
      </div>
      <div className="mt-5 space-y-4">
        <Tabla columnas={["Liberado", "Servicio", "Precio", "Comisión", "Descuento", "Neto para ti"]} vacio={!pagos.length}>
          {pagos.map((p) => (
            <tr key={p.id}>
              <td className={td}>{p.released_at ? fechaHora(p.released_at) : "—"}</td>
              <td className={td}>{p.bookings?.workshop_services?.service_catalog?.name}{p.status === "reembolso_parcial" && <span className="block text-[12px] text-warn-ink">Disputa con reembolso parcial</span>}</td>
              <td className={td}>{pesos(p.amount)}</td>
              <td className={td}>{pesos(suma(p, (s) => s.recipient === "tallerix" && Number(s.rate) > 0))}</td>
              <td className={td}>{pesos(suma(p, (s) => s.recipient === "tallerix" && Number(s.rate) === 0))}</td>
              <td className={`${td} font-bold text-ok-ink`}>{pesos(suma(p, (s) => s.recipient === "taller"))}</td>
            </tr>
          ))}
        </Tabla>
        {(deudas ?? []).length > 0 && (
          <Panel titulo="Historial de descuentos">
            <ul className="divide-y divide-line text-[14px]">
              {(deudas ?? []).map((d) => (
                <li key={d.id} className="flex justify-between gap-3 py-2.5">
                  <span>{d.reason}<span className="block text-[12px] text-muted">{fechaHora(d.created_at)}</span></span>
                  <b className={Number(d.remaining) > 0 ? "text-warn-ink" : "text-muted"}>{Number(d.remaining) > 0 ? `${pesos(d.remaining)} por descontar` : `${pesos(d.amount)} saldado`}</b>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </ShellPortal>
  );
}
