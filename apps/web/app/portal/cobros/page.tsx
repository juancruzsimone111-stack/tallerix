import { fechaHora, pesos } from "@/components/app";
import { Kpi, Panel, Tabla, td } from "@/components/backoffice";
import { TIPO_COBRO, cobrosDelTaller } from "@/lib/cobros";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

export default async function CobrosPortal() {
  const { u, taller } = await requiereTaller();
  const { cobros, neto, comision, retenido, deudas } = await cobrosDelTaller(taller.id);
  const pendiente = deudas.reduce((t, d) => t + Number(d.remaining), 0);

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/cobros" titulo="Cobros" sub="Pagos liberados, comisiones y descuentos">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Neto liberado" valor={pesos(neto)} tono="ok" />
        <Kpi label="Comisiones Tallerix" valor={pesos(comision)} />
        <Kpi label="Retenido en citas" valor={pesos(retenido)} nota="Por aprobar del cliente" />
        <Kpi label="Descuentos pendientes" valor={pesos(pendiente)} tono={pendiente ? "warn" : undefined} />
      </div>
      <div className="mt-5 space-y-4">
        <Tabla columnas={["Fecha", "Servicio", "Precio", "Comisión", "Descuento", "Neto para ti"]} vacio={!cobros.length}>
          {cobros.map((p) => (
            <tr key={p.id}>
              <td className={td}>{p.fecha ? fechaHora(p.fecha) : "—"}</td>
              <td className={td}>{p.servicio}{p.tipo !== "servicio" && <span className="block text-[12px] text-warn-ink">{TIPO_COBRO[p.tipo]}</span>}</td>
              <td className={td}>{pesos(p.precio)}</td>
              <td className={td}>{p.comision > 0 ? pesos(p.comision) : "—"}</td>
              <td className={td}>{p.descuento > 0 ? pesos(p.descuento) : "—"}</td>
              <td className={`${td} font-bold text-ok-ink`}>{pesos(p.neto)}</td>
            </tr>
          ))}
        </Tabla>
        {deudas.length > 0 && (
          <Panel titulo="Historial de descuentos">
            <ul className="divide-y divide-line text-[14px]">
              {deudas.map((d) => (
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
