import { db } from "./db";
import { enviarCorreo, escapar, plantilla } from "./correo";

type Evento = "confirmada" | "terminada" | "extra" | "aprobada" | "cancelada_taller";

const pesos = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
const fecha = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const boton = (href: string, txt: string) => `<p style="margin:20px 0 0"><a href="${href}" style="background:#0E1726;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">${txt}</a></p>`;
const fila = (a: string, b: string) => `<tr><td style="padding:6px 0;color:#5B6472">${a}</td><td style="padding:6px 0;text-align:right;font-family:Menlo,monospace">${b}</td></tr>`;

/**
 * Avisos al cliente (correo; WhatsApp cuando esté conectado). Nunca rompe el flujo: si algo falla, solo se registra.
 * Particular → su correo. Empresa → administradores y el conductor asignado.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] as string);

export async function avisarCliente(bookingId: string, evento: Evento, extra?: { descripcion?: string; precio?: number }) {
  try {
    const { data: b } = await db().from("bookings")
      .select("id, scheduled_at, price, qr_code, cancel_reason, company_id, customer_profile_id, vehicle_id, workshops(name, address), workshop_services(service_catalog(name)), vehicles(brand, model, driver_profile_id)")
      .eq("id", bookingId).maybeSingle();
    if (!b) return;
    const r = b as unknown as { id: string; scheduled_at: string; price: number; qr_code: string; cancel_reason: string | null; company_id: string | null; customer_profile_id: string | null;
      workshops: { name: string; address: string } | null; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: { brand: string; model: string; driver_profile_id: string | null } | null };
    const ids = new Set<string>();
    let base = "https://tallerix.mx/mi/citas/";
    if (r.company_id) {
      base = "https://tallerix.mx/empresa/citas/";
      const { data: m } = await db().from("company_members").select("profile_id").eq("company_id", r.company_id).eq("member_role", "admin");
      (m ?? []).forEach((x) => ids.add(x.profile_id));
      if (r.vehicles?.driver_profile_id) ids.add(r.vehicles.driver_profile_id);
    } else if (r.customer_profile_id) ids.add(r.customer_profile_id);
    if (!ids.size) return;
    const { data: perfiles } = await db().from("profiles").select("email, notify_email, notify_cc").in("id", [...ids]);
    // Respeta "no quiero correos" y agrega la copia a otro correo (pareja, asistente) si la pidió
    const para = [...new Set((perfiles ?? []).filter((p) => p.notify_email !== false).flatMap((p) => [p.email, p.notify_cc]).filter(Boolean) as string[])];
    if (!para.length) return;

    const servicio = escapar(r.workshop_services?.service_catalog?.name ?? "Servicio");
    const auto = escapar(`${r.vehicles?.brand ?? ""} ${r.vehicles?.model ?? ""}`.trim());
    const taller = escapar(r.workshops?.name ?? "el taller");
    const link = base + r.id;
    const tabla = (filas: string) => `<table style="width:100%;border-collapse:collapse;border-top:1px dashed #DCD8CF;border-bottom:1px dashed #DCD8CF;margin:12px 0">${filas}</table>`;

    const m: Record<Evento, [string, string]> = {
      confirmada: [`Cita confirmada · ${servicio}`, `<p>Tu cita quedó confirmada y el pago está retenido hasta que apruebes el trabajo.</p>${tabla(fila("Cuándo", fecha(r.scheduled_at)) + fila("Taller", taller) + fila("Auto", auto) + fila("Precio cerrado", pesos(Number(r.price))) + fila("Código de llegada", escapar(r.qr_code)))}${boton(link, "Ver mi cita")}`],
      terminada: [`Tu auto está listo · revisa y aprueba`, `<p>${taller} terminó <b>${servicio}</b> y subió las fotos del trabajo. Tienes <b>24 horas</b> para aprobar o reportar un problema; si no respondes, el pago se libera solo.</p>${boton(link, "Revisar y aprobar")}`],
      extra: [`El taller propone un trabajo adicional`, `<p>${taller} encontró algo más en tu ${auto}:</p>${tabla(fila(escapar(extra?.descripcion ?? "Trabajo adicional"), pesos(extra?.precio ?? 0)))}<p>No se hace ni se cobra nada sin tu aprobación. Si no lo apruebas, terminan el servicio original al precio acordado.</p>${boton(link, "Responder")}`],
      aprobada: [`Servicio aprobado · garantía activa`, `<p>Aprobaste <b>${servicio}</b>. Tu garantía de 90 días ya está activa.</p>${boton(link, "Ver detalle")}`],
      cancelada_taller: [`El taller canceló tu cita`, `<p>${taller} canceló tu cita de <b>${servicio}</b>.</p>${r.cancel_reason ? `<p><b>Motivo:</b> ${esc(r.cancel_reason)}</p>` : ""}<p>Te devolvemos el 100% de lo pagado.</p>${boton(base + r.id, "Ver detalle y agendar de nuevo")}`],
    };
    const [asunto, cuerpo] = m[evento];
    await enviarCorreo({ para, asunto, html: plantilla(asunto, cuerpo) });
  } catch (e) {
    console.error("aviso", evento, e instanceof Error ? e.message : e);
  }
}

/** Aviso a los gestores de flota: un conductor pidió una cita que espera su aprobación. */
export async function avisarGestores(empresa: string, bookingId: string) {
  try {
    const [{ data: m }, { data: b }] = await Promise.all([
      db().from("company_members").select("profiles(email)").eq("company_id", empresa).eq("member_role", "admin").eq("active", true),
      db().from("bookings").select("work_order, scheduled_at, price, workshops(name), workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model), profiles!bookings_requested_by_fkey(full_name, email)").eq("id", bookingId).maybeSingle(),
    ]);
    const para = ((m ?? []) as unknown as { profiles: { email: string | null } | null }[]).map((x) => x.profiles?.email).filter(Boolean) as string[];
    if (!para.length || !b) return;
    const r = b as unknown as { work_order: string; scheduled_at: string; price: number; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null;
      vehicles: { fleet_code: string | null; brand: string; model: string } | null; profiles: { full_name: string | null; email: string | null } | null };
    const quien = escapar(r.profiles?.full_name ?? r.profiles?.email ?? "Un conductor");
    const asunto = `Cita por aprobar · ${r.work_order}`;
    const cuerpo = `<p>${quien} pidió una cita que espera tu aprobación.</p><table style="width:100%;border-collapse:collapse;border-top:1px dashed #DCD8CF;border-bottom:1px dashed #DCD8CF;margin:12px 0">${
      fila("Orden", escapar(r.work_order)) + fila("Servicio", escapar(r.workshop_services?.service_catalog?.name ?? "")) + fila("Unidad", escapar(`${r.vehicles?.fleet_code ?? ""} ${r.vehicles?.brand ?? ""} ${r.vehicles?.model ?? ""}`.trim())) +
      fila("Taller", escapar(r.workshops?.name ?? "")) + fila("Cuándo", fecha(r.scheduled_at)) + fila("Precio", pesos(Number(r.price)))}</table>${boton("https://tallerix.mx/empresa/pendientes", "Revisar y aprobar")}`;
    await enviarCorreo({ para, asunto, html: plantilla(asunto, cuerpo) });
  } catch (e) {
    console.error("aviso gestores", e instanceof Error ? e.message : e);
  }
}

/** Aviso al conductor de que su gestor le agendó una cita (citas masivas). */
export async function avisarConductorAgendada(bookingId: string) {
  return avisarCliente(bookingId, "confirmada");
}
