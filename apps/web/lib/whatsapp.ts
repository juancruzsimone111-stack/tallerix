/**
 * WhatsApp Business (Cloud API de Meta). Solo plantillas aprobadas: los avisos críticos salen fuera de la ventana de 24 h.
 * Sin WHATSAPP_TOKEN y WHATSAPP_PHONE_ID no envía y devuelve "sin_conectar" (el aviso queda en la plataforma y el correo).
 */
export type PlantillaWa = { nombre: string; params: string[]; boton?: string };

export const whatsappConectado = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

/** Normaliza un teléfono de México a E.164 sin "+" (52 + 10 dígitos). */
export function telefonoMx(t: string | null | undefined) {
  const d = (t ?? "").replace(/\D/g, "");
  if (d.length === 10) return `52${d}`;
  if (d.length === 12 && d.startsWith("52")) return d;
  if (d.length === 13 && d.startsWith("521")) return `52${d.slice(3)}`;
  return null;
}

export async function enviarWhatsapp(telefono: string, p: PlantillaWa): Promise<"enviado" | "sin_conectar" | "error"> {
  if (!whatsappConectado()) return "sin_conectar";
  const componentes: unknown[] = [{ type: "body", parameters: p.params.map((text) => ({ type: "text", text: text.slice(0, 200) })) }];
  if (p.boton) componentes.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: p.boton }] });
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: telefono, type: "template", template: { name: p.nombre, language: { code: "es_MX" }, components: componentes } }),
    });
    if (!r.ok) console.error("whatsapp", r.status, (await r.text()).slice(0, 200));
    return r.ok ? "enviado" : "error";
  } catch (e) {
    console.error("whatsapp", e instanceof Error ? e.message : e);
    return "error";
  }
}
