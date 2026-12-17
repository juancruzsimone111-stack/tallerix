import { createHmac } from "node:crypto";
import { db } from "./db";

/**
 * Entrega los webhooks pendientes. Firma: cabecera `Tallerix-Signature: t=<unix>,v1=<hmac>`
 * donde hmac = HMAC-SHA256(secreto, `${t}.${cuerpo}`) en hexadecimal.
 * Reintentos: hasta 8, con espera creciente (1, 2, 4… minutos).
 */
export async function entregarPendientes(limite = 50) {
  const { data: pendientes } = await db()
    .from("webhook_deliveries")
    .select("id, event, payload, attempts, last_attempt_at, webhook_endpoints(url, secret, active)")
    .eq("status", "pendiente")
    .lt("attempts", 8)
    .order("id")
    .limit(limite);

  let entregados = 0;
  for (const d of pendientes ?? []) {
    const ep = d.webhook_endpoints as unknown as { url: string; secret: string; active: boolean };
    if (!ep?.active) continue;
    if (d.last_attempt_at && Date.now() - new Date(d.last_attempt_at).getTime() < 2 ** d.attempts * 60_000) continue;

    const cuerpo = JSON.stringify({ id: d.id, ...(d.payload as object) });
    const t = Math.floor(Date.now() / 1000);
    const firma = createHmac("sha256", ep.secret).update(`${t}.${cuerpo}`).digest("hex");
    let exito = false;
    try {
      const r = await fetch(ep.url, {
        method: "POST",
        headers: { "content-type": "application/json", "tallerix-signature": `t=${t},v1=${firma}`, "tallerix-event": d.event },
        body: cuerpo,
        signal: AbortSignal.timeout(10_000),
      });
      exito = r.ok;
    } catch {
      exito = false;
    }
    const intentos = d.attempts + 1;
    await db()
      .from("webhook_deliveries")
      .update({ attempts: intentos, last_attempt_at: new Date().toISOString(), status: exito ? "entregado" : intentos >= 8 ? "fallido" : "pendiente" })
      .eq("id", d.id);
    if (exito) entregados++;
  }
  return entregados;
}
