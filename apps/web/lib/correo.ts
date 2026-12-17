/** Envío de correos transaccionales con Resend (API REST). Si falta la llave, no envía y no rompe el flujo. */
export async function enviarCorreo(m: { para: string | string[]; asunto: string; html: string; responderA?: string }) {
  const llave = process.env.RESEND_API_KEY;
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

/** Plantilla simple con la marca: banda índigo y cuerpo claro. */
export function plantilla(titulo: string, cuerpo: string) {
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#111827">
<div style="background:#4F46E5;color:#fff;padding:20px 24px;border-radius:14px 14px 0 0"><b style="font-family:Georgia,serif;font-size:22px">tallerix</b></div>
<div style="border:1px solid #E5E7EB;border-top:0;padding:24px;border-radius:0 0 14px 14px">
<h2 style="font-family:Georgia,serif;color:#1E1B4B;margin:0 0 12px">${titulo}</h2>${cuerpo}
<p style="font-size:12px;color:#9CA3AF;margin-top:24px">Tallerix · Ciudad de México · tallerix.mx</p></div></div>`;
}
