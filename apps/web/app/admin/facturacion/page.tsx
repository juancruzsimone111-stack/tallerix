import { Aviso, pesos } from "@/components/app";
import { Panel, Tabla, btn, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { CLAVE_SAT, enlaceFactura, facturapiActivo, modoFacturapi } from "@/lib/facturapi";
import { requiereStaff } from "@/lib/staff";
import { emitirFacturaTaller } from "../actions";
import { ShellAdmin } from "../shell";

/** Comisiones y penalizaciones por taller y mes, listas para facturar con Facturapi. */
export default async function Facturacion({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; mes?: string }> }) {
  await requiereStaff("facturacion");
  const q = await searchParams;
  const hoy = new Date();
  const mesDef = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1).toISOString().slice(0, 7);
  const mes = q.mes && /^\d{4}-\d{2}$/.test(q.mes) ? q.mes : mesDef;
  const [a, m] = mes.split("-").map(Number);
  const desde = `${mes}-01T00:00:00-06:00`, hasta = m === 12 ? `${a + 1}-01-01T00:00:00-06:00` : `${a}-${String(m + 1).padStart(2, "0")}-01T00:00:00-06:00`;
  const [{ data: splits }, { data: talleres }, { data: facturas }, { data: deducciones }] = await Promise.all([
    db().from("payment_splits").select("amount, rate, recipient, payments!inner(released_at, bookings!inner(workshop_id))").eq("recipient", "tallerix").gte("payments.released_at", desde).lt("payments.released_at", hasta),
    db().from("workshops").select("id, name, legal_name, rfc, tax_regime, tax_zip, profiles!workshops_owner_profile_id_fkey(email)"),
    db().from("workshop_invoices").select("workshop_id, kind, status, facturapi_id, total, error").eq("period", mes),
    db().from("workshop_deductions").select("workshop_id, amount, created_at").gte("created_at", desde).lt("created_at", hasta),
  ]);
  type S = { amount: number; rate: number; payments: { bookings: { workshop_id: string } } };
  const com = new Map<string, number>(), pen = new Map<string, number>();
  for (const s of (splits ?? []) as unknown as S[]) if (Number(s.rate) > 0) com.set(s.payments.bookings.workshop_id, (com.get(s.payments.bookings.workshop_id) ?? 0) + Number(s.amount));
  for (const d of deducciones ?? []) pen.set(d.workshop_id, (pen.get(d.workshop_id) ?? 0) + Number(d.amount));
  type T = { id: string; name: string; legal_name: string | null; rfc: string | null; tax_regime: string | null; tax_zip: string | null; profiles: { email: string } | null };
  const filas = ((talleres ?? []) as unknown as T[]).flatMap((t) => (["comision", "penalizacion"] as const).map((k) => ({ t, k, total: (k === "comision" ? com : pen).get(t.id) ?? 0 }))).filter((f) => f.total > 0);
  const fac = (id: string, k: string) => (facturas ?? []).find((f) => f.workshop_id === id && f.kind === k);
  return (
    <ShellAdmin activo="/admin/facturacion" titulo="Facturación" sub={`Tallerix factura solo comisiones y penalizaciones · Facturapi ${facturapiActivo() ? `en modo ${modoFacturapi()}` : "sin conectar"}`}>
      <Aviso error={q.e} ok={q.ok} />
      <form className="mb-4 flex gap-2"><input type="month" name="mes" defaultValue={mes} className={`${campo} w-44`} /><button className={btn}>Ver mes</button></form>
      <Tabla fija columnas={["Taller", "Datos fiscales", "Concepto", "Total (IVA incl.)", "Factura"]} vacio={!filas.length} mensajeVacio="No hay comisiones ni penalizaciones en ese mes.">
        {filas.map(({ t, k, total }) => {
          const f = fac(t.id, k);
          const completo = t.rfc && t.tax_regime && t.tax_zip && (t.legal_name || t.name);
          return (
            <tr key={`${t.id}-${k}`}>
              <td className={td}><b>{t.name}</b></td>
              <td className={`${td} text-[13px]`}>{completo ? <>{t.legal_name ?? t.name}<span className="cifra block text-muted">{t.rfc} · {t.tax_regime?.slice(0, 3)} · CP {t.tax_zip}</span></> : <span className="text-err-ink">Faltan RFC, régimen o CP</span>}</td>
              <td className={td}>{k === "comision" ? "Comisión por intermediación" : "Penalización por cancelación"}</td>
              <td className={`${td} cifra`}>{pesos(total)}</td>
              <td className={td}>
                {f?.status === "emitida" && f.facturapi_id ? <span className="flex gap-3 text-[13px] font-semibold"><a href={enlaceFactura(f.facturapi_id, "pdf")} className="text-link">PDF</a><a href={enlaceFactura(f.facturapi_id, "xml")} className="text-link">XML</a></span> : (
                  <form action={emitirFacturaTaller}><input type="hidden" name="taller" value={t.id} /><input type="hidden" name="tipo" value={k} /><input type="hidden" name="mes" value={mes} /><input type="hidden" name="total" value={total} />
                    <button disabled={!completo || !facturapiActivo()} className="text-[13px] font-bold text-link disabled:text-faint">Emitir CFDI</button>
                    {f?.status === "error" && <span className="block text-[12px] text-err-ink">{f.error}</span>}
                  </form>
                )}
              </td>
            </tr>
          );
        })}
      </Tabla>
      <div className="mt-4"><Panel titulo="Cómo factura cada quien">
        <ul className="list-disc space-y-1 pl-5 text-[14px] text-ink-2">
          <li><b>Tallerix → taller:</b> un CFDI mensual por comisiones y otro por penalizaciones, aquí.</li>
          <li><b>Taller → cliente o empresa:</b> el taller factura cada servicio con su propio sistema; Tallerix le da los datos fiscales del cliente en la orden.</li>
          <li>Clave SAT usada: <span className="cifra">{CLAVE_SAT}</span> · uso G03 · método PUE. <b>Confírmalo con tu contador</b> antes de pasar a llave real.</li>
        </ul>
      </Panel></div>
    </ShellAdmin>
  );
}
