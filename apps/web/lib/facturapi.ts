/**
 * Facturapi: Tallerix solo factura a talleres sus comisiones y las penalizaciones por cancelación.
 * Con llave de prueba (sk_test) los CFDI son de prueba y no tienen validez fiscal.
 * Clave SAT y régimen de Tallerix: confirmar con el contador antes de facturar en real.
 */
const API = "https://www.facturapi.io/v2";
export const CLAVE_SAT = process.env.FACTURAPI_CLAVE_SAT ?? "80141600"; // Servicios de intermediación comercial (por confirmar con el contador)
export const facturapiActivo = () => !!process.env.FACTURAPI_KEY;
export const modoFacturapi = () => (process.env.FACTURAPI_KEY?.startsWith("sk_live") ? "real" : "prueba");

type Cliente = { razon: string; rfc: string; regimen: string; cp: string; correo?: string | null };

export async function emitirFactura(o: { cliente: Cliente; concepto: string; total: number; referencia: string }) {
  const k = process.env.FACTURAPI_KEY;
  if (!k) return { error: "Falta la llave de Facturapi." };
  // Los montos de comisión ya incluyen IVA: se factura con IVA incluido
  const r = await fetch(`${API}/invoices`, {
    method: "POST",
    headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      customer: { legal_name: o.cliente.razon, tax_id: o.cliente.rfc, tax_system: o.cliente.regimen.slice(0, 3), address: { zip: o.cliente.cp }, email: o.cliente.correo ?? undefined },
      items: [{ quantity: 1, product: { description: o.concepto, product_key: CLAVE_SAT, price: Math.round(o.total * 100) / 100, tax_included: true, unit_key: "E48" } }],
      payment_form: "99", payment_method: "PUE", use: "G03", external_id: o.referencia,
    }),
  });
  const j = (await r.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!r.ok || !j.id) return { error: j.message ?? `Facturapi respondió ${r.status}` };
  return { id: j.id };
}

export const enlaceFactura = (id: string, formato: "pdf" | "xml") => `/admin/facturacion/descarga?id=${encodeURIComponent(id)}&f=${formato}`;

export async function descargarFactura(id: string, formato: "pdf" | "xml") {
  const k = process.env.FACTURAPI_KEY;
  if (!k) return null;
  const r = await fetch(`${API}/invoices/${encodeURIComponent(id)}/${formato}`, { headers: { Authorization: `Bearer ${k}` } });
  return r.ok ? r : null;
}
