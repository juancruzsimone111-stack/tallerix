/** Envío de correos transaccionales con Resend (API REST). Si falta la llave, no envía y no rompe el flujo. */
export async function enviarCorreo(m: { para: string | string[]; asunto: string; html: string; responderA?: string }) {
  const llave = process.env.RESEND_API_KEY?.replace(/\s+/g, "");
  if (!llave) return { ok: false, motivo: "sin_llave" as const };
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CORREO_REMITENTE ?? "Tallerix <hola@tallerix.mx>",
        to: Array.isArray(m.para) ? m.para : [m.para],
        subject: m.asunto,
        html: m.html,
        reply_to: m.responderA,
      }),
    });
    if (!r.ok) console.error("correo", r.status, (await r.text()).slice(0, 200));
    return { ok: r.ok };
  } catch (e) {
    console.error("correo", e instanceof Error ? e.message : e);
    return { ok: false };
  }
}

export const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plantilla con la marca (sistema "Sello"): papel, tinta y la boleta. */
export function plantilla(titulo: string, cuerpo: string) {
  return `<div style="background:#F5F3EE;padding:24px 12px"><div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0E1726">
<p style="margin:0 0 18px"><img src="https://tallerix.mx/marca/tallerix-logo-tinta-transparente.png" alt="tallerix" width="132" height="44" style="display:block;border:0;height:auto"></p>
<div style="background:#fff;border:1px solid #DCD8CF;padding:24px">
<h2 style="margin:0 0 12px;font-size:22px;letter-spacing:-0.4px">${titulo}</h2>${cuerpo}</div>
<p style="font-size:12px;color:#5B6472;margin-top:16px">Tallerix · Ciudad de México · tallerix.mx</p></div></div>`;
}
