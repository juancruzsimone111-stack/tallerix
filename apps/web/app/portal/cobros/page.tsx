import { Aviso, fechaHora, pesos } from "@/components/app";
import { CuentaBancaria, ExplicacionSat, TablaPagos } from "@/components/pagos-taller";
import { cuentasDelTaller, pagosDelTaller, tasasRetencion } from "@/lib/pagos-taller";
import { Kpi, Panel, Tabla, btn2, td } from "@/components/backoffice";
import { DIAS_DEPOSITO, masDiasHabiles } from "@/lib/dinero";
import { db } from "@/lib/db";
import { TIPO_COBRO, cobrosDelTaller } from "@/lib/cobros";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

export default async function CobrosPortal({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const q = await searchParams;
  const { u, taller } = await requiereTaller();
  const [cuentas, pagos, tasas] = await Promise.all([cuentasDelTaller(taller.id), pagosDelTaller(taller.id), tasasRetencion()]);
  const porTransferir = pagos.filter((p) => p.status !== "pagado").reduce((t, p) => t + p.net, 0);
  const { cobros, neto, comision, retenido, deudas } = await cobrosDelTaller(taller.id);
  const pendiente = deudas.reduce((t, d) => t + Number(d.remaining), 0);
  const { data: facturas } = await db().from("workshop_invoices").select("id, period, kind, total, facturapi_id, status").eq("workshop_id", taller.id).order("period", { ascending: false }).limit(24).then((r) => r, () => ({ data: [] as { id: string; period: string; kind: string; total: number; facturapi_id: string | null; status: string }[] }));

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/cobros" titulo="Cobros" sub="Pagos liberados, comisiones y descuentos"
      acciones={<a href="/portal/cobros/excel" className={btn2}>Exportar a Excel</a>}>
      <Aviso error={q.e} ok={q.ok} />
      <div className="mb-5 space-y-4">
        <CuentaBancaria {...cuentas} puedeEditar={taller.rol === "dueno"} volver="/portal/cobros" />
        <Panel titulo={`Transferencias a tu cuenta${porTransferir ? ` · ${pesos(porTransferir)} por transferir` : ""}`}><TablaPagos pagos={pagos} /></Panel>
        <ExplicacionSat tasas={tasas} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Neto liberado" valor={pesos(neto)} tono="ok" />
        <Kpi label="Comisiones Tallerix" valor={pesos(comision)} />
        <Kpi label="Retenido en citas" valor={pesos(retenido)} nota="Por aprobar del cliente" />
        <Kpi label="Descuentos pendientes" valor={pesos(pendiente)} tono={pendiente ? "warn" : undefined} />
      </div>
      <div className="mt-5 space-y-4">
        <Tabla columnas={["Liberado", "Depósito", "Orden", "Servicio", "Cobro al cliente", "Comisión", "Descuento", "Neto para ti"]} vacio={!cobros.length}>
          {cobros.map((p) => (
            <tr key={p.id}>
              <td className={`${td} whitespace-nowrap`}>{p.fecha ? fechaHora(p.fecha) : "—"}</td>
              <td className={`${td} whitespace-nowrap`}>{p.fecha ? fechaHora(masDiasHabiles(p.fecha, DIAS_DEPOSITO).toISOString()).replace(/ \d\d:\d\d$/, "") : "—"}</td>
              <td className={`${td} cifra`}>{p.cita ? <a href={`/taller/citas/${p.cita}`} className="font-bold text-link">{p.orden ?? "Ver"}</a> : "—"}</td>
              <td className={td}>{p.servicio}{p.tipo !== "servicio" && <span className="block text-[12px] text-warn-ink">{TIPO_COBRO[p.tipo]}</span>}</td>
              <td className={td}>{pesos(p.precio)}</td>
              <td className={td}>{p.comision > 0 ? pesos(p.comision) : "—"}</td>
              <td className={td}>{p.descuento > 0 ? pesos(p.descuento) : "—"}</td>
              <td className={`${td} font-bold text-ok-ink`}>{pesos(p.neto)}</td>
            </tr>
          ))}
        </Tabla>
        <Panel titulo="Facturas de Tallerix (comisiones y penalizaciones)">
          {!(facturas ?? []).length ? <p className="text-[14px] text-muted">Tallerix te emite un CFDI mensual por las comisiones cobradas y, si las hubo, por penalizaciones. Aparecerán aquí con su PDF y XML. Tú facturas cada servicio a tu cliente.</p> : (
            <ul className="divide-y divide-line text-[14px]">
              {(facturas ?? []).map((f) => <li key={f.id} className="flex justify-between py-2.5"><span>{f.period} · {f.kind === "comision" ? "Comisiones" : "Penalizaciones"}</span><span className="flex gap-3"><b className="cifra">{pesos(f.total)}</b>{f.facturapi_id && <><a href={`/admin/facturacion/descarga?id=${f.facturapi_id}&f=pdf`} className="font-bold text-link">PDF</a><a href={`/admin/facturacion/descarga?id=${f.facturapi_id}&f=xml`} className="font-bold text-link">XML</a></>}</span></li>)}
            </ul>
          )}
        </Panel>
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
