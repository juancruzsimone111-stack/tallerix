import { pesos } from "@/components/app";
import { Panel, Tabla, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { ShellFlota } from "../shell";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export default async function Facturas() {
  const { u, empresa } = await requiereAdminEmpresa();
  const [{ data: facturas }, { data: aprobadas }] = await Promise.all([
    db().from("invoices").select("id, period, total, pdf_url, xml_url, status").eq("company_id", empresa.id).order("period", { ascending: false }),
    db().from("bookings").select("price, approved_at").eq("company_id", empresa.id).eq("status", "aprobada").not("approved_at", "is", null),
  ]);
  // Consumo por mes (base para la factura mensual consolidada)
  const porMes = new Map<string, { total: number; n: number }>();
  for (const b of aprobadas ?? []) {
    const k = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit" }).format(new Date(b.approved_at!));
    const x = porMes.get(k) ?? { total: 0, n: 0 };
    porMes.set(k, { total: x.total + Number(b.price), n: x.n + 1 });
  }
  const meses = [...porMes.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/facturas" titulo="Facturas" sub="Cada taller factura su servicio; Tallerix solo factura penalizaciones">
      <div className="space-y-4">
        <Tabla columnas={["Periodo", "Total", "Estado", "Archivos"]} vacio={!facturas?.length}>
          {(facturas ?? []).map((f) => (
            <tr key={f.id}>
              <td className={td}>{MESES[Number(f.period.slice(5, 7)) - 1]} {f.period.slice(0, 4)}</td>
              <td className={td}>{pesos(f.total)}</td>
              <td className={td}>{f.status}</td>
              <td className={td}>{f.pdf_url && <a href={f.pdf_url} className="mr-3 font-bold text-link">PDF</a>}{f.xml_url && <a href={f.xml_url} className="font-bold text-link">XML</a>}</td>
            </tr>
          ))}
        </Tabla>
        <Panel titulo="Cómo se factura">
          <ol className="list-decimal space-y-1 pl-5 text-[14px] text-ink-2">
            <li>Al aprobar un servicio, el <b>taller</b> emite el CFDI a nombre de tu empresa con los datos fiscales de Configuración. Lo ves en cada orden de trabajo.</li>
            <li><b>Tallerix</b> no factura servicios: solo te factura las penalizaciones por cancelación tardía (si las hubo), por mes.</li>
            <li>Si necesitas un concentrado mensual, exporta las órdenes del mes a Excel desde Órdenes de trabajo.</li>
          </ol>
        </Panel>
        <Panel titulo="Consumo por mes (para conciliar)">
          {meses.length === 0 ? <p className="text-[14px] text-muted">Aún no hay servicios aprobados.</p> : (
            <ul className="divide-y divide-line">
              {meses.map(([k, v]) => (
                <li key={k} className="flex justify-between py-2.5 text-[15px]">
                  <span>{MESES[Number(k.slice(5)) - 1]} {k.slice(0, 4)} · {v.n} servicios</span><b>{pesos(v.total)}</b>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[13px] text-muted">Tabla de arriba: facturas que Tallerix te emitió (penalizaciones).</p>
        </Panel>
      </div>
    </ShellFlota>
  );
}
