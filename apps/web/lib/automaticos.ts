import { db } from "./db";
import { reembolsarCita } from "./reembolsos";

const SISTEMA = "00000000-0000-0000-0000-000000000000";

/**
 * P11 · Disputa en la que el taller no respondió en su plazo (72 h): se resuelve a favor del cliente
 * y se le devuelve el dinero. Corre en el cron diario y al abrir la app (como los avisos).
 */
export async function resolverDisputasSinRespuesta() {
  const { data } = await db().from("disputes").select("booking_id").eq("status", "abierta").is("workshop_response", null).lt("respond_by", new Date().toISOString()).limit(20);
  let n = 0;
  for (const d of data ?? []) {
    const { error } = await db().rpc("resolver_disputa", { p_booking: d.booking_id, p_admin: SISTEMA, p_decision: "cliente", p_refund: 0, p_note: "El taller no respondió en 72 horas" });
    if (!error) { await reembolsarCita(d.booking_id); n++; }
    else console.error("disputa_auto", d.booking_id, error.message);
  }
  return n;
}

/** Revisa otra vez en el SAT las facturas que no salieron vigentes al subirlas. Si el SAT la da por cancelada, el pago vuelve a esperar factura. */
export async function reverificarFacturas() {
  const { consultarCfdi } = await import("./sat");
  const { data } = await db().from("booking_invoices").select("id, booking_id, workshop_id, cfdi_uuid, total, emisor_rfc, receptor_rfc, sat_status")
    .neq("sat_status", "Vigente").gte("uploaded_at", new Date(Date.now() - 30 * 86400_000).toISOString()).limit(20);
  for (const f of data ?? []) {
    if (!f.cfdi_uuid || !f.emisor_rfc || !f.receptor_rfc) continue;
    const sat = await consultarCfdi({ emisor: f.emisor_rfc, receptor: f.receptor_rfc, total: String(f.total), uuid: f.cfdi_uuid });
    await db().from("booking_invoices").update({ sat_status: sat, sat_checked_at: new Date().toISOString() }).eq("id", f.id);
    if (sat === "Cancelado") {
      await db().from("workshop_payouts").update({ status: "sin_factura" }).eq("booking_id", f.booking_id).in("status", ["programado", "sin_cuenta"]);
      await db().from("booking_invoices").delete().eq("id", f.id);
    }
  }
}

/** Agente de evidencia: corre después de subir fotos "después". Sin saldo de IA no hace nada. */
export async function revisarEvidencia(bookingId: string) {
  const { validarEvidencia } = await import("./ia");
  const { data: ev } = await db().from("evidence").select("id, url").eq("booking_id", bookingId).eq("kind", "despues").is("ai_validated", null).limit(4);
  if (!ev?.length) return;
  const { data: b } = await db().from("bookings").select("workshop_services(service_catalog(name)), vehicles(brand, model, year)").eq("id", bookingId).maybeSingle();
  const x = b as unknown as { workshop_services: { service_catalog: { name: string } | null } | null; vehicles: { brand: string; model: string; year: number } | null } | null;
  const firmadas = (await db().storage.from("evidencias").createSignedUrls(ev.map((e) => e.url.replace(/^evidencias\//, "")), 600)).data ?? [];
  const fotos = ev.map((e, i) => ({ id: e.id, url: firmadas[i]?.signedUrl ?? "" })).filter((f) => f.url);
  try {
    const r = await validarEvidencia({ servicio: x?.workshop_services?.service_catalog?.name ?? "Servicio", vehiculo: x?.vehicles ? `${x.vehicles.brand} ${x.vehicles.model} ${x.vehicles.year}` : "", fotos });
    for (const f of r.fotos) await db().from("evidence").update({ ai_validated: f.valida }).eq("id", f.id).eq("booking_id", bookingId);
    await db().from("ai_decisions").insert({ agent: "evidencia", subject_type: "booking", subject_id: bookingId, model: r.modelo, confidence: 1, outcome: r.fotos.every((f) => f.valida) ? "valida" : "revisar", input: { fotos: fotos.map((f) => f.id) }, output: r });
  } catch (e) { console.error("ia evidencia", e instanceof Error ? e.message : e); }
}

/** Agente árbitro: sugerencia para el equipo cuando el taller responde una disputa. Sin saldo de IA no hace nada. */
export async function sugerirArbitraje(bookingId: string) {
  const { sugerirDisputa } = await import("./ia");
  const [{ data: d }, { data: b }] = await Promise.all([
    db().from("disputes").select("reason, workshop_response").eq("booking_id", bookingId).eq("status", "abierta").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db().from("bookings").select("price, workshop_services(service_catalog(name))").eq("id", bookingId).maybeSingle(),
  ]);
  if (!d || !b) return;
  try {
    const r = await sugerirDisputa({ servicio: (b as unknown as { workshop_services: { service_catalog: { name: string } | null } | null }).workshop_services?.service_catalog?.name ?? "Servicio", precio: Number(b.price), reporte: String(d.reason ?? ""), respuesta: d.workshop_response });
    await db().from("ai_decisions").insert({ agent: "arbitro", subject_type: "booking", subject_id: bookingId, model: r.modelo, confidence: r.confianza, outcome: r.decision, input: d, output: r, escalated: true });
  } catch (e) { console.error("ia arbitro", e instanceof Error ? e.message : e); }
}
