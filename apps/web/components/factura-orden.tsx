import { CampoArchivos } from "@/components/archivos";
import { Boton, fechaHora, pesos } from "@/components/app";
import { urlsFirmadas } from "@/lib/archivos";
import { db } from "@/lib/db";
import { subirFactura } from "@/app/taller/actions";

type F = { xml_path: string; pdf_path: string | null; cfdi_uuid: string | null; total: number | null; uploaded_at: string; sat_status: string | null };

async function facturaDe(cita: string) {
  const { data } = await db().from("booking_invoices").select("xml_path, pdf_path, cfdi_uuid, total, uploaded_at, sat_status").eq("booking_id", cita).maybeSingle();
  return data as F | null;
}

async function enlaces(f: F) {
  const rutas = [f.xml_path, f.pdf_path].filter(Boolean).map((r) => r!.replace(/^documentos\//, ""));
  const u = await urlsFirmadas("documentos", rutas);
  return { xml: u[f.xml_path.replace(/^documentos\//, "")], pdf: f.pdf_path ? u[f.pdf_path.replace(/^documentos\//, "")] : undefined };
}

/** El taller sube el CFDI de la orden (obligatorio en órdenes de empresa para cobrar). */
export async function FacturaTaller({ cita, empresa }: { cita: string; empresa: boolean }) {
  const f = await facturaDe(cita).catch(() => null);
  if (f) {
    const l = await enlaces(f);
    return (
      <section className="mt-4 rounded-2xl border border-line bg-card p-4 text-[14px]">
        <p className="font-semibold">Factura subida</p>
        <p className="mt-1 text-ink-2">Folio fiscal <span className="cifra">{f.cfdi_uuid ?? "—"}</span>{f.total ? ` · ${pesos(Number(f.total))}` : ""} · {fechaHora(f.uploaded_at)} · SAT: {f.sat_status === "Vigente" ? "vigente" : "en revisión"}</p>
        <p className="mt-1 flex gap-3">{l.xml && <a href={l.xml} className="font-semibold text-link">XML</a>}{l.pdf && <a href={l.pdf} className="font-semibold text-link">PDF</a>}</p>
      </section>
    );
  }
  return (
    <form action={subirFactura} className={`mt-4 rounded-2xl border-2 bg-card p-4 ${empresa ? "border-senal" : "border-line"}`}>
      <input type="hidden" name="cita" value={cita} />
      <p className="text-[15px] font-semibold">Factura de este servicio</p>
      <p className="mt-1 text-[13.5px] text-ink-2">{empresa ? "Es una orden de empresa: sube el XML y el PDF de tu CFDI a su nombre. Tu transferencia se programa en cuanto la subes." : "Si el cliente te pidió factura, súbela aquí para que la descargue desde su cita."}</p>
      <CampoArchivos name="xml" bucket="documentos" carpeta="facturas" acepta=".xml,text/xml,application/xml" max={1} requerido etiqueta="XML del CFDI" />
      <CampoArchivos name="pdf" bucket="documentos" carpeta="facturas" acepta="application/pdf" max={1} etiqueta="PDF (representación impresa)" />
      <Boton type="submit">Subir factura</Boton>
    </form>
  );
}

/** El cliente o la empresa descargan la factura del taller. */
export async function FacturaCliente({ cita }: { cita: string }) {
  const f = await facturaDe(cita).catch(() => null);
  if (!f) return null;
  const l = await enlaces(f);
  return (
    <section className="mt-4 rounded-2xl border border-line bg-card p-4 text-[14px]">
      <p className="font-semibold">Factura del taller</p>
      <p className="mt-1 text-ink-2">Folio fiscal <span className="cifra">{f.cfdi_uuid ?? "—"}</span>{f.total ? ` · ${pesos(Number(f.total))}` : ""}</p>
      <p className="mt-1 flex gap-3">{l.xml && <a href={l.xml} className="font-semibold text-link">Descargar XML</a>}{l.pdf && <a href={l.pdf} className="font-semibold text-link">Descargar PDF</a>}</p>
    </section>
  );
}
