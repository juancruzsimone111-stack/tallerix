/**
 * Consulta pública del SAT (sin registro ni llave): dice si un CFDI existe y está vigente o cancelado.
 * Servicio: ConsultaCFDIService. Se manda la "expresión impresa" del QR: RFC emisor, RFC receptor, total y UUID.
 */
export type EstadoSat = "Vigente" | "Cancelado" | "No encontrado" | "sin_respuesta";

export async function consultarCfdi(o: { emisor: string; receptor: string; total: string; uuid: string }): Promise<EstadoSat> {
  const esc = (s: string) => s.replace(/&/g, "&amp;");
  const expr = `?re=${esc(o.emisor)}&rr=${esc(o.receptor)}&tt=${o.total}&id=${o.uuid}`;
  const sobre = `<?xml version="1.0" encoding="utf-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/"><soapenv:Header/><soapenv:Body><tem:Consulta><tem:expresionImpresa><![CDATA[${expr}]]></tem:expresionImpresa></tem:Consulta></soapenv:Body></soapenv:Envelope>`;
  try {
    const r = await fetch("https://consultaqr.facturaelectronica.sat.gob.mx/ConsultaCFDIService.svc", {
      method: "POST", headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: "http://tempuri.org/IConsultaCFDIService/Consulta" },
      body: sobre, signal: AbortSignal.timeout(10_000),
    });
    const t = await r.text();
    const estado = t.match(/<a:Estado>([^<]+)<\/a:Estado>/)?.[1]?.trim();
    if (estado === "Vigente" || estado === "Cancelado") return estado;
    if (estado && /no encontrado/i.test(estado)) return "No encontrado";
    return r.ok ? "No encontrado" : "sin_respuesta";
  } catch (e) {
    console.error("sat", e instanceof Error ? e.message : e);
    return "sin_respuesta";
  }
}

/** Datos del CFDI para la consulta, leídos del XML (atributos de Comprobante, Emisor, Receptor y TimbreFiscalDigital). */
export function datosCfdi(xml: string) {
  const attr = (tag: string, a: string) => xml.match(new RegExp(`<[^>]*${tag}[^>]*\\s${a}="([^"]+)"`, "i"))?.[1] ?? null;
  return { uuid: attr("TimbreFiscalDigital", "UUID"), total: attr("Comprobante", "Total"), emisor: attr("Emisor", "Rfc")?.toUpperCase() ?? null, receptor: attr("Receptor", "Rfc")?.toUpperCase() ?? null };
}
